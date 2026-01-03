# Leaderboard & Heatmap Fixes Design

**Date:** 2026-01-03
**Issues:** #102, #104, #105
**Status:** Design Complete

## Overview

Fix three critical bugs affecting leaderboard accuracy, public visibility, and heatmap date alignment.

## Problems

### Issue #102: Longest Streak Incorrect
- Current: Shows 3 for misbahan, should be 49
- Root cause: `refreshLeaderboardData` only computes streak for current year (2026)
- Historical data in 2025 calendar shows `longestStreak: 49` but is ignored
- Function `computeLongestStreakAllTime()` exists but is unused (marked `@ts-ignore`)

### Issue #104: Public Leaderboard Hidden
- Landing page shows empty data for unauthenticated users
- Shows "updated 2 mins ago" placeholder with no user data
- Root cause: Firestore rule `leaderboardCache` requires auth (`request.auth != null`)
- Public users cannot read cache, breaking landing page leaderboard sections

### Issue #105: Heatmap Date Misalignment
- LeetCode resets daily at midnight Pacific Time (5:00 PM MST / 6:00 PM MDT)
- Current code converts timestamps using UTC timezone
- Results in submissions appearing on wrong dates
- Example: 2 submissions on Jan 2 local time shows as 1 on Jan 2, 2 on Jan 1
- Tooltip currently shows full formatted date - should show count only

## Solutions

### Fix #102: All-Time Longest Streak Calculation

**Approach:**
Replace single-year streak calculation with all-time calculation that spans all `activeYears`.

**Changes:**
1. Remove `@ts-ignore` from `computeLongestStreakAllTime()` in `index.ts`
2. Update `refreshLeaderboardData.ts:169` to call `computeLongestStreakAllTime(username, activeYears)`
3. Pass `activeYears` from user profile to streak calculation
4. Function already fetches all year calendars and finds maximum streak

**Why this works:**
- User's `activeYears` array contains all years with activity: `[2025, 2026]`
- Function fetches each year's calendar via API
- Computes streak per year, returns maximum
- Preserves historical longest streaks even after year changes

**Impact:**
- Leaderboard will show correct all-time longest streak (49 for misbahan)
- Applies to all users with multi-year activity
- Leaderboard cache will update on next sync

---

### Fix #104: Public Leaderboard Access

**Approach:**
Allow unauthenticated read access to `leaderboardCache` collection.

**Security Analysis:**
- **Safe:** Cache already filters data by `leetcodeProfilePublic` flag
- **Safe:** Private usernames stored as `null` in cache
- **Safe:** Cache is read-only for users, write-only for Cloud Functions
- **Purpose:** This is intentionally public data for landing page marketing

**Changes:**
Update `firebase-functions/firestore.rules:38-42`:

```javascript
// leaderboardCache collection - publicly readable for landing page
match /leaderboardCache/{cacheDoc} {
  allow read: if true;  // Public read access
  allow write: if false; // Only Cloud Functions
}
```

**Testing:**
- Verify unauthenticated users can see landing page leaderboards
- Verify hero section shows top 4 users
- Verify public leaderboard section shows top 10 with sorting tabs
- Confirm private usernames still show as "Private Profile"

---

### Fix #105: Heatmap Pacific Time Alignment

**Approach:**
Convert all Unix timestamps to Pacific Time before extracting dates, matching LeetCode's daily reset at midnight PT.

**LeetCode Reset Time:**
- Midnight Pacific Time (00:00 PT)
- 5:00 PM MST (Mountain Standard Time - winter)
- 6:00 PM MDT (Mountain Daylight Time - summer)
- 7 hours behind UTC (winter) / 6 hours behind UTC (summer)

**Changes:**

**1. Update `frontend/src/lib/calendarUtils.ts`:**

Add Pacific Time conversion function:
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

**2. Update `frontend/src/components/dashboard/SubmissionHeatmap.tsx`:**

