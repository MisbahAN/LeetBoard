# Dashboard Real Data Display & Refresh Feature - Design Document

**Date:** December 26, 2025
**Status:** Approved
**Author:** Claude (with Raahim)
**Related Issues:** #29 (Refresh button with rate limiting), #31 (Fetch and display heatmap)

---

## Overview

This document defines the implementation for displaying real LeetCode data on the dashboard (replacing mock data) and adding a manual refresh button with rate limiting. Additionally, it covers the hourly auto-sync feature that keeps all verified users' data fresh automatically.

---

## Goals

1. Replace all mock data on dashboard with real Firestore reads
2. Display submission heatmap using live data from `userCalendars` collection
3. Add manual refresh button with 5 refreshes/hour rate limit
4. Show clear error messages for rate limits and failures
5. Implement hourly auto-sync for all verified users
6. Maintain fast page load times (Firestore reads only, no API calls on load)

---

## Architecture & Data Flow

### High-Level System Components

```
User Browser (Dashboard)
    ↓ (reads cached data)
Firestore Collections:
    - users/{uid}
    - userProfiles/{username}
    - userCalendars/{username}_{year}
    - userBadges/{username}
    - refreshMeta/{username} (NEW)
    ↓ (manual refresh / hourly sync)
Cloud Functions:
    - ingestLeetCodeProfile (existing, enhanced with rate limiting)
    - scheduledSyncAllUsers (NEW - hourly cron job)
    ↓ (fetches fresh data)
LeetCode API (Render) → LeetCode.com
```

---

## Data Flow Details

### Flow 1: Dashboard Page Load

```
User opens /dashboard
    ↓
Frontend reads from Firestore (parallel reads):
    1. users/{uid} → Get leetcodeUsername, user info
    2. userProfiles/{leetcodeUsername} → Get stats, avatar, solved counts
    3. userCalendars/{leetcodeUsername}_2025 → Get heatmap data
    4. userBadges/{leetcodeUsername} → Get badges
    ↓
Display all data immediately (FAST - no Cloud Function calls)
    ↓
Convert calendar data format for heatmap component
    ↓
Render UI with real data
```

**Key Decision:** Dashboard loads instantly by reading cached Firestore data. No API calls on page load ensures fast user experience.

### Flow 2: Manual Refresh (User Clicks Button)

```
User clicks "Refresh" button
    ↓
Frontend: Check if user can refresh (client-side UX check)
    ↓
Frontend: Call Cloud Function ingestLeetCodeProfile()
    ↓
Cloud Function:
    1. Check rate limit in refreshMeta collection
       - Count refreshes in last hour
       - If >= 5 → throw error with "try again in X minutes"
    2. Fetch fresh data from LeetCode API (Render)
    3. Update Firestore collections:
       - userProfiles/{username}
       - userCalendars/{username}_{year}
       - userBadges/{username}
       - leaderboards/{username}
    4. Update refreshMeta/{username} with new timestamp
    5. Return success
    ↓
Frontend:
    - Re-read Firestore collections
    - Update UI with new data
    - Show success (button stops loading)
```

**Error Handling:**
- Rate limit exceeded → Show toast: "Rate limit reached. Try again in X minutes."
- API failure → Show toast: "Failed to refresh. Please try again later."
- Old data remains visible on screen

### Flow 3: Hourly Auto-Sync (Background Job)

```
Firebase Cloud Scheduler triggers every hour
    ↓
scheduledSyncAllUsers Cloud Function runs
    ↓
Query Firestore:
    - Get all users where leetcodeVerified == true
    ↓
Process in batches of 10 users:
    - For each user: Call ingestLeetCodeProfileInternal()
    - Internal version bypasses rate limits (auto-sync, not user-initiated)
    ↓
Update Firestore for all verified users:
    - userProfiles, userCalendars, userBadges, leaderboards
    ↓
Log results: "Hourly sync complete: X success, Y errors"
```

**Key Decision:** Sync ALL verified users every hour (Option A) to ensure leaderboard accuracy. Even if someone hasn't logged in for days, their LeetCode progress updates on the leaderboard.

---

## Firestore Schema Changes

### New Collection: `refreshMeta`

**Purpose:** Track manual refresh rate limits per user

