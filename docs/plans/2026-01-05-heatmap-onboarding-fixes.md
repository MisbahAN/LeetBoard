# Heatmap and Onboarding UI Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix heatmap display for users with no 2026 activity, improve onboarding roadmap timing, and make onboarding UI consistent with dashboard styling.

**Architecture:** Frontend-only fixes for SubmissionHeatmap component, Onboarding timing improvements, and CSS/spacing updates to onboarding step components to match dashboard card styling.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, shadcn/ui components

---

## Task 1: Fix Heatmap Empty State Logic

**Files:**
- Modify: `frontend/src/components/dashboard/SubmissionHeatmap.tsx:64-207`

**Problem:** Users with no 2026 activity but who have 2025 activity see "no activity data yet" text instead of an empty heatmap with a year dropdown.

**Step 1: Update the empty state condition**

Change the hasData check from calendar existence to whether there are any available years.

In `frontend/src/components/dashboard/SubmissionHeatmap.tsx` at line 64, replace:

```typescript
// Check if we have any data
const hasData = submissionCalendar && Object.keys(submissionCalendar).length > 0;
```

With:

```typescript
// Check if we have any years available (even if current year is empty)
const hasAnyActivity = yearsToShow.length > 0;
```

**Step 2: Update the empty state return block**

At line 194-207, replace the entire empty state block:

```typescript
// Empty state
if (!hasData) {
  return (
    <div className="bg-card rounded-xl border border-border p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm text-muted-foreground">activity</h3>
        <span className="text-sm text-muted-foreground">{year}</span>
      </div>
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <p>no activity data yet</p>
      </div>
    </div>
  );
}
```

With:

```typescript
// True empty state - only show when there are NO available years at all
if (!hasAnyActivity) {
  return (
    <div className="bg-card rounded-xl border border-border p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm text-muted-foreground">activity</h3>
        <span className="text-sm text-muted-foreground">{year}</span>
      </div>
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <p>no activity data yet</p>
      </div>
    </div>
  );
}
```

**Step 3: Test heatmap with empty 2026 and populated 2025**

Run: `cd frontend && npm run dev`

Test cases:
1. User has no 2026 activity but has 2025 activity
   - Expected: See empty 2026 heatmap (all muted cells) with year dropdown showing both 2026 and 2025
   - Expected: Can switch to 2025 and see populated heatmap
2. User has no activity at all
   - Expected: See "no activity data yet" message with no dropdown

**Step 4: Commit heatmap fix**

```bash
git add frontend/src/components/dashboard/SubmissionHeatmap.tsx
git commit -m "fix: show empty heatmap with year dropdown #102"
```

---

## Task 2: Fix Onboarding Roadmap Timing

**Files:**
- Modify: `frontend/src/pages/Onboarding.tsx:33-61`

**Problem:** There's a 2.2 second delay before the roadmap highlights the next step, making transitions feel sluggish.

**Step 1: Update handleEmailVerified timing**

At line 34-42, replace:

```typescript
const handleEmailVerified = (email: string) => {
  setIsAnimating(true);
  setVerifiedEmail(email);
  setCompletedSteps((prev) => new Set([...prev, 1]));
  setTimeout(() => {
    setCurrentStep(2);
    setIsAnimating(false);
  }, 2200); // 1000ms line + 1200ms camera
};
```

With:

```typescript
const handleEmailVerified = (email: string) => {
  setVerifiedEmail(email);
  setCompletedSteps((prev) => new Set([...prev, 1]));
  setCurrentStep(2); // Immediately update step (highlight + camera sync)
  setIsAnimating(true);
  setTimeout(() => {
    setIsAnimating(false);
  }, 300); // Just prevent double-click
};
```

**Step 2: Update handleProfileComplete timing**

At line 44-51, replace:

```typescript
const handleProfileComplete = () => {
  setIsAnimating(true);
  setCompletedSteps((prev) => new Set([...prev, 2]));
  setTimeout(() => {
    setCurrentStep(3);
    setIsAnimating(false);
  }, 2200); // Match animation timing
};
```

With:

```typescript
const handleProfileComplete = () => {
  setCompletedSteps((prev) => new Set([...prev, 2]));
  setCurrentStep(3); // Immediately update step (highlight + camera sync)
  setIsAnimating(true);
  setTimeout(() => {
    setIsAnimating(false);
  }, 300); // Just prevent double-click
};
```

**Step 3: Update handleLeetCodeComplete timing**

At line 53-61, replace:

```typescript
const handleLeetCodeComplete = () => {
  setIsAnimating(true);
  setCompletedSteps((prev) => new Set([...prev, 3]));
  setTimeout(() => {
    setIsAnimating(false);
    // In real implementation: mark onboarding complete in Firestore
    navigate("/dashboard", { replace: true });
  }, 2200);
};
```

With:

