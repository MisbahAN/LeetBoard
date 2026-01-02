# Instant Leaderboard Sync & Longest Streak Fix Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix two critical bugs: (1) New users appear on leaderboard immediately after LeetCode verification without waiting for hourly sync, and (2) Longest streak correctly tracks all-time personal record across years instead of only current year.

**Architecture:**
- Issue #92: Implement incremental cache update system that updates only affected cache documents when a single user's data changes, avoiding full cache rebuild for scalability with 1000+ users
- Longest Streak: Store `longestStreak` as a never-decreasing field in `leaderboards` collection, computed across all `activeYears` during initial verification, then updated only when current streak exceeds it

**Tech Stack:** Firebase Cloud Functions (Node.js 24, TypeScript), Firestore, LeetCode Render API

---

## Prerequisites

**Verify current state:**
- `firebase-functions/functions/src/index.ts` has `verifyLeetCodeProfile` and `ingestLeetCodeProfile` functions
- `firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts` exists and exports `rebuildLeaderboardCacheInternal`
- `leaderboardCache` collection exists with 8 documents: `main-{metric}` and `public-{metric}` for each of 4 metrics

---

## Task 1: Create Incremental Cache Update Helper Function

**Files:**
- Create: `firebase-functions/functions/src/leaderboard/updateLeaderboardCache.ts`

**Step 1: Create the incremental cache update function**

Create `firebase-functions/functions/src/leaderboard/updateLeaderboardCache.ts`:

```typescript
import * as admin from "firebase-admin";
import * as logger from "firebase-functions/logger";

const db = admin.firestore();

interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string | null;
  universityLogo: string | null;
  totalSolved: number;
  solvedLast30: number;
  currentStreak: number;
  longestStreak: number;
  leetcodeUsername: string | null;
  degreeLevel?: string;
  program?: string;
  graduationYear?: number;
}

type SortMetric = "currentStreak" | "totalSolved" | "solvedLast30" | "longestStreak";

const SORT_METRICS: SortMetric[] = ["currentStreak", "totalSolved", "solvedLast30", "longestStreak"];

/**
 * Incrementally update leaderboard cache for a single user.
 * This updates the 8 cache documents (4 metrics × 2 visibility levels) by:
 * 1. Reading each cache document
 * 2. Removing old entry for this user (if exists)
 * 3. Inserting new entry in correct sorted position
 * 4. Recalculating ranks
 * 5. Writing back to Firestore
 *
 * This is more efficient than full rebuild for single-user updates (O(n) vs O(n log n)).
 */
export async function updateLeaderboardCacheForUser(
  username: string,
  leaderboardData: Record<string, unknown>
): Promise<void> {
  logger.info("Incrementally updating leaderboard cache for user", { username });

  const batch = db.batch();

  // Process all 8 cache documents (4 metrics × 2 visibility levels)
  for (const metric of SORT_METRICS) {
    for (const visibility of ["main", "public"]) {
      const cacheDocId = `${visibility}-${metric}`;
      const cacheRef = db.collection("leaderboardCache").doc(cacheDocId);

      const cacheDoc = await cacheRef.get();

      if (!cacheDoc.exists) {
        logger.warn(`Cache document ${cacheDocId} does not exist, skipping`, { username });
        continue;
      }

      const cacheData = cacheDoc.data();
      let users = (cacheData?.users as LeaderboardUser[]) || [];

      // Remove existing entry for this user
      users = users.filter(u => u.leetcodeUsername !== username);

      // Check visibility filter for public caches
      const isPublic = leaderboardData.publicProfile === true;
      const showUsername = leaderboardData.leetcodeProfilePublic === true;

      if (visibility === "public" && !isPublic) {
        // User is not public, just remove them from public caches
        batch.set(cacheRef, {
          users,
          lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
          totalUsers: users.length,
        });
        continue;
      }

      // Create new user entry
      const newUser: LeaderboardUser = {
        rank: 0, // Will be recalculated
        uid: leaderboardData.uid as string,
        displayName: leaderboardData.displayName as string,
        avatar: (leaderboardData.avatar as string) || null,
        university: (leaderboardData.university as string) || null,
        universityLogo: getUniversityLogo(leaderboardData.university as string),
        totalSolved: (leaderboardData.totalSolved as number) || 0,
        solvedLast30: (leaderboardData.solvedLast30 as number) || 0,
        currentStreak: (leaderboardData.currentStreak as number) || 0,
        longestStreak: (leaderboardData.longestStreak as number) || 0,
        leetcodeUsername: showUsername ? username : null,
        degreeLevel: leaderboardData.degreeLevel as string | undefined,
        program: leaderboardData.program as string | undefined,
        graduationYear: leaderboardData.graduationYear as number | undefined,
      };

      // Insert in correct sorted position
      const insertIndex = findInsertPosition(users, newUser, metric);
      users.splice(insertIndex, 0, newUser);

      // Recalculate ranks based on metric
      users = recalculateRanks(users, metric);

      // Update cache document
      batch.set(cacheRef, {
        users,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        totalUsers: users.length,
      });
    }
  }

  await batch.commit();
  logger.info("Leaderboard cache updated incrementally", { username });
}

/**
 * Find the correct insert position for a user in a sorted array.
 * Uses binary search for O(log n) performance.
 */
function findInsertPosition(
  users: LeaderboardUser[],
  newUser: LeaderboardUser,
  metric: SortMetric
): number {
  let left = 0;
  let right = users.length;

  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (compareUsers(users[mid], newUser, metric) > 0) {
      left = mid + 1;
    } else {
      right = mid;
    }
  }

  return left;
}

/**
 * Compare two users based on a metric.
 * Returns: positive if a < b (a should come after b in descending order)
 *          negative if a > b (a should come before b)
 *          0 if equal
 */
function compareUsers(a: LeaderboardUser, b: LeaderboardUser, metric: SortMetric): number {
  const aValue = a[metric];
  const bValue = b[metric];

  // Descending order (higher values first)
  if (bValue !== aValue) {
    return bValue - aValue;
  }

  // Tie-breaker: alphabetical by display name
  return a.displayName.localeCompare(b.displayName);
}

/**
 * Recalculate ranks after insertion.
 * Ranks are 1-indexed and handle ties (same value = same rank).
 */
function recalculateRanks(users: LeaderboardUser[], metric: SortMetric): LeaderboardUser[] {
  let currentRank = 1;

  return users.map((user, index) => {
    // If not first user and value differs from previous, update rank
    if (index > 0 && user[metric] !== users[index - 1][metric]) {
      currentRank = index + 1;
    }

    return { ...user, rank: currentRank };
  });
}

/**
 * Get university logo path from university name.
 */
function getUniversityLogo(university: string | null): string | null {
  if (!university) return null;

  const universityLogos: Record<string, string> = {
    "University of Alberta": "/university-logos/ualberta.png",
    "University of Calgary": "/university-logos/ucalgary.jpeg",
    "University of Waterloo": "/university-logos/uwaterloo.webp",
    "University of Toronto": "/university-logos/utoronto.png",
    "University of British Columbia": "/university-logos/ubc.png",
  };

  return universityLogos[university] || null;
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds with no errors

**Step 3: Commit incremental cache update helper**

```bash
git add firebase-functions/functions/src/leaderboard/updateLeaderboardCache.ts
git commit -m "feat: add incremental leaderboard cache update helper #92"
```

---

## Task 2: Update verifyLeetCodeProfile to Use Incremental Cache Update

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:1269-1280`

