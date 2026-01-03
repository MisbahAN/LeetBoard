# Mandatory LeetCode Verification Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make LeetCode verification mandatory during onboarding, removing all skip options and ensuring users cannot access the dashboard without a verified LeetCode account.

**Architecture:** Move `onboardingComplete` flag from profile info step to LeetCode verification step in backend. Remove all UI elements that allow skipping verification. Add safety redirect on dashboard for edge cases. Remove unlink functionality from settings.

**Tech Stack:** React, TypeScript, Firebase Cloud Functions, React Router

---

## Task 1: Remove Skip Functionality from Onboarding Flow

**Files:**
- Modify: `frontend/src/pages/Onboarding.tsx:42-45,74`
- Modify: `frontend/src/components/onboarding/LinkLeetCodeStep.tsx:18-21,46,110-121`

**Step 1: Remove skip handler from Onboarding.tsx**

Remove the `handleSkipLeetCode` function:

```typescript
// DELETE LINES 42-45:
const handleSkipLeetCode = () => {
  // In real implementation: mark onboarding complete, LeetCode not linked
  navigate("/dashboard", { replace: true });
};
```

**Step 2: Remove onSkip prop from LinkLeetCodeStep component**

In `Onboarding.tsx`, update line 72-75:

```typescript
// BEFORE:
{currentStep === 3 && (
  <LinkLeetCodeStep
    onComplete={handleLeetCodeComplete}
    onSkip={handleSkipLeetCode}
  />
)}

// AFTER:
{currentStep === 3 && (
  <LinkLeetCodeStep
    onComplete={handleLeetCodeComplete}
  />
)}
```

**Step 3: Update LinkLeetCodeStep interface**

In `frontend/src/components/onboarding/LinkLeetCodeStep.tsx`, update the interface:

```typescript
// BEFORE (lines 18-21):
interface LinkLeetCodeStepProps {
  onComplete: () => void;
  onSkip: () => void;
}

// AFTER:
interface LinkLeetCodeStepProps {
  onComplete: () => void;
}
```

**Step 4: Update component props destructuring**

Update line 23:

```typescript
// BEFORE:
const LinkLeetCodeStep = ({ onComplete, onSkip }: LinkLeetCodeStepProps) => {

// AFTER:
const LinkLeetCodeStep = ({ onComplete }: LinkLeetCodeStepProps) => {
```

**Step 5: Change title to remove "(optional)"**

Update line 46:

```typescript
// BEFORE:
<h1 className="text-2xl font-bold mb-2">link LeetCode (optional)</h1>

// AFTER:
<h1 className="text-2xl font-bold mb-2">link LeetCode</h1>
```

**Step 6: Remove skip button and helper text**

Delete lines 110-121:

```typescript
// DELETE:
<Button
  variant="ghost"
  onClick={onSkip}
  className="w-full"
>
  Skip for now
</Button>

// DELETE:
<p className="text-xs text-muted-foreground text-center">
  You can link LeetCode later from your dashboard.
</p>
```

**Step 7: Test the onboarding flow**

Manual test:
1. Start new user onboarding
2. Complete Step 1 (email verification)
3. Complete Step 2 (profile info)
4. Verify Step 3 shows "link LeetCode" (not "optional")
5. Verify no "Skip for now" button exists
6. Verify no helper text about skipping

**Step 8: Commit**

```bash
git add frontend/src/pages/Onboarding.tsx frontend/src/components/onboarding/LinkLeetCodeStep.tsx
git commit -m "feat(onboarding): remove skip option from LeetCode verification step

- Remove handleSkipLeetCode function from Onboarding component
- Remove onSkip prop from LinkLeetCodeStep interface
- Change title from 'link LeetCode (optional)' to 'link LeetCode'
- Remove 'Skip for now' button and helper text
- LeetCode verification is now mandatory in onboarding flow

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Remove Skip Button from Verify LeetCode Page

**Files:**
- Modify: `frontend/src/pages/VerifyLeetCode.tsx:343-350`

**Step 1: Remove skip button section**

Delete the entire cancel button section (lines 343-350):

```typescript
// DELETE:
{/* Cancel Button */}
<div className="pt-4 border-t">
  <Button
    variant="ghost"
    onClick={() => navigate("/dashboard")}
    className="w-full"
  >
    Skip for Now
  </Button>