**Document ID:** `{leetcodeUsername}` (same pattern as userProfiles, leaderboards)

**Fields:**
```typescript
{
  uid: string,                    // Firebase Auth UID
  username: string,               // LeetCode username
  lastManualRefreshAt: Timestamp, // Last manual refresh time
  refreshTimestamps: Timestamp[], // Array of timestamps (last 5 refreshes)
  updatedByUid: string,           // UID of user who triggered refresh
}
```

**Why separate collection?**
- Keeps `userProfiles` clean (only LeetCode data, no metadata)
- Better performance: Leaderboard reads don't load unnecessary refresh timestamps
- Easier security rules: Users can only read their own refreshMeta

**Firestore Rules:**
```javascript
match /refreshMeta/{username} {
  allow read: if request.auth != null &&
                 get(/databases/$(database)/documents/users/$(request.auth.uid)).data.leetcodeUsername == username;
  allow write: if false; // Only Cloud Functions can write
}
```

---

## Component Implementation Details

### Frontend: Dashboard Component Changes

**File:** `frontend/src/pages/Dashboard.tsx`

#### Replace Mock Data with Real Firestore Reads

**Before (Mock Data):**
```typescript
const mockUser = { displayName: "Alex Chen", ... };
const mockUserProfile = { totalSolved: 347, ... };
const mockCalendar = generateMockCalendar();
```

**After (Real Data):**
```typescript
import { useAuth } from "@/contexts/AuthContext";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useState, useEffect } from "react";

function Dashboard() {
  const { user, userProfile } = useAuth(); // Gets users/{uid}
  const [profileData, setProfileData] = useState(null);
  const [calendarData, setCalendarData] = useState(null);
  const [badgesData, setBadgesData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboardData() {
      if (!userProfile?.leetcodeUsername) return;

      const username = userProfile.leetcodeUsername;
      const year = new Date().getFullYear();

      try {
        // Parallel reads from Firestore (FAST)
        const [profile, calendar, badges] = await Promise.all([
          getDoc(doc(db, "userProfiles", username)),
          getDoc(doc(db, "userCalendars", `${username}_${year}`)),
          getDoc(doc(db, "userBadges", username)),
        ]);

        setProfileData(profile.data());
        setCalendarData(calendar.data());
        setBadgesData(badges.data());
      } catch (error) {
        console.error("Failed to load dashboard data:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, [userProfile?.leetcodeUsername]);

  // ... rest of component
}
```

#### Heatmap Data Conversion

**Problem:** Firestore stores calendar as Unix timestamps, but heatmap component needs date strings.

**Firestore format:**
```typescript
{
  "1704067200": 3,  // timestamp (seconds): submission count
  "1704153600": 5,
}
```

**Heatmap needs:**
```typescript
{
  "2024-01-01": 3,  // YYYY-MM-DD: submission count
  "2024-01-02": 5,
}
```

**Conversion function:**
```typescript
function convertCalendarData(firestoreCalendar: Record<string, number>): Record<string, number> {
  const converted: Record<string, number> = {};

  for (const [timestamp, count] of Object.entries(firestoreCalendar)) {
    const date = new Date(parseInt(timestamp) * 1000); // Convert to milliseconds
    const dateString = date.toISOString().split('T')[0]; // "2024-01-01"
    converted[dateString] = count;
  }

  return converted;
}

// Usage:
const heatmapData = calendarData?.submissionCalendar
  ? convertCalendarData(calendarData.submissionCalendar)
  : {};

<SubmissionHeatmap data={heatmapData} />
```

**Decision:** Show current year only (2025) to keep UI simple. Can add year selector later if users request it.

#### Refresh Button Implementation

**State Management:**
```typescript
const [isRefreshing, setIsRefreshing] = useState(false);
const [refreshError, setRefreshError] = useState<string | null>(null);

// Client-side check for better UX (server still enforces limit)
const canRefresh = !isRefreshing;
```