**Step 1: Import the incremental cache update function**

Add import at top of `firebase-functions/functions/src/index.ts`:

```typescript
import { updateLeaderboardCacheForUser } from "./leaderboard/updateLeaderboardCache.js";
```

**Step 2: Call incremental cache update after batch commit**

Find the section after `await batch.commit();` in `verifyLeetCodeProfile` (around line 1269) and add:

```typescript
    await batch.commit();

    logger.info("LeetCode profile verified and data synced", {
      uid: authUid,
      username: leetcodeUsername,
      totalSolved: stats.totalSolved ?? 0,
    });

    // Update leaderboard cache incrementally for instant visibility
    await updateLeaderboardCacheForUser(leetcodeUsername, leaderboardDoc);

    return {
      verified: true,
      username: leetcodeUsername,
```

**Step 3: Verify TypeScript compiles**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds

**Step 4: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: update cache after LeetCode verification #92"
```

---

## Task 3: Update ingestLeetCodeProfile to Use Incremental Cache Update

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:333-340`

**Step 1: Call incremental cache update after batch commit**

Find the section after `await batch.commit();` in `ingestLeetCodeProfile` (around line 333) and add:

```typescript
    await batch.commit();

    logger.info("Render ingestion complete", {
      uid: authUid,
      username: linkedUsername,
      year: targetYear,
    });

    // Update leaderboard cache incrementally for instant visibility
    await updateLeaderboardCacheForUser(linkedUsername, leaderboardDoc);

    return {
      success: true,
```

