# Leaderboard & Heatmap Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix longest streak calculation, enable public leaderboard access, and align heatmap dates with LeetCode's Pacific Time reset.

**Architecture:** Backend uses all-time streak calculation across multiple years. Firestore rules allow public read access to leaderboardCache collection. Frontend converts Unix timestamps to Pacific Time before displaying in heatmap.

**Tech Stack:** Firebase Functions (Node.js), Firestore Security Rules, React 18, TypeScript, Intl API for timezone conversion

---

## Task 1: Fix All-Time Longest Streak Calculation

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:622-623`
- Modify: `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts:169`

**Step 1: Remove @ts-ignore from computeLongestStreakAllTime**

In `firebase-functions/functions/src/index.ts`, find line 622-623:

```typescript
// @ts-ignore - Function will be used in next task
async function computeLongestStreakAllTime(
```

Change to:

```typescript
async function computeLongestStreakAllTime(
```

**Step 2: Update refreshLeaderboardData to use all-time calculation**

In `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts`, find line 169:

```typescript
const longestStreak = computeLongestStreak(parsedCalendar);
```

Change to:

```typescript
// Compute all-time longest streak across all active years
const activeYears = calendar.activeYears || [new Date().getFullYear()];
const longestStreak = await computeLongestStreakAllTime(username, activeYears);
```

**Step 3: Import computeLongestStreakAllTime function**

At the top of `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts`, add import:

```typescript
import {computeLongestStreakAllTime} from "../index";
```

**Step 4: Export computeLongestStreakAllTime from index.ts**

In `firebase-functions/functions/src/index.ts`, find the function definition (around line 623) and add `export`:

```typescript
export async function computeLongestStreakAllTime(
  username: string,
  activeYears: number[]
): Promise<number> {
```

**Step 5: Build backend to check for TypeScript errors**

Run: `cd firebase-functions/functions && npm run build`
Expected: Compilation succeeds with no errors

**Step 6: Commit longest streak fix**

```bash
git add firebase-functions/functions/src/index.ts firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts
git commit -m "fix: compute all-time longest streak across years #102"
```

---

## Task 2: Enable Public Leaderboard Access

**Files:**
- Modify: `firebase-functions/firestore.rules:38-42`

**Step 1: Update leaderboardCache security rule**

In `firebase-functions/firestore.rules`, find lines 38-42:

```javascript
// leaderboardCache collection - read-only for authenticated users
match /leaderboardCache/{cacheDoc} {
  allow read: if request.auth != null;
  allow write: if false; // Only Cloud Functions
}
```

Change to:

```javascript
// leaderboardCache collection - publicly readable for landing page
match /leaderboardCache/{cacheDoc} {
  allow read: if true;  // Public read access
  allow write: if false; // Only Cloud Functions
}
```

**Step 2: Validate security rules syntax**

Run: `cd firebase-functions && firebase deploy --only firestore:rules --project leetboard-misbahan`
Expected: Rules validated and deployed successfully

**Step 3: Commit Firestore rules update**

```bash
git add firebase-functions/firestore.rules
git commit -m "fix: allow public read access to leaderboard cache #104"
```

---

## Task 3: Update Heatmap Date Conversion to Pacific Time

**Files:**
- Modify: `frontend/src/lib/calendarUtils.ts:10-28`

**Step 1: Replace convertCalendarData function**

In `frontend/src/lib/calendarUtils.ts`, replace the entire `convertCalendarData` function (lines 10-28):

```typescript
/**
 * Converts Firestore calendar data format to heatmap-compatible format
 * Uses Pacific Time to align with LeetCode's daily reset (midnight PT)
 *
 * Firestore format: { "1609459200": 3, "1609545600": 5 } (Unix timestamps as keys)
 * Heatmap format: { "2021-01-01": 3, "2021-01-02": 5 } (ISO date strings as keys)
 *
 * @param firestoreCalendar - Calendar data from Firestore with Unix timestamps as keys
 * @returns Calendar data with ISO date strings (YYYY-MM-DD) as keys in Pacific Time
 */
export function convertCalendarData(
  firestoreCalendar: Record<string, number> | undefined | null
): Record<string, number> {
  if (!firestoreCalendar) return {};

  const converted: Record<string, number> = {};

  for (const [timestamp, count] of Object.entries(firestoreCalendar)) {
    // Convert Unix timestamp (seconds) to milliseconds
    const date = new Date(parseInt(timestamp) * 1000);

    // Convert to Pacific Time and extract date
    const ptDateStr = date.toLocaleString('en-US', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

    // Parse MM/DD/YYYY to YYYY-MM-DD format
    const [month, day, year] = ptDateStr.split(',')[0].split('/');
    const dateString = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;

    // Accumulate if same date appears multiple times
    converted[dateString] = (converted[dateString] || 0) + count;
  }

  return converted;
}
```

**Step 2: Test TypeScript compilation**

Run: `cd frontend && npm run build`
Expected: Build succeeds with no errors

**Step 3: Commit calendar utils update**

```bash
git add frontend/src/lib/calendarUtils.ts
git commit -m "fix: convert heatmap dates to Pacific Time #105"
```

---

## Task 4: Update Heatmap Tooltip to Remove Date Display

**Files:**
- Modify: `frontend/src/components/dashboard/SubmissionHeatmap.tsx:344-356`

**Step 1: Remove date from tooltip content**

In `frontend/src/components/dashboard/SubmissionHeatmap.tsx`, find lines 344-356:

```typescript
<TooltipContent
  side="top"
  className="bg-popover border-border px-3 py-2"
>
  <p className="font-medium text-sm">
    {isFuture ? "No submissions yet" : `${day.count} submission${day.count !== 1 ? "s" : ""}`}
  </p>
  <p className="text-xs text-muted-foreground">
    {formatDateForTooltip(day.date)}
  </p>
</TooltipContent>
```

Change to:

```typescript
<TooltipContent
  side="top"
  className="bg-popover border-border px-3 py-2"
>
  <p className="font-medium text-sm">
    {isFuture ? "No submissions yet" : `${day.count} submission${day.count !== 1 ? "s" : ""}`}
  </p>
</TooltipContent>
```

**Step 2: Commit tooltip update**

```bash
git add frontend/src/components/dashboard/SubmissionHeatmap.tsx
git commit -m "fix: remove date display from heatmap tooltip #105"
```

---

## Task 5: Add Timezone Helper Text to Heatmap

**Files:**
- Modify: `frontend/src/components/dashboard/SubmissionHeatmap.tsx:365-378`

**Step 1: Add helper text below legend**

In `frontend/src/components/dashboard/SubmissionHeatmap.tsx`, find the legend section (lines 365-378):

```typescript
{/* Legend */}
<div className="flex items-center justify-end gap-2 mt-4 text-xs text-muted-foreground">
  <span>Less</span>
  <div className="flex gap-1">
    <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-muted/50" />
    <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/25" />
    <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/40" />
    <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/60" />
    <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/80" />
    <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy" />
  </div>
  <span>More</span>
</div>
```

Add immediately after closing `</div>`:

```typescript
{/* Timezone helper text */}
<div className="flex items-center justify-end mt-2 text-xs text-muted-foreground">
  <span>Dates align with LeetCode (Pacific Time)</span>
</div>
```

**Step 2: Test frontend build**

Run: `cd frontend && npm run build`
Expected: Build succeeds, production build created

**Step 3: Commit timezone helper text**

```bash
git add frontend/src/components/dashboard/SubmissionHeatmap.tsx
git commit -m "feat: add Pacific Time helper text to heatmap #105"
```

---

## Task 6: Deploy Backend Functions

**Files:**
- Deploy: Firebase Functions

**Step 1: Deploy functions to production**

Run: `cd firebase-functions && firebase deploy --only functions --project leetboard-misbahan`
Expected: Functions deployed successfully, all health checks pass

**Step 2: Verify deployment in Firebase Console**

Actions:
1. Open Firebase Console > Functions
2. Check that `refreshLeaderboardData` function deployed successfully
3. Note deployment timestamp

---

## Task 7: Sync Leaderboard Data with Fixed Longest Streak

**Files:**
- Run: `scripts/sync-leaderboard.js`

**Step 1: Run leaderboard sync script**

Run: `GOOGLE_CLOUD_PROJECT=leetboard-misbahan node scripts/sync-leaderboard.js`
Expected: Script completes successfully, all users synced

**Step 2: Verify misbahan's longest streak in Firestore**

Actions using Firestore MCP:
1. Query `leaderboards/misbahan` document
2. Verify `longestStreak: 49` (not 3)
3. Check `lastUpdatedAt` timestamp is recent

**Step 3: Verify leaderboard cache updated**

Actions using Firestore MCP:
1. Query `leaderboardCache/public-longestStreak` document
2. Find misbahan's entry in users array
3. Verify `longestStreak: 49`

---

## Task 8: Test Public Leaderboard Access (Unauthenticated)

**Files:**
- Test: Landing page leaderboard sections

**Step 1: Test in incognito browser**

Actions:
1. Open incognito window
2. Navigate to production landing page
3. Scroll to hero section
4. Expected: See 4 users with names, universities, and stats (not empty)

**Step 2: Test public leaderboard section**

Actions:
1. Scroll to public leaderboard section
2. Expected: See 10 users in default tab (Current Streak)
3. Click "Total Solved" tab
4. Expected: Users re-sort by totalSolved
5. Verify private usernames show "Private Profile"

**Step 3: Check browser console**

Expected: No Firestore permission errors, no console errors

---

## Task 9: Test Heatmap Pacific Time Alignment

**Files:**
- Test: Dashboard heatmap component

**Step 1: Check current heatmap dates**

Actions:
1. Sign in to dashboard
2. View heatmap component
3. Note current submission dates displayed

**Step 2: Compare with LeetCode profile**

Actions:
1. Open LeetCode profile for misbahan
2. View official LeetCode heatmap
3. Compare dates between LeetBoard and LeetCode
4. Expected: All dates match exactly

**Step 3: Verify tooltip and helper text**

Actions:
1. Hover over heatmap cell with submissions
2. Expected: Tooltip shows "X submission(s)" only (no date)
3. Scroll to bottom of heatmap
4. Expected: See "Dates align with LeetCode (Pacific Time)" text

---

## Task 10: Deploy Frontend to Vercel

**Files:**
- Deploy: Frontend application

**Step 1: Push all commits to GitHub**

Run: `git push origin misbah`
Expected: All commits pushed successfully

**Step 2: Verify Vercel auto-deployment**

Actions:
1. Check Vercel dashboard for new deployment
2. Wait for build to complete
3. Expected: Deployment succeeds, preview URL available

**Step 3: Test production deployment**

Actions:
1. Open production URL
2. Test all three fixes:
   - Check leaderboard shows longest streak 49 for misbahan
   - Verify unauthenticated access to landing page leaderboards
   - Check heatmap dates align with LeetCode

---

## Task 11: Final Verification and Documentation

**Files:**
- Update: Design doc with test results

**Step 1: Run through success criteria checklist**

From design doc:
- [ ] Leaderboard shows correct all-time longest streak (49 for misbahan)
- [ ] Unauthenticated users see landing page leaderboard data
- [ ] Hero section displays 4 users with avatars and stats
- [ ] Public leaderboard shows 10 users with all 4 sorting tabs
- [ ] Heatmap dates align with LeetCode (Pacific Time)
- [ ] Heatmap tooltip shows submission count only
- [ ] Timezone helper text displays below heatmap
- [ ] No console errors or Firestore permission errors

**Step 2: Update design doc with test results**

Add test results section to `docs/plans/2026-01-03-leaderboard-heatmap-fixes-design.md`:

```markdown
## Test Results

**Tested on:** [Date]
**Environment:** Production

### Issue #102: Longest Streak ✅
- Before: longestStreak = 3
- After: longestStreak = 49
- Verified in Firestore `leaderboards/misbahan`
- Verified in `leaderboardCache/public-longestStreak`

### Issue #104: Public Access ✅
- Tested incognito mode
- Hero section shows 4 users with data
- Public leaderboard shows 10 users, all tabs working
- No Firestore permission errors

### Issue #105: Heatmap Dates ✅
- Dates match LeetCode exactly
- Tooltip shows count only (no date)
- Helper text displays: "Dates align with LeetCode (Pacific Time)"
```

**Step 3: Create final commit**

```bash
git add docs/plans/2026-01-03-leaderboard-heatmap-fixes-design.md
git commit -m "docs: add test results for leaderboard and heatmap fixes"
git push origin misbah
```

---

## Troubleshooting

**Issue: "Cannot find module '../index'" in refreshLeaderboardData.ts**

- Solution: Verify `computeLongestStreakAllTime` is exported from `index.ts`
- Check import path is correct: `import {computeLongestStreakAllTime} from "../index";`

**Issue: Firestore permission denied for leaderboardCache**

- Solution: Verify rules deployed with `firebase deploy --only firestore:rules`
- Check rule syntax: `allow read: if true;`

**Issue: Heatmap dates still showing UTC**

- Solution: Clear browser cache and hard refresh (Cmd+Shift+R / Ctrl+Shift+F5)
- Verify `convertCalendarData` function updated in deployed version

**Issue: Longest streak not updating after sync**

- Solution: Check function logs in Firebase Console > Functions > Logs
- Verify `activeYears` array contains multiple years (e.g., `[2025, 2026]`)
- Re-run sync script with increased logging

---

## Success Criteria

- [ ] Backend functions deployed successfully
- [ ] Firestore rules deployed successfully
- [ ] Frontend deployed to Vercel
- [ ] Leaderboard shows longestStreak = 49 for misbahan
- [ ] Unauthenticated users can view landing page leaderboards
- [ ] Hero section shows 4 users with real data
- [ ] Public leaderboard shows 10 users with all sorting tabs functional
- [ ] Heatmap dates match LeetCode exactly (Pacific Time)
- [ ] Heatmap tooltip shows submission count only
- [ ] Timezone helper text displays below heatmap
- [ ] No console errors or Firestore permission errors
- [ ] All commits pushed to GitHub
- [ ] Test results documented in design doc

---

## Next Steps

After implementation is complete:

1. Monitor Firebase Functions logs for any errors in `computeLongestStreakAllTime`
2. Consider adding admin tool to manually trigger leaderboard rebuilds
3. Add unit tests for Pacific Time conversion in `calendarUtils.ts`
4. Consider caching `computeLongestStreakAllTime` results to reduce API calls
