# Avatar and Visibility Settings Fixes

**Date:** 2025-12-28
**Status:** Ready for Implementation

## Problems Identified

### 1. LeetCode Avatar Not Showing on Non-Dashboard Pages

**Root Cause:**
- `verifyLeetCodeProfile` saves avatar to `leaderboards/{username}` and `userProfiles/{username}` but NOT to `users/{uid}.leetcodeAvatar`
- Dashboard works because it fetches from API and has fallback to Firestore
- Other pages only use `userProfile.leetcodeAvatar` from Firestore, which is null

**Evidence:**
- `firebase-functions/functions/src/index.ts:1178-1181` - only saves `leetcodeVerified: true`
- `frontend/src/pages/Dashboard.tsx:229` - has `profileData?.avatar || userProfile?.leetcodeAvatar`
- `frontend/src/pages/Leaderboard.tsx:350` - only has `userProfile.leetcodeAvatar`

### 2. Profile Visibility Settings Not Saved During Onboarding

**Root Cause:**
- Frontend sends `publicProfile` and `leetcodeProfilePublic` to `saveProfileInfo`
- Cloud function receives them but doesn't save them to Firestore

**Evidence:**
- `frontend/src/components/onboarding/ProfileInfoStep.tsx:63-71` - sends both fields
- `firebase-functions/functions/src/index.ts:788-797` - doesn't include them in update

## Solutions

### Fix 1: Save LeetCode Avatar to Users Collection

**Location:** `firebase-functions/functions/src/index.ts:1178-1181`

**Change:**
```typescript
// BEFORE
batch.update(userDocRef, {
  leetcodeVerified: true,
  updatedAt: FieldValue.serverTimestamp(),
});

// AFTER
batch.update(userDocRef, {
  leetcodeVerified: true,
  leetcodeAvatar: summary.avatar ?? null,
  updatedAt: FieldValue.serverTimestamp(),
});
```

**Rationale:**
- Follows same pattern as saving username to users collection
- Makes avatar available via AuthContext for all pages
- No changes needed to frontend

### Fix 2: Save Visibility Settings During Onboarding

**Location:** `firebase-functions/functions/src/index.ts`

**Changes Required:**

1. Update `SaveProfileInfoRequest` interface (line ~732):
```typescript
interface SaveProfileInfoRequest {
  firstName: string;
  lastName: string;
  degreeLevel: string;
  program: string;
  graduationYear: number;
  publicProfile?: boolean;
  leetcodeProfilePublic?: boolean;
}
```

2. Update `saveProfileInfo` function (line ~788-797):
```typescript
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

// Add visibility settings if provided
if (publicProfile !== undefined) {
  updates.publicProfile = publicProfile;
}
if (leetcodeProfilePublic !== undefined) {
  updates.leetcodeProfilePublic = leetcodeProfilePublic;
}

await db.collection("users").doc(authUid).update(updates);
```

**Rationale:**
- Follows exact pattern from `updateUserSettings` function
- Conditional updates allow backwards compatibility
- No leaderboard update needed yet (user hasn't verified LeetCode)

## Testing Plan

### Manual Testing Steps

1. **Fresh Onboarding Flow:**
   - Wipe Firestore
   - Sign in, verify university email
   - Complete profile with publicProfile=true, leetcodeProfilePublic=false
   - Verify settings page shows correct values
   - Verify LeetCode profile
   - Check all pages show LeetCode avatar (Dashboard, Leaderboard, Rooms, How It Works)
   - Check leaderboard shows avatar correctly

2. **Edge Cases:**
   - User without LeetCode verification (should show Google avatar fallback)
   - User without any avatar (should show initials)
   - Toggle visibility settings after onboarding

### Expected Outcomes

- ✅ All pages show LeetCode avatar after verification
- ✅ Fallback to Google avatar if no LeetCode avatar
- ✅ Fallback to initials if no avatar at all
- ✅ Settings page reflects onboarding choices
- ✅ Leaderboard displays avatar correctly

## Deployment Steps

1. Update cloud functions
2. Deploy functions: `npm run deploy --only functions`
3. Clear leaderboard cache (optional - will rebuild on next access)
4. Test with fresh user account

## Files Modified

- `firebase-functions/functions/src/index.ts` - Two functions updated