**Refresh Handler:**
```typescript
async function handleRefresh() {
  setIsRefreshing(true);
  setRefreshError(null);

  try {
    const ingest = httpsCallable(functions, "ingestLeetCodeProfile");
    const result = await ingest({
      username: userProfile.leetcodeUsername,
      year: new Date().getFullYear()
    });

    // Re-fetch data from Firestore to update UI
    await fetchDashboardData();

    // Success - button stops loading, data is updated
  } catch (error: any) {
    // Handle specific error types
    if (error.code === "functions/resource-exhausted") {
      // Extract minutes from error message if available
      setRefreshError(error.message || "Rate limit reached. Try again later.");
    } else if (error.code === "functions/unavailable") {
      setRefreshError("LeetCode API is currently unavailable. Try again later.");
    } else {
      setRefreshError("Failed to refresh. Please try again later.");
    }
  } finally {
    setIsRefreshing(false);
  }
}
```

**Button UI:**
```typescript
<Button
  onClick={handleRefresh}
  disabled={isRefreshing}
  className="..."
>
  {isRefreshing ? (
    <>
      <Loader2 className="w-4 h-4 animate-spin mr-2" />
      Refreshing...
    </>
  ) : (
    <>
      <RefreshCw className="w-4 h-4 mr-2" />
      Refresh
    </>
  )}
</Button>

{refreshError && (
  <Alert variant="destructive">
    <AlertCircle className="h-4 w-4" />
    <AlertDescription>{refreshError}</AlertDescription>
  </Alert>
)}
```

**UX Decisions:**
- **Success:** Button stops loading, data updates silently (no toast)
- **Failure:** Show error alert with specific message
- **Rate limit:** Show "Try again in X minutes" message

---

## Backend: Cloud Function Changes

### Enhanced: `ingestLeetCodeProfile` Function

**File:** `firebase-functions/functions/src/index.ts`

**Add Rate Limiting Logic:**