</div>
```

**Step 2: Test verification page**

Manual test:
1. Navigate to `/verify-leetcode`
2. Verify no "Skip for Now" button at bottom
3. Verify only way to proceed is to verify LeetCode account

**Step 3: Commit**

```bash
git add frontend/src/pages/VerifyLeetCode.tsx
git commit -m "feat(verification): remove skip button from LeetCode verification page

- Remove 'Skip for Now' button from verification page
- Users must complete verification to proceed
- No workaround to bypass verification

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Update Backend - Remove onboardingComplete from Profile Step

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:949`

**Step 1: Remove onboardingComplete from saveProfileInfo**

In the `saveProfileInfo` function, remove `onboardingComplete: true` from the updates object (line 949):

```typescript
// BEFORE (lines 942-951):
const updates: Record<string, unknown> = {
  firstName: firstName.trim(),
  lastName: lastName.trim(),
  fullName,
  degreeLevel,
  program: program.trim(),
  graduationYear,
  onboardingComplete: true,
  updatedAt: FieldValue.serverTimestamp(),
};

// AFTER:
const updates: Record<string, unknown> = {
  firstName: firstName.trim(),
  lastName: lastName.trim(),
  fullName,
  degreeLevel,
  program: program.trim(),
  graduationYear,
  updatedAt: FieldValue.serverTimestamp(),
};
```

**Step 2: Update comment**

Add a comment explaining why onboardingComplete is not set here:

```typescript
const updates: Record<string, unknown> = {
  firstName: firstName.trim(),
  lastName: lastName.trim(),
  fullName,
  degreeLevel,
  program: program.trim(),
  graduationYear,
  // onboardingComplete will be set when LeetCode verification completes
  updatedAt: FieldValue.serverTimestamp(),
};
```

**Step 3: Deploy functions**

```bash
cd firebase-functions
npm run build
firebase deploy --only functions:saveProfileInfo
```

Expected output: Function deployed successfully

**Step 4: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat(backend): remove onboardingComplete flag from profile save

- onboardingComplete no longer set in saveProfileInfo function
- Will be set when LeetCode verification completes instead
- Ensures users must verify LeetCode to complete onboarding

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Update Backend - Add onboardingComplete to Verification Step

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:1420-1424`

**Step 1: Add onboardingComplete to verifyLeetCodeProfile**

In the `verifyLeetCodeProfile` function, add `onboardingComplete: true` to the batch update:

```typescript
// BEFORE (lines 1420-1424):
batch.update(userDocRef, {
  leetcodeVerified: true,
  leetcodeAvatar: summary.avatar ?? null,
  updatedAt: FieldValue.serverTimestamp(),
});

// AFTER:
batch.update(userDocRef, {
  leetcodeVerified: true,
  leetcodeAvatar: summary.avatar ?? null,
  onboardingComplete: true,
  updatedAt: FieldValue.serverTimestamp(),
});
```

**Step 2: Deploy functions**

```bash
cd firebase-functions
npm run build
firebase deploy --only functions:verifyLeetCodeProfile
```

Expected output: Function deployed successfully

**Step 3: Test end-to-end flow**

Manual test:
1. Create new test user account
2. Complete email verification (Step 1)
3. Complete profile info (Step 2)
4. Check Firestore: user document should NOT have `onboardingComplete: true`
5. Complete LeetCode verification (Step 3)
6. Check Firestore: user document should now have both `leetcodeVerified: true` AND `onboardingComplete: true`

**Step 4: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat(backend): set onboardingComplete on LeetCode verification

- Add onboardingComplete flag to verifyLeetCodeProfile function
- Both leetcodeVerified and onboardingComplete set atomically
- Onboarding only completes after LeetCode verification

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Remove Dashboard Locked Overlay and Add Redirect

**Files:**
- Modify: `frontend/src/pages/Dashboard.tsx:10,127-143,419`

**Step 1: Remove LockedOverlay import**

Delete line 10:

```typescript
// DELETE:
import { LockedOverlay } from "@/components/dashboard/LockedOverlay";
```

**Step 2: Add redirect effect for unverified users**

Add this effect after the existing useEffect hooks (around line 230):