```typescript
const handleLeetCodeComplete = () => {
  setCompletedSteps((prev) => new Set([...prev, 3]));
  setIsAnimating(true);
  setTimeout(() => {
    setIsAnimating(false);
    navigate("/dashboard", { replace: true });
  }, 300);
};
```

**Step 4: Test roadmap transition timing**

Run: `cd frontend && npm run dev`

Navigate to onboarding:
1. Complete step 1 (email verification)
   - Expected: Roadmap highlight and camera pan start simultaneously
   - Expected: Transition feels smooth and instant (not delayed)
2. Complete step 2 (profile info)
   - Expected: Same synchronized behavior
3. Complete step 3 (LeetCode verification)
   - Expected: Quick transition to dashboard after brief animation

**Step 5: Commit timing fixes**

```bash
git add frontend/src/pages/Onboarding.tsx
git commit -m "fix: sync roadmap highlight with camera pan #102"
```

---

## Task 3: Improve VerifyEmailStep UI Consistency

**Files:**
- Modify: `frontend/src/components/onboarding/VerifyEmailStep.tsx:148-301`

**Step 1: Add breathing room to form spacing**

At line 226, change `space-y-6` to `space-y-5` for the main container:

```typescript
return (
  <div className="space-y-5"> {/* Changed from space-y-6 */}
```

At line 237, change `space-y-4` to `space-y-5` for form fields container:

```typescript
<div className="space-y-5"> {/* Changed from space-y-4 */}
```

**Step 2: Ensure consistent label spacing**

At line 238, verify label has proper margin:

```typescript
<Label htmlFor="university">University</Label>
```

At line 254, verify label has proper margin:

```typescript
<Label htmlFor="email">University email</Label>
```

**Step 3: Update verified state card styling**

At line 158, update the verified email card to match dashboard cards:

```typescript
<div className="bg-card rounded-xl border border-border p-4">
```

**Step 4: Test VerifyEmailStep visual consistency**

Run: `cd frontend && npm run dev`

Navigate to onboarding step 1:
- Check spacing between university dropdown and email input (should be 20px / space-y-5)
- Check verified state card matches dashboard card styling
- Verify labels have proper margins

**Step 5: Commit VerifyEmailStep improvements**

```bash
git add frontend/src/components/onboarding/VerifyEmailStep.tsx
git commit -m "style: improve spacing in VerifyEmailStep #102"
```

---

## Task 4: Improve ProfileInfoStep UI Consistency

**Files:**
- Modify: `frontend/src/components/onboarding/ProfileInfoStep.tsx:89-201`

**Step 1: Add breathing room to form spacing**

At line 90, change `space-y-6` to `space-y-5`:

```typescript
return (
  <div className="space-y-5"> {/* Changed from space-y-6 */}
```

At line 98, change `space-y-4` to `space-y-5`:

```typescript
<div className="space-y-5"> {/* Changed from space-y-4 */}
```

**Step 2: Ensure grid spacing remains optimal**

At line 99, keep the two-column grid gap:

```typescript
<div className="grid grid-cols-2 gap-4">
```

This gap is appropriate for side-by-side fields.

**Step 3: Test ProfileInfoStep spacing**

Run: `cd frontend && npm run dev`

Navigate to onboarding step 2:
- Check vertical spacing between form sections (20px / space-y-5)
- Check first name / last name grid has 16px gap
- Verify all fields have breathing room

**Step 4: Commit ProfileInfoStep improvements**

```bash
git add frontend/src/components/onboarding/ProfileInfoStep.tsx
git commit -m "style: improve spacing in ProfileInfoStep #102"
```

---

## Task 5: Improve LinkLeetCodeStep UI Consistency

**Files:**
- Modify: `frontend/src/components/onboarding/LinkLeetCodeStep.tsx:159-312`

**Step 1: Add breathing room to main container**

At line 179, change `space-y-6` to `space-y-5`:

```typescript
return (
  <div className="space-y-5"> {/* Changed from space-y-6 */}
```

**Step 2: Update code display background**

At line 235, change the code display box background to match card styling:

```typescript
<div className="bg-card/50 p-4 rounded-lg space-y-3"> {/* Changed from bg-muted */}
```

**Step 3: Improve instructions list readability**

At line 250, add proper line height to the instructions list:

```typescript
<div className="space-y-2 text-sm leading-relaxed"> {/* Added leading-relaxed */}
```

**Step 4: Test LinkLeetCodeStep visual consistency**

Run: `cd frontend && npm run dev`

Navigate to onboarding step 3:
- Check spacing between numbered steps (20px / space-y-5)
- Check code box background matches card styling
- Verify instructions are readable with proper line height

**Step 5: Commit LinkLeetCodeStep improvements**

```bash
git add frontend/src/components/onboarding/LinkLeetCodeStep.tsx
git commit -m "style: improve spacing and styling in LinkLeetCodeStep #102"
```

---

## Task 6: Test Full Onboarding Flow

**Files:**
- Test: Full onboarding flow from start to dashboard

**Step 1: Start fresh onboarding**

