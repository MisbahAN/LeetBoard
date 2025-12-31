# Fix Current Streak Logic Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix current streak calculation to show actual ongoing streak (not longest streak or incorrect fallback value)

**Architecture:** Replace buggy `computeCurrentStreak` in index.ts with correct implementation from refreshLeaderboardData.ts, and remove API trust that returns longest streak instead of current streak

**Tech Stack:** TypeScript, Firebase Cloud Functions

---

## Root Cause Summary

**Two bugs identified:**

1. **Primary bug (lines 232-234, 1109-1111, 1319-1321):** Code trusts `calendar.streak` from LeetCode API, which returns longest streak, not current streak
2. **Secondary bug (lines 484-492):** Fallback `computeCurrentStreak` only checks from today, returning 0 if user didn't submit today (should allow yesterday as grace period)

**Correct behavior:**
- Current streak = consecutive days ending at most recent active day, while streak is alive
- Alive if active today OR yesterday (1-day grace period)
- Broken if inactive both today AND yesterday (return 0)

---

## Task 1: Fix computeCurrentStreak in index.ts

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:484-492`

**Step 1: Replace buggy computeCurrentStreak with correct implementation**

Replace lines 484-492 with:

```typescript
function computeCurrentStreak(calendar: SubmissionCalendarMap): number {
  const activeDays = buildActiveDaySet(calendar);
  const todayDay = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  const yesterdayDay = todayDay - 1;

  // If no activity today or yesterday, streak is 0
  if (!activeDays.has(todayDay) && !activeDays.has(yesterdayDay)) {
    return 0;
  }

  // Start from today if active, otherwise from yesterday
  const startDay = activeDays.has(todayDay) ? todayDay : yesterdayDay;

  let streak = 0;
  for (let day = startDay; activeDays.has(day); day -= 1) {
    streak += 1;
  }
  return streak;
}
```

**Step 2: Build to verify syntax**

Run: `cd firebase-functions/functions && npm run build`
Expected: No TypeScript errors

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "fix(streak): correct computeCurrentStreak to allow yesterday grace period"
```

---

## Task 2: Remove API trust in ingestLeetCodeProfile

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:230-234`

**Step 1: Remove conditional that trusts calendar.streak**

Replace lines 232-234:

```typescript
const computedCurrentStreak = typeof calendar.streak === "number"
  ? calendar.streak
  : computeCurrentStreak(parsedCalendar);
```

With:

```typescript
// Always compute from calendar data - API's streak field returns longest streak, not current
const computedCurrentStreak = computeCurrentStreak(parsedCalendar);
```

**Step 2: Build to verify**

Run: `cd firebase-functions/functions && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "fix(streak): compute current streak from calendar instead of trusting API"
```

---

## Task 3: Remove API trust in verifyLeetCodeProfile

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:1107-1111`

**Step 1: Remove conditional that trusts calendar.streak**

Replace lines 1109-1111:

```typescript
const computedCurrentStreak = typeof calendar.streak === "number"
  ? calendar.streak
  : computeCurrentStreak(parsedCalendar);
```

With:

```typescript
// Always compute from calendar data - API's streak field returns longest streak, not current
const computedCurrentStreak = computeCurrentStreak(parsedCalendar);
```

**Step 2: Build to verify**

Run: `cd firebase-functions/functions && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "fix(streak): compute current streak in verifyLeetCodeProfile from calendar"
```

---

## Task 4: Remove API trust in syncUserProfile

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:1317-1321`

**Step 1: Remove conditional that trusts calendar.streak**

Replace lines 1319-1321:

```typescript
const computedCurrentStreak = typeof calendar.streak === "number"
  ? calendar.streak
  : computeCurrentStreak(parsedCalendar);
```

With:

```typescript
// Always compute from calendar data - API's streak field returns longest streak, not current
const computedCurrentStreak = computeCurrentStreak(parsedCalendar);
```

**Step 2: Build to verify**

Run: `cd firebase-functions/functions && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "fix(streak): compute current streak in syncUserProfile from calendar"
```

---

## Task 5: Deploy and verify

**Step 1: Deploy Cloud Functions**

Run: `cd firebase-functions && firebase deploy --only functions:ingestLeetCodeProfile,functions:verifyLeetCodeProfile`

Expected: Successful deployment

**Step 2: Manual testing**

1. Open Dashboard in browser
2. Click refresh button
3. Verify current streak shows correct value (not longest streak)
4. Test edge cases:
   - Active today: shows streak including today
   - Inactive today, active yesterday: shows streak ending yesterday
   - Inactive today and yesterday: shows 0

**Step 3: Final commit if any adjustments needed**

```bash
git add .
git commit -m "fix(streak): verify current streak calculation works correctly"
```

---

## Verification Checklist

- [ ] `computeCurrentStreak` allows yesterday as grace period
- [ ] `ingestLeetCodeProfile` always computes from calendar (never trusts API)
- [ ] `verifyLeetCodeProfile` always computes from calendar (never trusts API)
- [ ] `syncUserProfile` always computes from calendar (never trusts API)
- [ ] All TypeScript compiles without errors
- [ ] Cloud Functions deployed successfully
- [ ] Manual testing confirms correct streak values
- [ ] Edge cases tested (active today, active yesterday, inactive both)

---

## Notes

- `refreshLeaderboardData.ts` already has correct implementation (line 260-278) - we're making index.ts consistent with it
- The comment "don't trust API streak value" in refreshLeaderboardData.ts:166 confirms this is a known issue
- No frontend changes needed - frontend just displays what backend provides
