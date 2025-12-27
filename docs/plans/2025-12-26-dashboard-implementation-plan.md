# Dashboard Real Data & Refresh Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace mock data on dashboard with real Firestore reads, add manual refresh button with rate limiting, and implement hourly auto-sync for all verified users.

**Architecture:** Frontend reads cached data from Firestore (fast page loads), manual refresh calls Cloud Function with rate limiting (5/hour tracked in refreshMeta collection), scheduled function syncs all users hourly.

**Tech Stack:** React, TypeScript, Firestore, Firebase Cloud Functions v2, Cloud Scheduler

---

## Prerequisites

**Before starting:**
1. Emulators running: `cd firebase-functions && firebase emulators:start`
2. Frontend dev server: `cd frontend && npm run dev`
3. LeetCode API running: `cd leetcode-api && LEETBOARD_API_SECRET=<key> npm run dev`

---

## Task 1: Add Calendar Data Conversion Utility

**Files:**
- Create: `frontend/src/lib/calendarUtils.ts`

**Step 1: Create calendar conversion utility**

```typescript
/**
 * Converts Firestore calendar format (Unix timestamps) to heatmap format (date strings)
 * @param firestoreCalendar - Object with timestamp keys and submission count values
 * @returns Object with YYYY-MM-DD keys and submission count values
 */
export function convertCalendarData(
  firestoreCalendar: Record<string, number> | undefined | null
): Record<string, number> {
  if (!firestoreCalendar) {
    return {};
  }

  const converted: Record<string, number> = {};

  for (const [timestamp, count] of Object.entries(firestoreCalendar)) {
    const date = new Date(parseInt(timestamp) * 1000); // Convert seconds to milliseconds
    const dateString = date.toISOString().split('T')[0]; // "2024-01-01"
    converted[dateString] = count;
  }

  return converted;
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd frontend && npm run build`
Expected: No TypeScript errors

**Step 3: Commit**

