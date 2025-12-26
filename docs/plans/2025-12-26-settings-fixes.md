# Settings Page Bug Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix Settings page bugs where profile updates don't persist, university email shows placeholder, and LeetCode username shows placeholder.

**Architecture:** Create new Cloud Function for profile updates, update Settings.tsx to use real Firestore data instead of mock data.

**Tech Stack:** TypeScript, Firebase Cloud Functions v2, React, Firebase Firestore

**Issues:**
- #66: Profile information changes in Settings not persisting to Firestore
- #67: Settings page shows placeholder text instead of real university email
- #68: Settings page shows placeholder for LeetCode username instead of real data
- #15: Verify onboarding redirect logic (already implemented)

---

## Task 1: Create Cloud Function for Profile Updates (#66)

**Files:**
- Modify: `firebase-functions/functions/src/index.ts` (add new function after line 1270)

**Step 1: Add TypeScript interface for updateProfileInfo request**

Add after line 1193 (before UpdateUserSettingsRequest):

```typescript
interface UpdateProfileInfoRequest {
  firstName: string;
  lastName: string;
  degreeLevel: string;
  program: string;
  graduationYear: number;
}
```

**Step 2: Implement updateProfileInfo Cloud Function**

Add after line 1270 (after updateUserSettings function):

```typescript
/**
 * Update user profile information (can be changed anytime after onboarding)
 */
export const updateProfileInfo = onCall<UpdateProfileInfoRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const { firstName, lastName, degreeLevel, program, graduationYear } = request.data;

    // Validate required fields
    if (!firstName?.trim() || !lastName?.trim() || !degreeLevel || !program?.trim() || !graduationYear) {
      throw new HttpsError(
        "invalid-argument",
        "All profile fields are required."
      );
    }

    // Validate graduation year
    const currentYear = new Date().getFullYear();
    if (graduationYear < currentYear || graduationYear > currentYear + 10) {
      throw new HttpsError(
        "invalid-argument",
        "Graduation year must be between current year and 10 years from now."
      );
    }

    // Validate degree level
    const validDegreeLevels = ["bachelors", "masters", "phd", "other"];
    if (!validDegreeLevels.includes(degreeLevel)) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid degree level."
      );
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    // Update user document
    await db.collection("users").doc(authUid).update({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      fullName,
      degreeLevel,
      program: program.trim(),
      graduationYear,
      updatedAt: FieldValue.serverTimestamp(),
    });

    logger.info("Profile info updated", {
      uid: authUid,
      fullName,
    });

    return {
      success: true,
    };
  }
);
```

**Step 3: Build Cloud Functions**

Run from firebase-functions/functions:
```bash
cd firebase-functions/functions && npm run build
```

Expected: TypeScript compilation succeeds with no errors