```typescript
export const ingestLeetCodeProfile = onCall<IngestRequest>(
  {
    region: "us-central1",
    timeoutSeconds: 60,
    secrets: ["LEETBOARD_API_KEY"]
  },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Get username from request or user document
    const payload = request.data ?? {};
    const requestedUsername = String(payload.username ?? "").trim();

    if (!requestedUsername) {
      throw new HttpsError("invalid-argument", "Username is required.");
    }

    // Validate user owns this username
    const userDocRef = db.collection("users").doc(authUid);
    const userSnap = await userDocRef.get();
    const userData = userSnap.data();

    if (userData.leetcodeUsername !== requestedUsername) {
      throw new HttpsError(
        "permission-denied",
        "You can only refresh your own LeetCode profile."
      );
    }

    // ============================================
    // NEW: Rate Limiting Check
    // ============================================
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const refreshMetaRef = db.collection("refreshMeta").doc(requestedUsername);
    const refreshMetaSnap = await refreshMetaRef.get();

    if (refreshMetaSnap.exists) {
      const refreshData = refreshMetaSnap.data();
      const timestamps = refreshData.refreshTimestamps || [];

      // Filter to only timestamps in last hour
      const recentRefreshes = timestamps.filter(
        (ts: Timestamp) => ts.toDate() > oneHourAgo
      );

      if (recentRefreshes.length >= 5) {
        // Calculate when next refresh is available
        const oldestRefresh = recentRefreshes[0].toDate();
        const nextAvailable = new Date(oldestRefresh.getTime() + 60 * 60 * 1000);
        const minutesLeft = Math.ceil((nextAvailable.getTime() - now.getTime()) / 60000);

        throw new HttpsError(
          "resource-exhausted",
          `Rate limit reached. Try again in ${minutesLeft} minutes.`
        );
      }
    }

    // ============================================
    // Existing Logic: Fetch and Sync Data
    // ============================================
    const targetYear = resolveYear(payload.year);

    assertApiConfig();

    logger.info("Starting manual refresh", {
      uid: authUid,
      username: requestedUsername,
      year: targetYear,
    });

    const [summary, stats, calendar, badges] = await Promise.all([
      fetchFromRender<RenderProfileSummary>(`${requestedUsername}`),
      fetchFromRender<RenderProfileStats>(`${requestedUsername}/profile`),
      fetchFromRender<RenderCalendarResponse>(
        `${requestedUsername}/calendar?year=${targetYear}`
      ),
      fetchFromRender<RenderBadgesResponse>(`${requestedUsername}/badges`),
    ]);

    const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
    const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
    const computedCurrentStreak = typeof calendar.streak === "number"
      ? calendar.streak
      : computeCurrentStreak(parsedCalendar);
    const longestStreak = computeLongestStreak(parsedCalendar);

    const syncedAt = new Date();

    const leaderboardDoc = {
      uid: authUid,
      username: requestedUsername,
      displayName: summary.name ?? summary.username ?? requestedUsername,
      avatar: summary.avatar ?? null,
      totalSolved: stats.totalSolved ?? 0,
      solvedLast30,
      currentStreak: computedCurrentStreak,
      longestStreak,
      graduationYear: userData.graduationYear ?? null,
      program: userData.program ?? null,
      lastUpdatedAt: syncedAt,
    };

    const userProfileDoc = {
      uid: authUid,
      username: requestedUsername,
      name: summary.name ?? null,
      avatar: summary.avatar ?? null,
      ranking: stats.ranking ?? summary.ranking ?? null,
      reputation: stats.reputation ?? summary.reputation ?? null,
      country: summary.country ?? null,
      company: summary.company ?? null,
      school: summary.school ?? null,
      about: summary.about ?? null,
      links: {
        gitHub: summary.gitHub ?? null,
        twitter: summary.twitter ?? null,
        linkedIN: summary.linkedIN ?? null,
        website: summary.website ?? [],
      },
      totalSolved: stats.totalSolved ?? 0,
      easySolved: stats.easySolved ?? 0,
      mediumSolved: stats.mediumSolved ?? 0,
      hardSolved: stats.hardSolved ?? 0,
      totalQuestions: stats.totalQuestions ?? 0,
      submissionStats: stats.totalSubmissions ?? [],
      recentSubmissions: stats.recentSubmissions ?? [],
      lastSyncedAt: syncedAt,
      source: "render",
    };

    const userCalendarDoc = {
      uid: authUid,
      username: requestedUsername,
      year: targetYear,
      activeYears: calendar.activeYears ?? [],
      streak: computedCurrentStreak,
      totalActiveDays: calendar.totalActiveDays ?? 0,
      dccBadges: calendar.dccBadges ?? [],
      submissionCalendar: parsedCalendar,
      lastSyncedAt: syncedAt,
    };

    const badgesDoc = {
      uid: authUid,
      username: requestedUsername,
      badgesCount: badges.badgesCount ?? 0,
      badges: badges.badges ?? [],
      upcomingBadges: badges.upcomingBadges ?? [],
      activeBadge: badges.activeBadge ?? null,
      lastSyncedAt: syncedAt,
    };

    // Write all documents in a batch
    const batch = db.batch();
    batch.set(db.collection("userProfiles").doc(requestedUsername), userProfileDoc);
    batch.set(
      db.collection("userCalendars").doc(`${requestedUsername}_${targetYear}`),
      userCalendarDoc
    );
    batch.set(db.collection("userBadges").doc(requestedUsername), badgesDoc);
    batch.set(db.collection("leaderboards").doc(requestedUsername), leaderboardDoc);

    await batch.commit();

    // ============================================
    // NEW: Update refreshMeta After Successful Sync
    // ============================================
    await refreshMetaRef.set({
      uid: authUid,
      username: requestedUsername,
      lastManualRefreshAt: FieldValue.serverTimestamp(),
      refreshTimestamps: FieldValue.arrayUnion(Timestamp.now()),
      updatedByUid: authUid,
    }, { merge: true });

    logger.info("Manual refresh complete", {
      uid: authUid,
      username: requestedUsername,
      year: targetYear,
    });

    return {
      username: requestedUsername,
      year: targetYear,
      refreshedAt: syncedAt.toISOString(),
    };
  }
);
```

**Key Changes:**
1. Rate limit check before fetching data
2. Calculate "minutes remaining" for better error messages
3. Update `refreshMeta` collection after successful sync
4. Use `arrayUnion` to add new timestamp (Firestore handles duplicates)

---

### New: `scheduledSyncAllUsers` Function

**Purpose:** Hourly background job to sync all verified users' LeetCode data

**File:** `firebase-functions/functions/src/index.ts`