**Step 2: Verify TypeScript compiles**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: update cache after manual refresh #92"
```

---

## Task 4: Fix Longest Streak - Compute Across All Years

**Files:**
- Modify: `firebase-functions/functions/src/index.ts` (create new helper function)

**Step 1: Create helper function to compute longest streak across all years**

Add this function after `computeLongestStreak` (around line 523):

```typescript
/**
 * Computes longest streak across ALL years in activeYears array.
 * Fetches calendar data for each year and finds the maximum streak.
 * This ensures longest streak is an all-time record, not just current year.
 */
async function computeLongestStreakAllTime(
  username: string,
  activeYears: number[]
): Promise<number> {
  if (!activeYears || activeYears.length === 0) {
    return 0;
  }

  let maxStreak = 0;

  // Fetch calendar for each active year
  for (const year of activeYears) {
    try {
      const calendar = await fetchFromRender<RenderCalendarResponse>(
        `${username}/calendar?year=${year}`
      );

      const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
      const yearStreak = computeLongestStreak(parsedCalendar);

      if (yearStreak > maxStreak) {
        maxStreak = yearStreak;
      }
    } catch (error) {
      logger.warn(`Failed to fetch calendar for year ${year}`, { username, year, error });
      // Continue with other years
    }
  }

  return maxStreak;
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add all-time longest streak computation"
```

---

## Task 5: Update verifyLeetCodeProfile to Compute All-Time Longest Streak

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:1165-1186`

**Step 1: Replace longest streak computation with all-time version**

Find the section in `verifyLeetCodeProfile` where `longestStreak` is computed (around line 1165) and replace:

```typescript
    const computedCurrentStreak = typeof calendar.streak === "number"
      ? calendar.streak
      : computeCurrentStreak(parsedCalendar);
    const longestStreak = computeLongestStreak(parsedCalendar);
```

With:

```typescript
    const computedCurrentStreak = typeof calendar.streak === "number"
      ? calendar.streak
      : computeCurrentStreak(parsedCalendar);

    // Compute longest streak across ALL years for all-time record
    const longestStreak = await computeLongestStreakAllTime(
      leetcodeUsername,
      calendar.activeYears ?? [currentYear]
    );
```

**Step 2: Verify TypeScript compiles**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: compute all-time longest streak on verification"
```

---

## Task 6: Update ingestLeetCodeProfile to Preserve Longest Streak

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:228-250`

**Step 1: Read existing longest streak before computing new one**

Find the section in `ingestLeetCodeProfile` where `longestStreak` is computed (around line 228-232) and replace:

```typescript
    const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);

    // Process recent submissions to deduplicate and filter for accepted only
    const processedSubmissions = getUniqueAcceptedSubmissions(
      stats.recentSubmissions ?? []
    );
    const solvedLast30 = computeSolvedCurrentMonth(processedSubmissions);

    const computedCurrentStreak = typeof calendar.streak === "number"
      ? calendar.streak
      : computeCurrentStreak(parsedCalendar);
    const longestStreak = computeLongestStreak(parsedCalendar);
```

With:

```typescript
    const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);

    // Process recent submissions to deduplicate and filter for accepted only
    const processedSubmissions = getUniqueAcceptedSubmissions(
      stats.recentSubmissions ?? []
    );
    const solvedLast30 = computeSolvedCurrentMonth(processedSubmissions);

    const computedCurrentStreak = typeof calendar.streak === "number"
      ? calendar.streak
      : computeCurrentStreak(parsedCalendar);

    // Get existing longest streak from leaderboards collection
    const existingLeaderboardDoc = await db.collection("leaderboards").doc(linkedUsername).get();
    const existingLongestStreak = existingLeaderboardDoc.exists
      ? (existingLeaderboardDoc.data()?.longestStreak as number) || 0
      : 0;

    // Longest streak is never-decreasing: max of existing and current
    const currentYearLongestStreak = computeLongestStreak(parsedCalendar);
    const longestStreak = Math.max(existingLongestStreak, currentYearLongestStreak, computedCurrentStreak);
```

**Step 2: Verify TypeScript compiles**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: preserve longest streak as never-decreasing field"
```

---

## Task 7: Update syncUserProfile to Preserve Longest Streak

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:1367-1402`

**Step 1: Read existing longest streak and preserve it**

Find the section in `syncUserProfile` where `longestStreak` is computed (around line 1375-1378) and replace:

```typescript
  const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);

  // Process recent submissions to deduplicate and filter for accepted only
  const processedSubmissions = getUniqueAcceptedSubmissions(
    stats.recentSubmissions ?? []
  );
  const solvedLast30 = computeSolvedCurrentMonth(processedSubmissions);

  const computedCurrentStreak = typeof calendar.streak === "number"
    ? calendar.streak
    : computeCurrentStreak(parsedCalendar);
  const longestStreak = computeLongestStreak(parsedCalendar);
```

With:

```typescript
  const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);

  // Process recent submissions to deduplicate and filter for accepted only
  const processedSubmissions = getUniqueAcceptedSubmissions(
    stats.recentSubmissions ?? []
  );
  const solvedLast30 = computeSolvedCurrentMonth(processedSubmissions);

  const computedCurrentStreak = typeof calendar.streak === "number"
    ? calendar.streak
    : computeCurrentStreak(parsedCalendar);

  // Get existing longest streak from leaderboards collection
  const existingLeaderboardDoc = await db.collection("leaderboards").doc(username).get();
  const existingLongestStreak = existingLeaderboardDoc.exists
    ? (existingLeaderboardDoc.data()?.longestStreak as number) || 0
    : 0;

  // Longest streak is never-decreasing: max of existing and current
  const currentYearLongestStreak = computeLongestStreak(parsedCalendar);
  const longestStreak = Math.max(existingLongestStreak, currentYearLongestStreak, computedCurrentStreak);
```

**Step 2: Verify TypeScript compiles**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: preserve longest streak in scheduled sync"
```

---

## Task 8: Deploy Firebase Functions

**Files:**
- Deploy: All Firebase Cloud Functions

**Step 1: Build functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds with no errors

**Step 2: Deploy functions**

Run: `cd firebase-functions && firebase deploy --only functions`
Expected: All functions deploy successfully

**Step 3: Verify deployment**

Check Firebase Console > Functions to ensure all functions are deployed and active.

**Step 4: Commit deployment note**

```bash
git add .
git commit -m "chore: deploy instant sync and longest streak fixes #92"
```

---

## Task 9: Manual Testing

**Manual Test 1: New User Instant Leaderboard Sync**

1. Create a new test account
2. Complete onboarding (email verification + profile info)
3. Link LeetCode account
4. **Expected:** User appears on leaderboard immediately without waiting for hourly sync
5. **Verify:** Check leaderboard UI, search for user, confirm they appear with correct data

**Manual Test 2: Existing User Manual Refresh**

1. Sign in with existing account
2. Go to Dashboard
3. Click "Refresh Profile" button
4. **Expected:** Leaderboard updates immediately with new data
5. **Verify:** Check leaderboard UI, confirm updated stats appear

**Manual Test 3: Longest Streak Preservation**

1. Use Firebase Console to check a user's `leaderboards/{username}` document
2. Note the `longestStreak` value
3. Trigger a manual refresh for that user
4. **Expected:** `longestStreak` value should never decrease, only increase if current streak is higher
5. **Verify:** Check Firestore, confirm longest streak is >= previous value

**Manual Test 4: All-Time Longest Streak Computation**

1. Create a new test account with LeetCode that has activity across multiple years
2. Complete verification
3. **Expected:** `longestStreak` should be the maximum across all years, not just current year
4. **Verify:** Use Firebase MCP to check the user's `longestStreak` matches their all-time record

---

## Success Criteria

- [ ] New users appear on leaderboard immediately after LeetCode verification
- [ ] Manual refresh updates leaderboard cache instantly
- [ ] Longest streak is computed across all active years during initial verification
- [ ] Longest streak never decreases on subsequent refreshes (never-decreasing field)
- [ ] All 8 cache documents update correctly (4 metrics × 2 visibility levels)
- [ ] No full cache rebuilds triggered for single-user updates
- [ ] TypeScript compilation succeeds with no errors
- [ ] Firebase functions deploy successfully
- [ ] Manual testing confirms both fixes work as expected

---

## Rollback Plan

If issues occur after deployment:

1. Revert to previous Firebase functions deployment:
   ```bash
   cd firebase-functions
   git revert HEAD~3..HEAD
   npm run build
   firebase deploy --only functions
   ```

2. Check Firebase Console > Functions > Logs for errors

3. Use Firebase MCP to inspect `leaderboardCache` documents for data corruption

---

## Future Optimizations

**For 1000+ users:**
- Consider batching cache updates (queue multiple user updates, process in batch every 30 seconds)
- Add cache TTL and lazy refresh (cache expires after 1 hour, rebuild on first read if stale)
- Implement pagination in cache documents (top 100 per document, with "load more" in UI)
- Use Firestore transactions for cache updates to prevent race conditions