```bash
git add frontend/src/lib/calendarUtils.ts
git commit -m "feat: add calendar data conversion utility

Converts Firestore Unix timestamps to YYYY-MM-DD format for heatmap display.

🤖 Generated with Claude Code
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Update Dashboard to Fetch Real Firestore Data

**Files:**
- Modify: `frontend/src/pages/Dashboard.tsx`

**Step 1: Add Firestore imports and state**

At the top of `Dashboard.tsx`, replace existing imports and add:

```typescript
import { useState, useEffect } from "react";
import { RefreshCw, ExternalLink, Flame, Trophy, Code2, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import SubmissionHeatmap from "@/components/dashboard/SubmissionHeatmap";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { doc, getDoc } from "firebase/firestore";
import { db, functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { convertCalendarData } from "@/lib/calendarUtils";
```

**Step 2: Replace mock data with real data fetching**

Find the mock data constants and replace the entire `Dashboard` component with:

```typescript
const Dashboard = () => {
  const { user, userProfile } = useAuth();

  // Data state
  const [profileData, setProfileData] = useState<any>(null);
  const [calendarData, setCalendarData] = useState<any>(null);
  const [badgesData, setBadgesData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Refresh state
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  // Fetch dashboard data from Firestore
  const fetchDashboardData = async () => {
    if (!userProfile?.leetcodeUsername) {
      setLoading(false);
      return;
    }

    const username = userProfile.leetcodeUsername;
    const year = new Date().getFullYear();

    try {
      setLoading(true);

      // Parallel reads from Firestore
      const [profile, calendar, badges] = await Promise.all([
        getDoc(doc(db, "userProfiles", username)),
        getDoc(doc(db, "userCalendars", `${username}_${year}`)),
        getDoc(doc(db, "userBadges", username)),
      ]);

      setProfileData(profile.exists() ? profile.data() : null);
      setCalendarData(calendar.exists() ? calendar.data() : null);
      setBadgesData(badges.exists() ? badges.data() : null);
    } catch (error) {
      console.error("Failed to load dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Load data on mount
  useEffect(() => {
    fetchDashboardData();
  }, [userProfile?.leetcodeUsername]);

  // Manual refresh handler
  const handleRefresh = async () => {
    if (!userProfile?.leetcodeUsername) return;

    setIsRefreshing(true);
    setRefreshError(null);

    try {
      const ingest = httpsCallable(functions, "ingestLeetCodeProfile");
      await ingest({
        username: userProfile.leetcodeUsername,
        year: new Date().getFullYear(),
      });

      // Re-fetch data from Firestore
      await fetchDashboardData();
    } catch (error: any) {
      console.error("Refresh error:", error);

      if (error.code === "functions/resource-exhausted") {
        setRefreshError(error.message || "Rate limit reached. Try again later.");
      } else if (error.code === "functions/unavailable") {
        setRefreshError("LeetCode API is currently unavailable. Try again later.");
      } else {
        setRefreshError("Failed to refresh. Please try again later.");
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <AppLayout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Loading your dashboard...</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  // Not verified state
  if (!userProfile?.leetcodeVerified || !profileData) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-2xl mx-auto text-center">
            <Code2 className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h1 className="text-2xl font-bold mb-2">Verify Your LeetCode Profile</h1>
            <p className="text-muted-foreground mb-6">
              Complete LeetCode verification to see your dashboard.
            </p>
            <Button onClick={() => window.location.href = "/onboarding"}>
              Go to Verification
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // Convert calendar data for heatmap
  const heatmapData = convertCalendarData(calendarData?.submissionCalendar);

  // Calculate last synced time
  const lastSyncedAt = profileData?.lastSyncedAt?.toDate?.() || new Date(profileData?.lastSyncedAt);
  const timeSinceSync = lastSyncedAt ? Math.floor((Date.now() - lastSyncedAt.getTime()) / 1000 / 60) : null;

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            {profileData?.avatar && (
              <img
                src={profileData.avatar}
                alt={profileData.name || userProfile.leetcodeUsername}
                className="w-16 h-16 rounded-full"
              />
            )}
            <div>
              <h1 className="text-3xl font-bold">
                {profileData?.name || userProfile.displayName || "Dashboard"}
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <a
                  href={`https://leetcode.com/${userProfile.leetcodeUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1"
                >
                  @{userProfile.leetcodeUsername}
                  <ExternalLink className="w-3 h-3" />
                </a>
                {timeSinceSync !== null && (
                  <span className="text-sm text-muted-foreground">
                    • Updated {timeSinceSync < 1 ? "just now" : `${timeSinceSync}m ago`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Button
            onClick={handleRefresh}
            disabled={isRefreshing}
            variant="outline"
            size="sm"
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
        </div>

        {/* Refresh Error */}
        {refreshError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{refreshError}</AlertDescription>
          </Alert>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Total Solved</span>
              <Trophy className="w-5 h-5 text-primary" />
            </div>
            <p className="text-3xl font-bold">{profileData?.totalSolved || 0}</p>
            <div className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-easy">Easy</span>
                <span className="font-medium">{profileData?.easySolved || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-medium">Medium</span>
                <span className="font-medium">{profileData?.mediumSolved || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-hard">Hard</span>
                <span className="font-medium">{profileData?.hardSolved || 0}</span>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Current Streak</span>
              <Flame className="w-5 h-5 text-orange-500" />
            </div>
            <p className="text-3xl font-bold">{calendarData?.streak || 0}</p>
            <p className="text-sm text-muted-foreground mt-1">days</p>
          </div>

          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Ranking</span>
              <Trophy className="w-5 h-5 text-yellow-500" />
            </div>
            <p className="text-3xl font-bold">
              {profileData?.ranking ? profileData.ranking.toLocaleString() : "N/A"}
            </p>
          </div>

          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Active Days</span>
              <Code2 className="w-5 h-5 text-primary" />
            </div>
            <p className="text-3xl font-bold">{calendarData?.totalActiveDays || 0}</p>
            <p className="text-sm text-muted-foreground mt-1">this year</p>
          </div>
        </div>

        {/* Heatmap */}
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-xl font-semibold mb-4">Submission Activity</h2>
          <SubmissionHeatmap data={heatmapData} />
        </div>

        {/* Recent Submissions */}
        {profileData?.recentSubmissions && profileData.recentSubmissions.length > 0 && (
          <div className="bg-card rounded-xl border border-border p-6">
            <h2 className="text-xl font-semibold mb-4">Recent Submissions</h2>
            <div className="space-y-3">
              {profileData.recentSubmissions.slice(0, 5).map((submission: any, index: number) => (
                <div
                  key={index}
                  className="flex items-center justify-between py-2 border-b border-border last:border-0"
                >
                  <div>
                    <a
                      href={`https://leetcode.com/problems/${submission.titleSlug || submission.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium hover:text-primary"
                    >
                      {submission.title}
                    </a>
                    <span
                      className={`ml-2 text-xs px-2 py-0.5 rounded ${
                        submission.difficulty === "easy" || submission.difficulty === "Easy"
                          ? "bg-easy/20 text-easy"
                          : submission.difficulty === "medium" || submission.difficulty === "Medium"
                          ? "bg-medium/20 text-medium"
                          : "bg-hard/20 text-hard"
                      }`}
                    >
                      {submission.difficulty}
                    </span>
                  </div>
                  {submission.timestamp && (
                    <span className="text-sm text-muted-foreground">
                      {new Date(submission.timestamp).toLocaleDateString()}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Badges */}
        {badgesData?.badges && badgesData.badges.length > 0 && (
          <div className="bg-card rounded-xl border border-border p-6">
            <h2 className="text-xl font-semibold mb-4">
              Badges ({badgesData.badgesCount || 0})
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {badgesData.badges.slice(0, 8).map((badge: any, index: number) => (
                <div key={index} className="text-center">
                  {badge.icon && (
                    <img
                      src={badge.icon}
                      alt={badge.displayName || badge.name}
                      className="w-16 h-16 mx-auto mb-2"
                    />
                  )}
                  <p className="text-sm font-medium">{badge.displayName || badge.name}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Dashboard;
```

**Step 3: Verify TypeScript compiles**

Run: `cd frontend && npm run build`
Expected: No TypeScript errors

**Step 4: Test in browser**

1. Start emulators and frontend dev server
2. Navigate to http://localhost:5173/dashboard
3. Should show real data or loading state

**Step 5: Commit**

```bash
git add frontend/src/pages/Dashboard.tsx
git commit -m "feat: replace mock data with real Firestore reads

- Fetch userProfiles, userCalendars, userBadges from Firestore
- Add loading state
- Add unverified state
- Add manual refresh button (not functional yet)
- Convert calendar data for heatmap display

Related: #29, #31

🤖 Generated with Claude Code
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Add Rate Limiting to Cloud Function

**Files:**
- Modify: `firebase-functions/functions/src/index.ts`

**Step 1: Add rate limiting logic to ingestLeetCodeProfile**

Find the `ingestLeetCodeProfile` function (around line 126) and add rate limiting check after the authentication check:

After this block:
```typescript
const authUid = request.auth?.uid;
if (!authUid) {
  throw new HttpsError("unauthenticated", "Authentication is required.");
}
```

Add:

```typescript
const payload = request.data ?? {};
const requestedUsername = String(payload.username ?? "").trim();

if (!requestedUsername) {
  throw new HttpsError("invalid-argument", "Username is required.");
}

const targetYear = resolveYear(payload.year);

const userDocRef = db.collection("users").doc(authUid);
const userSnap = await userDocRef.get();

if (!userSnap.exists) {
  throw new HttpsError(
    "failed-precondition",
    "User profile is missing in Firestore."
  );
}

const userData = userSnap.data() as UsersDoc;
const linkedUsername = String(userData.leetcodeUsername ?? "").trim();

if (!linkedUsername) {
  throw new HttpsError(
    "failed-precondition",
    "Link a LeetCode username before requesting a refresh."
  );
}

if (linkedUsername.toLowerCase() !== requestedUsername.toLowerCase()) {
  throw new HttpsError(
    "permission-denied",
    "You can only refresh your linked LeetCode username."
  );
}

// NEW: Rate limiting check
const now = new Date();
const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

const refreshMetaRef = db.collection("refreshMeta").doc(linkedUsername);
const refreshMetaSnap = await refreshMetaRef.get();

if (refreshMetaSnap.exists) {
  const refreshData = refreshMetaSnap.data();
  const timestamps = refreshData?.refreshTimestamps || [];

  // Filter to only timestamps in last hour
  const recentRefreshes = timestamps.filter(
    (ts: any) => {
      const tsDate = ts.toDate ? ts.toDate() : new Date(ts);
      return tsDate > oneHourAgo;
    }
  );

  if (recentRefreshes.length >= 5) {
    // Calculate when next refresh is available
    const oldestRefresh = recentRefreshes[0].toDate ? recentRefreshes[0].toDate() : new Date(recentRefreshes[0]);
    const nextAvailable = new Date(oldestRefresh.getTime() + 60 * 60 * 1000);
    const minutesLeft = Math.ceil((nextAvailable.getTime() - now.getTime()) / 60000);

    throw new HttpsError(
      "resource-exhausted",
      `Rate limit reached. Try again in ${minutesLeft} minutes.`
    );
  }
}
```

**Step 2: Update refreshMeta after successful sync**

Find the end of the `ingestLeetCodeProfile` function, before the final return statement, and add:

```typescript
// Update refreshMeta after successful sync
await refreshMetaRef.set({
  uid: authUid,
  username: linkedUsername,
  lastManualRefreshAt: FieldValue.serverTimestamp(),
  refreshTimestamps: FieldValue.arrayUnion(Timestamp.now()),
  updatedByUid: authUid,
}, { merge: true });
```

Make sure to add the Timestamp import at the top if not already there:

```typescript
import {getFirestore, FieldValue, Timestamp} from "firebase-admin/firestore";
```

**Step 3: Build the functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: No TypeScript errors

**Step 4: Test rate limiting**

1. Restart emulators
2. Call refresh 5 times from dashboard
3. 6th call should show rate limit error

**Step 5: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add rate limiting to manual refresh

- Check refreshMeta collection for last 5 refreshes
- Reject with 'try again in X minutes' if limit exceeded
- Update refreshMeta after successful sync
- 5 refreshes per hour limit

Related: #29

🤖 Generated with Claude Code
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Add Scheduled Hourly Sync Function

**Files:**
- Modify: `firebase-functions/functions/src/index.ts`

**Step 1: Add scheduled function import**

At the top of `index.ts`, add:

```typescript
import {onSchedule} from "firebase-functions/v2/scheduler";
```

**Step 2: Add internal sync helper function**

Add this function before the exports at the bottom of the file:

```typescript
/**
 * Internal version of ingestLeetCodeProfile for auto-sync
 * Bypasses rate limits (server-initiated, not user-initiated)
 */
async function ingestLeetCodeProfileInternal(
  username: string,
  uid: string
): Promise<void> {
  const currentYear = new Date().getUTCFullYear();

  assertApiConfig();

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

  // Build documents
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

**Step 3: Add scheduled sync function**

Add this export at the bottom of the file:

```typescript
export const scheduledSyncAllUsers = onSchedule(
  {
    schedule: "0 * * * *", // Every hour at :00 minutes
    timeZone: "America/Edmonton",
    region: "us-central1",
    secrets: ["LEETBOARD_API_KEY"],
    timeoutSeconds: 540, // 9 minutes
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
    const batchSize = 10;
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
```

**Step 4: Build functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: No TypeScript errors

**Step 5: Test scheduled function (manual trigger)**

Run: `cd firebase-functions && firebase emulators:start`
Then in Firebase Emulator UI (http://localhost:4000), go to Functions and manually trigger `scheduledSyncAllUsers`

Expected: Logs show "Hourly sync complete: X success, Y errors"

**Step 6: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add hourly auto-sync for all verified users

- Add scheduledSyncAllUsers Cloud Scheduler function
- Runs every hour at :00 minutes
- Syncs all verified users in batches of 10
- Bypasses rate limits (server-initiated)
- Logs success/error counts

Related: #29

🤖 Generated with Claude Code
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Add Firestore Security Rules for refreshMeta

**Files:**
- Modify: `firebase-functions/firestore.rules`

**Step 1: Add refreshMeta collection rules**

In `firestore.rules`, add this rule after the existing collection rules:

```javascript
match /refreshMeta/{username} {
  // Users can read their own refresh metadata
  allow read: if request.auth != null &&
                 get(/databases/$(database)/documents/users/$(request.auth.uid)).data.leetcodeUsername == username;
  // Only Cloud Functions can write
  allow write: if false;
}
```

**Step 2: Deploy rules to emulator**

Rules are automatically loaded by emulator on restart.

Run: Restart emulators with `Ctrl+C` then `firebase emulators:start`

**Step 3: Commit**

```bash
git add firebase-functions/firestore.rules
git commit -m "feat: add Firestore rules for refreshMeta collection

Users can read their own refresh metadata but cannot write.
Only Cloud Functions can write to refreshMeta.

Related: #29

🤖 Generated with Claude Code
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 6: End-to-End Testing

**Files:**
- None (testing only)

**Step 1: Test dashboard data display**

1. Ensure emulators are running
2. Navigate to http://localhost:5173/dashboard
3. Verify:
   - [ ] Real data displays (not mock)
   - [ ] Stats cards show correct numbers
   - [ ] Heatmap displays current year
   - [ ] Recent submissions appear
   - [ ] Badges display

**Step 2: Test manual refresh**

1. Click "Refresh" button
2. Verify:
   - [ ] Button shows "Refreshing..." with spinner
   - [ ] Data updates after ~5-10 seconds
   - [ ] Button returns to normal state
   - [ ] No error messages

**Step 3: Test rate limiting**

1. Click refresh 5 times (wait for each to complete)
2. Click a 6th time
3. Verify:
   - [ ] Error alert shows: "Rate limit reached. Try again in X minutes"
   - [ ] Data from 5th refresh still visible

**Step 4: Test hourly sync**

1. In Firebase Emulator UI (http://localhost:4000/functions)
2. Manually trigger `scheduledSyncAllUsers`
3. Check logs for:
   - [ ] "Starting hourly sync for all verified users"
   - [ ] "Hourly sync complete: X success, Y errors"
4. Check Firestore:
   - [ ] userProfiles `lastSyncedAt` updated

**Step 5: Document test results**

Create a comment or note documenting test results for review.

---

## Task 7: Build and Deploy

**Files:**
- None (deployment only)

**Step 1: Build frontend**

Run: `cd frontend && npm run build`
Expected: Build succeeds with no errors

**Step 2: Build functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds with no errors

**Step 3: Deploy functions to production** (ONLY if approved)

Run: `cd firebase-functions && firebase deploy --only functions`

**Step 4: Deploy frontend to Vercel** (ONLY if approved)

Run: `cd frontend && vercel --prod`

---

## Success Criteria

✅ Dashboard displays real Firestore data (no mock data)
✅ Heatmap shows current year submissions with correct date format
✅ Refresh button works with loading state
✅ Rate limiting enforces 5 refreshes/hour with clear error messages
✅ Hourly auto-sync updates all verified users
✅ All manual tests pass
✅ Frontend and functions build without errors

---

## Notes

- **LEETBOARD_API_KEY** must be set in `.env.local` for local development
- Scheduled function will only run in production (not in emulator automatically)
- Rate limit resets after 1 hour from oldest refresh timestamp
- Auto-sync bypasses rate limits (server-initiated, not user-initiated)
