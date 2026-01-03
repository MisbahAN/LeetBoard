# Mandatory LeetCode Verification Design

**Date:** 2026-01-02
**Status:** Design Complete, Ready for Implementation

## Overview

Make LeetCode verification **mandatory** during onboarding instead of optional. Users cannot complete onboarding or access the dashboard without linking and verifying their LeetCode account.

## Current State

### Current Onboarding Flow
1. **Step 1:** Email verification
2. **Step 2:** Profile info (firstName, lastName, degree, program, year, visibility settings)
   - Sets `onboardingComplete: true` in backend
3. **Step 3:** LeetCode linking (OPTIONAL - has "Skip for now" button)
   - Sets `leetcodeVerified: true` when completed
   - Does NOT set `onboardingComplete`

### Current Problems
- Users can skip LeetCode verification during onboarding
- Dashboard shows locked overlay when `leetcodeVerified: false`
- `onboardingComplete` is set too early (after Step 2)
- Settings page allows unlinking LeetCode account
- Inconsistent state: `onboardingComplete: true` but `leetcodeVerified: false`

## Proposed Changes

### New Onboarding Flow
1. **Step 1:** Email verification
2. **Step 2:** Profile info (firstName, lastName, degree, program, year, visibility settings)
   - Does NOT set `onboardingComplete` anymore
3. **Step 3:** LeetCode linking (MANDATORY - no skip option)
   - Sets both `leetcodeVerified: true` AND `onboardingComplete: true`
   - Only after this step can users access dashboard

### Key Design Decisions

**Decision 1: When to set `onboardingComplete`**
- **Choice:** Set `onboardingComplete: true` automatically in the backend when `leetcodeVerified: true` is set
- **Rationale:** Atomic update, ensures consistency, cleaner than frontend logic

**Decision 2: Dashboard locked overlay**
- **Choice:** Remove overlay completely, add redirect check instead
- **Rationale:** If verification is mandatory, users can't reach dashboard without it. Redirect catches edge cases (e.g., database inconsistencies)

**Decision 3: Unlink LeetCode in settings**
- **Choice:** Remove unlink functionality completely
- **Rationale:** LeetCode is now mandatory, unlinking would break the account

## Implementation Plan

### Frontend Changes

#### 1. Onboarding.tsx (`frontend/src/pages/Onboarding.tsx`)
- **Remove:** `handleSkipLeetCode()` function (lines 42-45)
- **Keep:** `handleProfileComplete()` unchanged (navigates to `/verify-leetcode`)
- **Update:** Remove `onSkip` prop from LinkLeetCodeStep component (line 74)

#### 2. LinkLeetCodeStep.tsx (`frontend/src/components/onboarding/LinkLeetCodeStep.tsx`)
- **Remove:** `onSkip` from props interface (line 20)
- **Remove:** "Skip for now" button (lines 110-116)
- **Remove:** Helper text about skipping later (lines 119-121)
- **Update:** Change title from "link LeetCode (optional)" to "link LeetCode" (line 46)

#### 3. VerifyLeetCode.tsx (`frontend/src/pages/VerifyLeetCode.tsx`)
- **Remove:** "Skip for Now" button at bottom (lines 343-350)
- **Keep:** All verification logic unchanged

#### 4. Dashboard.tsx (`frontend/src/pages/Dashboard.tsx`)
- **Remove:** `LockedOverlay` import (line 10)
- **Remove:** `LockedOverlay` component usage (line 419)
- **Add:** Safety redirect at top of component:
  ```typescript
  // Redirect unverified users to verification page
  useEffect(() => {
    if (userProfile && !userProfile.leetcodeVerified) {
      navigate("/verify-leetcode", { replace: true });
    }
  }, [userProfile, navigate]);
  ```

#### 5. Settings.tsx (`frontend/src/pages/Settings.tsx`)
- **Remove:** `isUnlinking` state (line 82)
- **Remove:** `handleUnlinkLeetCode()` function (lines 189-199)
- **Remove:** Entire "Unlink LeetCode" AlertDialog section (lines 480-507)
- **Keep:** Linked account display with external link (lines 465-478)