```typescript
import { onSchedule } from "firebase-functions/v2/scheduler";

export const scheduledSyncAllUsers = onSchedule(
  {
    schedule: "0 * * * *", // Every hour at :00 minutes (cron format)
    timeZone: "America/Edmonton", // Use your timezone
    region: "us-central1",
    secrets: ["LEETBOARD_API_KEY"],
    timeoutSeconds: 540, // 9 minutes (max for Cloud Functions)
    memory: "512MiB",
  },
  async (event) => {
    logger.info("Starting hourly sync for all verified users");

    // Get all users who have verified their LeetCode profile
    const usersSnapshot = await db
      .collection("users")
      .where("leetcodeVerified", "==", true)
      .get();

    logger.info(`Found ${usersSnapshot.size} verified users to sync`);

    // Process in batches to avoid timeouts
    const batchSize = 10; // Sync 10 users at a time
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < usersSnapshot.docs.length; i += batchSize) {
      const batch = usersSnapshot.docs.slice(i, i + batchSize);

      const results = await Promise.allSettled(
        batch.map(async (userDoc) => {
          const userData = userDoc.data();
          const username = userData.leetcodeUsername;
          const uid = userDoc.id;

          if (!username) {
            logger.warn(`User ${uid} has no leetcodeUsername`);
            return;
          }

          // Call internal sync function (bypasses rate limits)
          await ingestLeetCodeProfileInternal(username, uid);
        })
      );

      // Count successes and failures
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          successCount++;
        } else {
          errorCount++;
          const userDoc = batch[index];
          logger.error(`Failed to sync user ${userDoc.id}`, {
            error: result.reason,
          });
        }
      });

      logger.info(`Batch ${i / batchSize + 1} complete: ${results.length} users processed`);
    }

    logger.info(`Hourly sync complete: ${successCount} success, ${errorCount} errors`);

    return {
      totalUsers: usersSnapshot.size,
      successCount,
      errorCount,
    };
  }
);

/**
 * Internal version of ingestLeetCodeProfile for auto-sync
 * Bypasses rate limits (server-initiated, not user-initiated)
 */
async function ingestLeetCodeProfileInternal(
  username: string,
  uid: string
): Promise<void> {
  const currentYear = new Date().getUTCFullYear();

  // Fetch data from LeetCode API
  const [summary, stats, calendar, badges] = await Promise.all([
    fetchFromRender<RenderProfileSummary>(`${username}`),
    fetchFromRender<RenderProfileStats>(`${username}/profile`),
    fetchFromRender<RenderCalendarResponse>(`${username}/calendar?year=${currentYear}`),
    fetchFromRender<RenderBadgesResponse>(`${username}/badges`),
  ]);

  // Get user data for graduationYear and program
  const userDoc = await db.collection("users").doc(uid).get();
  const userData = userDoc.data() as UsersDoc;

  const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
  const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
  const computedCurrentStreak = typeof calendar.streak === "number"
    ? calendar.streak
    : computeCurrentStreak(parsedCalendar);
  const longestStreak = computeLongestStreak(parsedCalendar);
  const syncedAt = new Date();

  // Build documents (same as manual refresh)
  const leaderboardDoc = {
    uid,
    username,
    displayName: summary.name ?? summary.username ?? username,
    avatar: summary.avatar ?? null,
    totalSolved: stats.totalSolved ?? 0,
    solvedLast30,
    currentStreak: computedCurrentStreak,
    longestStreak,
    graduationYear: userData.graduationYear ?? null,
    program: userData.program ?? null,
    lastUpdatedAt: syncedAt,
  };

  const userProfileDoc = {
    uid,
    username,
    name: summary.name ?? null,
    avatar: summary.avatar ?? null,
    ranking: stats.ranking ?? summary.ranking ?? null,
    reputation: stats.reputation ?? summary.reputation ?? null,
    country: summary.country ?? null,
    company: summary.company ?? null,
    school: summary.school ?? null,
    about: summary.about ?? null,
    links: {
      gitHub: summary.gitHub ?? null,
      twitter: summary.twitter ?? null,
      linkedIN: summary.linkedIN ?? null,
      website: summary.website ?? [],
    },
    totalSolved: stats.totalSolved ?? 0,
    easySolved: stats.easySolved ?? 0,
    mediumSolved: stats.mediumSolved ?? 0,
    hardSolved: stats.hardSolved ?? 0,
    totalQuestions: stats.totalQuestions ?? 0,
    submissionStats: stats.totalSubmissions ?? [],
    recentSubmissions: stats.recentSubmissions ?? [],
    lastSyncedAt: syncedAt,
    source: "render",
  };

  const userCalendarDoc = {
    uid,
    username,
    year: currentYear,
    activeYears: calendar.activeYears ?? [],
    streak: computedCurrentStreak,
    totalActiveDays: calendar.totalActiveDays ?? 0,
    dccBadges: calendar.dccBadges ?? [],
    submissionCalendar: parsedCalendar,
    lastSyncedAt: syncedAt,
  };

  const badgesDoc = {
    uid,
    username,
    badgesCount: badges.badgesCount ?? 0,
    badges: badges.badges ?? [],
    upcomingBadges: badges.upcomingBadges ?? [],
    activeBadge: badges.activeBadge ?? null,
    lastSyncedAt: syncedAt,
  };

  // Write all documents
  const batch = db.batch();
  batch.set(db.collection("userProfiles").doc(username), userProfileDoc);
  batch.set(db.collection("userCalendars").doc(`${username}_${currentYear}`), userCalendarDoc);
  batch.set(db.collection("userBadges").doc(username), badgesDoc);
  batch.set(db.collection("leaderboards").doc(username), leaderboardDoc);

  await batch.commit();

  logger.info(`Auto-synced user ${username}`, { uid, totalSolved: stats.totalSolved ?? 0 });
}
```