```typescript
// Add redirect for unverified users (safety check for edge cases)
useEffect(() => {
  if (!loading && userProfile && !userProfile.leetcodeVerified) {
    navigate("/verify-leetcode", { replace: true });
  }
}, [loading, userProfile, navigate]);
```

**Step 3: Remove LockedOverlay component from JSX**

Delete lines 418-419:

```typescript
// DELETE:
{/* Single Overlay - covers everything when not verified */}
{!isVerified && <LockedOverlay isVisible={true} rounded={false} />}
```

**Step 4: Remove relative positioning from container**

On line 417, the parent div has `className="space-y-6 relative"` - remove the `relative`:

```typescript
// BEFORE:
<div className="space-y-6 relative">

// AFTER:
<div className="space-y-6">
```

**Step 5: Test dashboard access**

Manual test:
1. Login as verified user → should see full dashboard (no blur)
2. Manually set `leetcodeVerified: false` in Firestore for test user
3. Refresh dashboard → should redirect to `/verify-leetcode`
4. Verify no blur overlay appears

**Step 6: Commit**

```bash
git add frontend/src/pages/Dashboard.tsx
git commit -m "feat(dashboard): remove locked overlay and add redirect for unverified users

- Remove LockedOverlay import and component
- Add useEffect to redirect unverified users to verification page
- Clean UI with no blur/overlay for verified users
- Edge case handling via redirect instead of overlay

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Remove Unlink LeetCode from Settings

**Files:**
- Modify: `frontend/src/pages/Settings.tsx:82,189-199,480-507`

**Step 1: Remove isUnlinking state**

Delete line 82:

```typescript
// DELETE:
const [isUnlinking, setIsUnlinking] = useState(false);
```

**Step 2: Remove handleUnlinkLeetCode function**

Delete lines 189-199:

```typescript
// DELETE:
const handleUnlinkLeetCode = async () => {
  setIsUnlinking(true);
  // Simulate API call
  await new Promise((resolve) => setTimeout(resolve, 1000));
  setIsUnlinking(false);

  toast({
    title: "LeetCode unlinked",
    description: "Your dashboard stats are now hidden.",
  });
};
```

**Step 3: Remove unlink button AlertDialog**

Delete lines 480-507:

```typescript
// DELETE:
<AlertDialog>
  <AlertDialogTrigger asChild>
    <Button variant="outline" disabled={isUnlinking}>
      {isUnlinking ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          Unlinking...
        </>
      ) : (
        "Unlink LeetCode"
      )}
    </Button>
  </AlertDialogTrigger>
  <AlertDialogContent className="bg-background-secondary border-border">
    <AlertDialogHeader>
      <AlertDialogTitle>Unlink LeetCode?</AlertDialogTitle>
      <AlertDialogDescription>
        Unlinking hides your dashboard stats until you verify again.
      </AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction onClick={handleUnlinkLeetCode}>
        Unlink
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

**Step 4: Test settings page**

Manual test:
1. Navigate to `/settings`
2. Scroll to LeetCode section
3. Verify linked account is shown with external link
4. Verify NO "Unlink LeetCode" button exists

**Step 5: Commit**