**Step 4: Commit Cloud Function changes**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat(functions): add updateProfileInfo Cloud Function for issue #66"
```

---

## Task 2: Update Settings Page to Save Profile Changes (#66)

**Files:**
- Modify: `frontend/src/pages/Settings.tsx:104-115`

**Step 1: Import FirebaseError**

Add to imports at top of file (after line 29):

```typescript
import { FirebaseError } from "firebase/app";
```

**Step 2: Replace handleSaveProfile function**

Replace lines 104-115 with:

```typescript
  const handleSaveProfile = async () => {
    if (!userProfile) return;

    setIsSavingProfile(true);
    try {
      const updateProfile = httpsCallable(functions, "updateProfileInfo");
      await updateProfile({
        firstName,
        lastName,
        degreeLevel,
        program,
        graduationYear: parseInt(graduationYear, 10),
      });

      toast({
        title: "Profile saved",
        description: "Your profile has been updated.",
      });
    } catch (err: unknown) {
      console.error("Error saving profile:", err);
      const error = err instanceof FirebaseError ? err : undefined;

      toast({
        title: "Error",
        description: error?.message || "Failed to save profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };
```

**Step 3: Fix hasProfileChanges comparison**

Replace lines 97-102 with:

```typescript
  const hasProfileChanges =
    firstName !== (userProfile?.firstName || "") ||
    lastName !== (userProfile?.lastName || "") ||
    degreeLevel !== (userProfile?.degreeLevel || "") ||
    program !== (userProfile?.program || "") ||
    graduationYear !== (userProfile?.graduationYear?.toString() || "");
```

**Step 4: Test locally**

User will test this manually

**Step 5: Commit Settings profile save changes**

```bash
git add frontend/src/pages/Settings.tsx
git commit -m "fix(settings): implement profile save functionality for issue #66"
```

---

## Task 3: Fix University Email Display (#67)

**Files:**
- Modify: `frontend/src/pages/Settings.tsx:303`

**Step 1: Replace mock data with real university email**

Replace line 303:

```typescript
                {userProfile?.universityEmail || "Not verified"}
```

**Step 2: Test locally**

User will test this manually

**Step 3: Commit university email fix**

```bash
git add frontend/src/pages/Settings.tsx
git commit -m "fix(settings): display real university email instead of placeholder (#67)"
```

---

## Task 4: Fix LeetCode Username Display (#68)

**Files:**
- Modify: `frontend/src/pages/Settings.tsx:401, 407, 412`

**Step 1: Replace leetcodeVerified check**

Replace line 401:

```typescript
          {userProfile?.leetcodeVerified ? (
```

**Step 2: Replace leetcodeUsername in link href**

Replace line 407:

```typescript
                    href={`https://leetcode.com/${userProfile?.leetcodeUsername}`}
```

**Step 3: Replace leetcodeUsername display**

Replace line 412:

```typescript
                    @{userProfile?.leetcodeUsername}
```

**Step 4: Test locally**

User will test this manually

**Step 5: Commit LeetCode username fix**

```bash
git add frontend/src/pages/Settings.tsx
git commit -m "fix(settings): display real LeetCode username instead of placeholder (#68)"
```

---

## Task 5: Verify Onboarding Redirect Logic (#15)

**Files:**
- Read: `frontend/src/pages/AuthCallback.tsx:52-62`

**Step 1: Verify code implements correct logic**

Check that AuthCallback.tsx lines 52-62 contain:
- Check for `userData.onboardingComplete`
- If true, redirect to `/dashboard`
- If false, redirect to `/onboarding`

**Step 2: Confirm implementation is correct**

The code already implements the correct logic:
```typescript
if (userData.onboardingComplete) {
  // Onboarding complete: go to dashboard
  navigate("/dashboard");
} else {
  // Onboarding incomplete: go to onboarding
  navigate("/onboarding");
}
```

**Step 3: Mark issue #15 as verified**

Issue is already correctly implemented. No changes needed.

---

## Task 6: Deploy to Production

**Step 1: Build and deploy Cloud Functions**

```bash
cd firebase-functions/functions && npm run build
cd ../.. && cd firebase-functions && firebase deploy --only functions
```

Expected: All functions deploy successfully

**Step 2: Push to misbah branch**

```bash
git push origin misbah
```

Expected: Changes pushed to remote

**Step 3: User tests on deployed Vercel site**

User will verify all fixes work in production

---

## Testing Checklist

After all tasks complete, user should verify:

- [ ] Profile changes (first name, last name, degree, program, graduation year) save to Firestore
- [ ] Settings page displays real verified university email
- [ ] Settings page displays real LeetCode username when linked
- [ ] Settings page shows "Not verified" when university email not verified
- [ ] Settings page shows "No LeetCode account linked" when not linked
- [ ] New users redirect to onboarding after Google sign-in
- [ ] Existing users with incomplete onboarding redirect to onboarding
- [ ] Existing users with complete onboarding redirect to dashboard

---

## Expected PR Summary

**Title:** Fix Settings page data persistence and display issues

**Description:**

Fixed multiple bugs in Settings page where real user data wasn't being displayed or persisted:

**Before:**
- Profile updates (name, degree, program) showed success toast but didn't save to Firestore
- University email showed mock placeholder "john.doe@university.edu"
- LeetCode username showed mock placeholder instead of actual linked account

**After:**
- Created `updateProfileInfo` Cloud Function to handle profile updates
- Profile changes now persist to Firestore and show proper error handling
- University email displays actual verified email from userProfile
- LeetCode username displays actual linked account from userProfile
- Verified onboarding redirect logic works correctly (issue #15)

**Issues Fixed:** #66, #67, #68, #15