**Why Separate Internal Function?**
- Auto-sync is **server-initiated** (not user-initiated)
- Should bypass rate limits (we control when it runs)
- Manual refresh goes through `ingestLeetCodeProfile` with rate limits

**Scheduling Details:**
- Runs every hour at :00 (e.g., 1:00, 2:00, 3:00)
- Processes 10 users at a time to avoid timeouts
- Logs success/failure counts for monitoring
- Max timeout: 9 minutes (enough for ~100 users)

---

## Testing Strategy

### Manual Testing Checklist

#### 1. Dashboard Data Display

**Test Case: Verified user views dashboard**

Steps:
1. Log in as a user who has completed LeetCode verification
2. Navigate to /dashboard

Expected:
- [ ] Dashboard shows real LeetCode stats (not mock data)
- [ ] Avatar displays from userProfiles
- [ ] Stats cards show correct numbers:
  - [ ] Total solved
  - [ ] Easy/Medium/Hard breakdown
  - [ ] Current streak
  - [ ] Longest streak
- [ ] Heatmap displays current year (2025) submissions
- [ ] Recent submissions list appears
- [ ] Badges display correctly
- [ ] Page loads quickly (<2 seconds)

**Test Case: Unverified user views dashboard**

Steps:
1. Log in as a user who hasn't verified LeetCode yet
2. Navigate to /dashboard

Expected:
- [ ] Shows "Verify your LeetCode profile" prompt/CTA
- [ ] No errors in console

**Test Case: New user (no Firestore data)**

Steps:
1. Create fresh account
2. Complete onboarding but don't verify LeetCode
3. Navigate to /dashboard

Expected:
- [ ] Shows empty state or verification prompt
- [ ] No crashes or errors

---

#### 2. Refresh Button - Success Case

**Test Case: Manual refresh updates data**

Steps:
1. Log in to dashboard
2. Note current stats (e.g., 150 problems solved)
3. Solve a problem on LeetCode.com (now 151 solved)
4. Return to dashboard
5. Click "Refresh" button

Expected:
- [ ] Button shows loading spinner immediately
- [ ] Button text changes to "Refreshing..."
- [ ] Button is disabled during refresh
- [ ] After ~5-10 seconds:
  - [ ] Stats update to show new data (151 solved)
  - [ ] Button returns to normal state ("Refresh")
  - [ ] Heatmap updates with new submission
  - [ ] No error messages appear
- [ ] Console logs show successful API call

---

#### 3. Refresh Button - Rate Limit

**Test Case: Rate limiting enforces 5 refreshes/hour**

Steps:
1. Log in to dashboard
2. Click "Refresh" button 5 times rapidly (wait for each to complete)
3. Click "Refresh" a 6th time

Expected:
- [ ] First 5 refreshes work normally
- [ ] 6th refresh shows error alert:
  - [ ] Message: "Rate limit reached. Try again in X minutes."
  - [ ] X is approximately 60 minutes