Modify tooltip (lines 344-356):
```typescript
<TooltipContent
  side="top"
  className="bg-popover border-border px-3 py-2"
>
  <p className="font-medium text-sm">
    {isFuture ? "No submissions yet" : `${day.count} submission${day.count !== 1 ? "s" : ""}`}
  </p>
  {/* Date display removed per Option A */}
</TooltipContent>
```

Add helper text below legend (after line 377):
```typescript
{/* Legend */}
<div className="flex items-center justify-end gap-2 mt-4 text-xs text-muted-foreground">
  <span>Less</span>
  <div className="flex gap-1">
    {/* ... existing legend boxes ... */}
  </div>
  <span>More</span>
</div>

{/* Timezone helper text */}
<div className="flex items-center justify-end mt-2 text-xs text-muted-foreground">
  <span>Dates align with LeetCode (Pacific Time)</span>
</div>
```

**Why Pacific Time:**
- LeetCode uses PT for daily reset regardless of user location
- Ensures consistency with LeetCode's official activity calendar
- Prevents date mismatches when solving problems near midnight local time
- Users in all timezones will see dates matching their LeetCode profile

**Impact:**
- Heatmap dates will match LeetCode exactly
- Submissions near reset time (5PM MST / 6PM MDT) appear on correct date
- Simpler tooltip (submission count only)
- Clear timezone explanation for users

## Testing Plan

### Test #102: Longest Streak
1. Check misbahan's data before fix: `longestStreak: 3`
2. Deploy backend function updates
3. Run sync: `GOOGLE_CLOUD_PROJECT=leetboard-misbahan node scripts/sync-leaderboard.js`
4. Verify Firestore `leaderboards/misbahan`: `longestStreak: 49`
5. Check leaderboard cache documents show 49
6. Verify frontend leaderboard displays 49

### Test #104: Public Access
1. Deploy Firestore rules
2. Open landing page in incognito (unauthenticated)
3. Verify hero section shows 4 users with data
4. Verify public leaderboard shows 10 users with all tabs working
5. Verify private usernames show "Private Profile"
6. Verify "updated X mins ago" shows real timestamp, not placeholder

### Test #105: Heatmap Dates
1. Check current UTC conversion behavior
2. Deploy frontend changes
3. Refresh dashboard
4. Submit problem at 5:30 PM MST (after reset)
5. Verify submission appears on correct LeetCode date
6. Verify tooltip shows count only, no date
7. Verify helper text displays below heatmap

## Deployment Order

1. **Backend Functions** (#102 longest streak fix)
   - Deploy via `firebase deploy --only functions`
   - Run sync script to update leaderboard data

2. **Firestore Rules** (#104 public access)
   - Deploy via `firebase deploy --only firestore:rules`
   - Test immediately with incognito browser

3. **Frontend** (#105 heatmap dates + verify #104)
   - Build and deploy to Vercel
   - Test heatmap timezone alignment
   - Verify public leaderboard visibility

## Files Changed

**Backend:**
- `firebase-functions/functions/src/index.ts` - Remove `@ts-ignore` on `computeLongestStreakAllTime`
- `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts` - Use all-time streak calculation
- `firebase-functions/firestore.rules` - Allow public read on `leaderboardCache`

**Frontend:**
- `frontend/src/lib/calendarUtils.ts` - Add Pacific Time conversion
- `frontend/src/components/dashboard/SubmissionHeatmap.tsx` - Update tooltip and add timezone helper

## Success Criteria

- [ ] Leaderboard shows correct all-time longest streak (49 for misbahan)
- [ ] Unauthenticated users see landing page leaderboard data
- [ ] Hero section displays 4 users with avatars and stats
- [ ] Public leaderboard shows 10 users with all 4 sorting tabs
- [ ] Heatmap dates align with LeetCode (Pacific Time)
- [ ] Heatmap tooltip shows submission count only
- [ ] Timezone helper text displays below heatmap
- [ ] No console errors or Firestore permission errors