### Backend Changes

#### 6. Cloud Functions (`firebase-functions/functions/src/index.ts`)

**Change 1: `saveProfileInfo` function (~line 949)**
```typescript
// BEFORE:
const updates: Record<string, unknown> = {
  firstName: firstName.trim(),
  lastName: lastName.trim(),
  fullName,
  degreeLevel,
  program: program.trim(),
  graduationYear,
  onboardingComplete: true,  // ← REMOVE THIS LINE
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
  // onboardingComplete removed - will be set on LeetCode verification
  updatedAt: FieldValue.serverTimestamp(),
};
```

**Change 2: `verifyLeetCodeProfile` function (~line 1420)**
```typescript
// BEFORE:
batch.update(userDocRef, {
  leetcodeVerified: true,
  leetcodeAvatar: summary.avatar ?? null,
  updatedAt: FieldValue.serverTimestamp(),
});

// AFTER:
batch.update(userDocRef, {
  leetcodeVerified: true,
  leetcodeAvatar: summary.avatar ?? null,
  onboardingComplete: true,  // ← ADD THIS LINE
  updatedAt: FieldValue.serverTimestamp(),
});
```

## Edge Cases Handled

### Case 1: User with old data (`onboardingComplete: true`, `leetcodeVerified: false`)
- **Solution:** Dashboard redirect check sends them to `/verify-leetcode`
- **After verification:** Backend sets `onboardingComplete: true` again (idempotent)

### Case 2: User navigates directly to `/dashboard` without completing onboarding
- **Solution:** `ProtectedRoute` checks `onboardingComplete` and redirects to `/onboarding`

### Case 3: User tries to access `/verify-leetcode` after already verified
- **Solution:** Existing check redirects to dashboard (lines 50-60 in VerifyLeetCode.tsx)

### Case 4: User closes browser during Step 3
- **Solution:** On return, `Onboarding.tsx` checks progress and resumes at correct step

## Migration Considerations

### Existing Users
- Users with `onboardingComplete: true` but `leetcodeVerified: false` will be redirected to verification
- After they verify, system sets `onboardingComplete: true` again
- No data migration needed

### New Users
- Clean onboarding flow with no skip options
- `onboardingComplete` only set after LeetCode verification

## Testing Checklist

### Onboarding Flow
- [ ] New user completes Steps 1-2, cannot skip Step 3
- [ ] Step 3 has no "Skip" button
- [ ] Title says "link LeetCode" (not "optional")
- [ ] After verification, user is redirected to dashboard
- [ ] `onboardingComplete: true` and `leetcodeVerified: true` set in database

### Dashboard Access
- [ ] Verified users see full dashboard (no blur)
- [ ] Unverified users redirected to `/verify-leetcode`
- [ ] No locked overlay shown on dashboard

### Settings Page
- [ ] Linked LeetCode account is displayed
- [ ] No "Unlink LeetCode" button visible
- [ ] Visibility toggles work correctly

### Edge Cases
- [ ] Old users with incomplete verification are redirected
- [ ] Direct navigation to `/dashboard` without onboarding blocked
- [ ] Already verified users redirected from `/verify-leetcode`

## Success Metrics

1. All new users complete LeetCode verification
2. No users with `onboardingComplete: true` and `leetcodeVerified: false` state
3. Dashboard has no locked overlay (cleaner UI)
4. Settings page has no unlink option

## Files Modified

**Frontend:**
1. `frontend/src/pages/Onboarding.tsx`
2. `frontend/src/components/onboarding/LinkLeetCodeStep.tsx`
3. `frontend/src/pages/VerifyLeetCode.tsx`
4. `frontend/src/pages/Dashboard.tsx`
5. `frontend/src/pages/Settings.tsx`

**Backend:**
6. `firebase-functions/functions/src/index.ts`

**Total:** 6 files

## Timeline Estimate

- Frontend changes: ~2-3 hours
- Backend changes: ~30 minutes
- Testing: ~1 hour
- Total: ~4 hours