```bash
git add frontend/src/pages/Settings.tsx
git commit -m "feat(settings): remove unlink LeetCode functionality

- Remove isUnlinking state
- Remove handleUnlinkLeetCode function
- Remove 'Unlink LeetCode' button and AlertDialog
- LeetCode account cannot be unlinked (mandatory feature)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Final Testing and Validation

**Files:**
- None (testing only)

**Step 1: Test new user onboarding flow**

Complete flow:
1. Create new test account via Google OAuth
2. Verify redirected to `/onboarding`
3. Complete Step 1: Email verification
4. Complete Step 2: Profile info
5. Check Firestore: `onboardingComplete` should be `false`
6. Verify redirected to `/verify-leetcode` (not dashboard)
7. Verify Step 3 shows "link LeetCode" (no "optional")
8. Verify no "Skip for now" button
9. Complete LeetCode verification
10. Check Firestore: `onboardingComplete` and `leetcodeVerified` should both be `true`
11. Verify redirected to `/dashboard`
12. Verify dashboard shows full stats (no blur)

**Step 2: Test edge cases**

Edge case 1 - Old user with incomplete verification:
1. Create user with `onboardingComplete: true`, `leetcodeVerified: false`
2. Navigate to `/dashboard`
3. Verify redirected to `/verify-leetcode`
4. Complete verification
5. Verify access to dashboard granted

Edge case 2 - Already verified user:
1. Login as verified user
2. Try to navigate to `/verify-leetcode`
3. Verify redirected to `/dashboard` with toast message

Edge case 3 - Direct navigation:
1. Logout
2. Try to navigate directly to `/dashboard`
3. Verify redirected to home page (ProtectedRoute)

**Step 3: Test settings page**

Settings validation:
1. Navigate to `/settings`
2. Verify profile section works (edit and save)
3. Verify visibility toggles work
4. Verify LeetCode section shows linked account
5. Verify NO unlink button
6. Verify cannot unlink LeetCode account

**Step 4: Check console for errors**

Browser console:
- No errors in console
- No warnings about missing props
- No navigation errors

**Step 5: Final validation checklist**

Confirm all requirements:
- [ ] Onboarding Step 3 is mandatory (no skip)
- [ ] Title says "link LeetCode" (not "optional")
- [ ] `onboardingComplete` set only after verification
- [ ] Dashboard has no blur overlay
- [ ] Unverified users redirected to verification
- [ ] Settings has no unlink button
- [ ] New users complete full flow successfully
- [ ] Old users with incomplete verification handled

**Step 6: Document testing results**

Create file `docs/testing/2026-01-02-mandatory-leetcode-verification-test-results.md`:

```markdown
# Mandatory LeetCode Verification - Test Results

**Date:** 2026-01-02
**Tester:** [Your name]

## New User Flow
- ✅ Step 1 (Email) completed
- ✅ Step 2 (Profile) completed, onboardingComplete still false
- ✅ Step 3 shows "link LeetCode" (not optional)
- ✅ No skip button visible
- ✅ After verification, onboardingComplete and leetcodeVerified both true
- ✅ Redirected to dashboard successfully

## Edge Cases
- ✅ Old users with incomplete verification redirected
- ✅ Already verified users redirected from verification page
- ✅ Direct navigation blocked by ProtectedRoute

## Settings Page
- ✅ LeetCode account displayed
- ✅ No unlink button
- ✅ Visibility toggles work

## Dashboard
- ✅ No blur overlay for verified users
- ✅ Redirect works for unverified users

All tests passed ✅
```

**Step 7: Commit test results**

```bash
git add docs/testing/2026-01-02-mandatory-leetcode-verification-test-results.md
git commit -m "test: validate mandatory LeetCode verification implementation

- New user flow tested and working
- Edge cases handled correctly
- Settings page updated as expected
- Dashboard redirect working
- All requirements met

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 8: Build and Deploy

**Files:**
- None (deployment only)

**Step 1: Run frontend build**

```bash
cd frontend
npm run build
```

Expected: Build completes successfully with no errors

**Step 2: Deploy Cloud Functions**

```bash
cd firebase-functions
npm run build
firebase deploy --only functions
```

Expected: All functions deployed successfully

**Step 3: Deploy frontend to Vercel**

```bash
git push origin raahim
```

Vercel auto-deploys from GitHub push.

Expected: Deployment successful

**Step 4: Verify production**

Production checks:
1. Visit production URL
2. Test new user signup flow
3. Verify onboarding works end-to-end
4. Verify dashboard accessible after verification
5. Check settings page

**Step 5: Monitor for errors**

Check:
- Vercel deployment logs
- Firebase Functions logs
- Browser console in production
- User feedback (if any)

**Step 6: Final commit and merge**

```bash
git add .
git commit -m "chore: build and deploy mandatory LeetCode verification

- Frontend build successful
- Cloud Functions deployed
- Production verification complete
- Feature fully deployed and tested

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"

git push origin raahim
```

---

## Summary

**Total Tasks:** 8
**Estimated Time:** 4 hours
**Commits:** 9

**Key Changes:**
1. ✅ Removed skip options from onboarding
2. ✅ Moved `onboardingComplete` to verification step
3. ✅ Removed dashboard locked overlay
4. ✅ Removed unlink LeetCode functionality
5. ✅ Added safety redirects for edge cases

**Files Modified:**
- Frontend: 5 files
- Backend: 1 file
- Total: 6 files

**Deployment:**
- Cloud Functions: 2 functions updated
- Frontend: Vercel auto-deploy