Clear browser localStorage and cookies, then:

Run: `cd frontend && npm run dev`

Sign in with Google and start onboarding.

**Step 2: Test each step for UI consistency**

1. Step 1 - Email Verification:
   - Check spacing between form fields
   - Check verified state card matches dashboard
   - Click "Continue" and verify roadmap highlights immediately

2. Step 2 - Profile Info:
   - Check spacing between all form fields
   - Check two-column grid for names looks good
   - Click "Continue" and verify smooth roadmap transition

3. Step 3 - LeetCode Verification:
   - Check spacing between numbered steps
   - Check code display box styling
   - Check instructions readability
   - Complete and verify smooth transition to dashboard

**Step 3: Test heatmap display on dashboard**

After completing onboarding with a user who has:
- No 2026 activity
- Has 2025 activity

Expected results:
- See empty 2026 heatmap (all muted cells)
- See year dropdown with both 2026 and 2025
- Switch to 2025 and see populated heatmap

**Step 4: Document test results**

Create a quick test report in terminal output noting:
- All onboarding steps have consistent spacing ✓
- Roadmap transitions feel instant and smooth ✓
- Heatmap shows correctly for users with no current year activity ✓
- All UI elements match dashboard styling ✓

---

## Task 7: Build and Lint Check

**Files:**
- Test: Build and lint the frontend

**Step 1: Run build**

```bash
cd frontend
npm run build
```

Expected: Build completes with no errors

**Step 2: Run lint**

```bash
cd frontend
npm run lint
```

Expected: No lint errors

**Step 3: Fix any errors if they appear**

If errors appear:
- Fix them immediately
- Re-run build and lint
- Commit fixes separately with descriptive messages

**Step 4: Commit if any fixes were needed**

```bash
git add .
git commit -m "fix: resolve build and lint errors #102"
```

---

## Task 8: Deploy Firebase Functions (if needed)

**Files:**
- Deploy: `firebase-functions/functions/src/index.ts`

**Note:** Based on the code review, `getDashboardData` already returns `activeYears` from the calendar data (line 1716), so no backend changes are needed. The heatmap fix is frontend-only.

**Step 1: Verify getDashboardData returns activeYears**

Check that when a user has calendar data, the `activeYears` array is being returned.

Expected: Line 1716 in `index.ts` shows:
```typescript
calendar: calendarSnap.exists ? calendarSnap.data() : null,
```

This already includes `activeYears` field from the calendar document.

**Step 2: Skip deployment if no changes**

Since no backend changes were made, skip this task.

---

## Task 9: Final Push and Deployment

**Files:**
- All modified files

**Step 1: Review all commits**

```bash
git log --oneline -10
```

Expected commits:
1. fix: show empty heatmap with year dropdown #102
2. fix: sync roadmap highlight with camera pan #102
3. style: improve spacing in VerifyEmailStep #102
4. style: improve spacing in ProfileInfoStep #102
5. style: improve spacing and styling in LinkLeetCodeStep #102

**Step 2: Push to remote**

```bash
git push origin misbah
```

Expected: All commits pushed successfully

**Step 3: Verify Vercel deployment**

After push, Vercel should auto-deploy. Check deployment at production URL.

Expected: Deployment completes successfully

**Step 4: Test on production**

1. Navigate to production site
2. Test heatmap with user who has no 2026 activity
3. Test onboarding flow timing and UI
4. Verify everything works as expected

---

## Success Criteria

- [ ] Heatmap shows empty grid for current year with no activity instead of "no data" message
- [ ] Heatmap year dropdown shows all years where user has activity
- [ ] User can switch between years using dropdown
- [ ] Roadmap highlighting happens instantly when transitioning between onboarding steps
- [ ] Camera pan and highlight update are synchronized
- [ ] All onboarding steps have consistent spacing (space-y-5)
- [ ] Form fields have breathing room without being too spaced out
- [ ] Onboarding UI matches dashboard card styling
- [ ] Build completes with no errors
- [ ] Lint completes with no errors
- [ ] All commits are 8-10 words and include #102

---

## Troubleshooting

**Issue: Heatmap still shows "no data" message**

- Solution: Check that `yearsToShow` array is being populated correctly from `availableYears` prop
- Verify Dashboard is passing `activeYears` from calendar data to heatmap component

**Issue: Roadmap still feels delayed**

- Solution: Verify `setCurrentStep` is called before `setIsAnimating(true)`, not inside setTimeout
- Check that CSS transition duration in OnboardingMap is 1200ms

**Issue: Spacing looks inconsistent**

- Solution: Use browser DevTools to inspect element spacing
- Ensure Tailwind classes are correct (space-y-5 = 20px, space-y-4 = 16px)
- Clear browser cache and hard reload

**Issue: Build or lint errors**

- Solution: Read error messages carefully
- Fix import statements if needed
- Ensure all TypeScript types are correct
- Run `npm install` if dependencies seem off