- [ ] Button is NOT permanently disabled (user can see error if they try)
- [ ] Data from 5th refresh is still visible

**Test Case: Rate limit resets after 1 hour**

Steps:
1. After triggering rate limit, note the time
2. Wait 12+ minutes (for oldest refresh to expire)
3. Click "Refresh" again

Expected:
- [ ] Refresh works successfully
- [ ] New refresh timestamp is added
- [ ] Error message clears

---

#### 4. Refresh Button - API Failure

**Test Case: Handle network/API errors gracefully**

Steps:
1. Stop LeetCode API server (or disconnect internet)
2. Click "Refresh" button

Expected:
- [ ] Button shows loading spinner
- [ ] After timeout, shows error alert:
  - [ ] Message: "Failed to refresh. Please try again later."
- [ ] Old data remains visible on screen
- [ ] No crashes or blank screens

---

#### 5. Hourly Auto-Sync

**Test Case: Scheduled function updates all users**

Steps:
1. Deploy `scheduledSyncAllUsers` function
2. Trigger manually via Firebase Console (or wait for next hour)
3. Check Firestore `userProfiles` collection
4. Check Cloud Functions logs

Expected:
- [ ] Function executes without errors
- [ ] All verified users' `lastSyncedAt` timestamps are updated
- [ ] Logs show: "Hourly sync complete: X success, Y errors"
- [ ] Stats on dashboard reflect latest data

**Test Case: Handle failures gracefully**

Steps:
1. Temporarily break LeetCode API (or use invalid username)
2. Wait for hourly sync

Expected:
- [ ] Function doesn't crash completely
- [ ] Logs show error for failed users
- [ ] Successful users still get synced
- [ ] Final log shows error count

---

#### 6. Heatmap Data Conversion

**Test Case: Calendar data displays correctly**

Steps:
1. Log in to dashboard
2. Inspect heatmap component

Expected:
- [ ] Heatmap shows current year (2025)
- [ ] Each day with submissions is colored
- [ ] Hover shows date and submission count
- [ ] No "NaN" or invalid dates
- [ ] Empty days show as gray/white

**Test Case: User with no submissions this year**

Steps:
1. Create user who verified LeetCode but has no 2025 submissions
2. View dashboard

Expected:
- [ ] Heatmap shows empty calendar (all gray)
- [ ] No errors or crashes
- [ ] Still shows current year label

---

#### 7. Edge Cases

**Test Case: User switches LeetCode username**

Steps:
1. User verifies with username "user1"
2. Later re-verifies with username "user2"
3. View dashboard

Expected:
- [ ] Dashboard shows data for "user2"
- [ ] Old "user1" data is not shown
- [ ] No mixed data from both profiles

**Test Case: Multiple tabs open**

Steps:
1. Open dashboard in 2 browser tabs
2. Click refresh in tab 1
3. Check tab 2

Expected:
- [ ] Tab 1 shows updated data
- [ ] Tab 2 shows old data (no auto-refresh)
- [ ] Refreshing tab 2 manually shows new data

**Test Case: Concurrent refresh attempts**

Steps:
1. Click "Refresh" button
2. Immediately click "Refresh" again (before first completes)

Expected:
- [ ] Button is disabled during first refresh
- [ ] Second click does nothing (button disabled)
- [ ] Only one API call is made
- [ ] No duplicate updates

---

### Unit Testing (Optional)

**If adding automated tests, cover:**

1. **Rate Limiting Logic**
   - Test: Allow 5 refreshes within 1 hour
   - Test: Block 6th refresh
   - Test: Allow refresh after 1 hour from oldest timestamp
   - Test: Calculate correct "minutes remaining" message

2. **Calendar Data Conversion**
   - Test: Convert Unix timestamp to YYYY-MM-DD format
   - Test: Handle empty calendar
   - Test: Handle malformed data gracefully

3. **Batch Processing**
   - Test: Process users in batches of 10
   - Test: Continue processing even if one user fails
   - Test: Return correct success/error counts

---

## Success Criteria

This feature is complete when all of the following are true:

✅ **Dashboard displays real data**
- All mock data variables are removed
- Stats, heatmap, badges, recent submissions load from Firestore

✅ **Heatmap works correctly**
- Displays current year submissions
- Calendar data is converted from timestamps to date strings
- Empty days show as gray, active days show colored

✅ **Refresh button works**
- Shows loading spinner during refresh
- Updates data after successful refresh
- Returns to normal state after completion

✅ **Rate limiting is enforced**
- Allows 5 manual refreshes per hour
- Shows clear error message for 6th refresh
- Calculates and displays "try again in X minutes"
- Rate limit resets correctly after 1 hour

✅ **Error handling is clear**
- Rate limit errors show specific message with time remaining
- API failures show generic error message
- Old data remains visible when refresh fails
- No crashes or blank screens on errors

✅ **Hourly auto-sync works**
- Scheduled function runs every hour
- Updates all verified users' Firestore data
- Processes users in batches (10 at a time)
- Logs success/error counts
- Bypasses rate limits (auto-sync, not user-initiated)

✅ **All manual tests pass**
- See testing checklist above
- No regressions in existing features

---

## Implementation Notes

### Code Organization

**Frontend changes:**
- `frontend/src/pages/Dashboard.tsx` - Replace mock data, add refresh button logic
- `frontend/src/lib/firebase.ts` - No changes needed (already configured)

**Backend changes:**
- `firebase-functions/functions/src/index.ts`:
  - Enhance `ingestLeetCodeProfile` with rate limiting
  - Add `ingestLeetCodeProfileInternal` helper
  - Add `scheduledSyncAllUsers` scheduled function

**New Firestore collection:**
- `refreshMeta/{username}` - Rate limit tracking

### Deployment Steps

1. **Deploy Cloud Functions first:**
   ```bash
   cd firebase-functions
   firebase deploy --only functions
   ```

2. **Test in emulator:**
   ```bash
   firebase emulators:start
   ```

3. **Deploy frontend:**
   ```bash
   cd frontend
   npm run build
   vercel --prod
   ```

### Monitoring

**Check Cloud Function logs:**
- `ingestLeetCodeProfile` - Manual refresh calls
- `scheduledSyncAllUsers` - Hourly sync results

**Watch Firestore usage:**
- Monitor read/write counts (hourly sync will increase writes)
- Alert if error rate is high

**Track user behavior:**
- How often do users manually refresh?
- Are rate limits being hit frequently?
- Should we adjust limit (5/hour) based on usage?

---

## Future Enhancements (Out of Scope)

**Not included in this design, but could be added later:**

1. **Year selector for heatmap**
   - Allow users to view 2024, 2023, etc.
   - Dropdown to switch years

2. **Refresh countdown timer**
   - Show "Next refresh available in 11:23" under button
   - Visual countdown for better UX

3. **Optimistic UI updates**
   - Show loading skeleton while fetching Firestore data
   - Smoother transitions

4. **Smart batching for auto-sync**
   - Only sync 100 users per hour (rotate through all)
   - Reduces API costs for large user base

5. **Admin controls**
   - Configurable sync frequency (hourly, 6-hour, daily)
   - Pause auto-sync temporarily

6. **Webhook-based updates**
   - LeetCode notifies us when user solves a problem
   - Real-time updates without polling

---

## Related Issues

- #29: Implement dashboard refresh button with rate limiting
- #31: Fetch and display LeetCode heatmap data

---

## Conclusion

This design provides a complete solution for displaying real LeetCode data on the dashboard with manual refresh capability and automatic hourly syncing. The rate limiting prevents abuse while still allowing users to get fresh data when needed. The hourly auto-sync ensures leaderboards stay accurate even for users who don't log in frequently.

**Key Architectural Decisions:**
1. Dashboard loads fast (Firestore reads only, no API calls)
2. Separate `refreshMeta` collection for clean schema
3. Rate limiting at Cloud Function level (5 refreshes/hour)
4. Hourly auto-sync for all verified users (keeps leaderboard fresh)
5. Current year only for heatmap (simplicity)
6. Clear error messages for better UX

**Next Steps:**
1. Review and approve this design
2. Create detailed implementation plan (use `superpowers:writing-plans`)
3. Implement backend changes first (rate limiting, auto-sync)
4. Implement frontend changes (real data, refresh button)
5. Test thoroughly with checklist above
6. Deploy to production
