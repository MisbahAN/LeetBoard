# Delete Account Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement secure account deletion that removes all user data from Firestore and Firebase Auth.

**Architecture:** Cloud Function handles all deletions server-side. Frontend only triggers the function and handles UI state. No direct Firestore access from frontend ensures security.

**Tech Stack:** Firebase Cloud Functions (Node.js), Firebase Admin SDK, React + TypeScript

---

## Security Principles

**Critical Safety Measures:**
1. Only authenticated users can delete their own account
2. All deletions use specific document IDs (never collection-level deletes)
3. Query-based deletions use WHERE clauses to scope to authenticated user only
4. Cloud Function does ALL deletions (frontend never touches Firestore directly)
5. Validate user ownership before every deletion operation

---

## Task 1: Create Cloud Function - deleteAccount

**Files:**
- Modify: `firebase-functions/functions/src/index.ts`

**Step 1: Add deleteAccount Cloud Function**
- Create new exported function `deleteAccount` using `onCall`
- Add authentication check (require `request.auth.uid`)
- Set timeout to 60 seconds
- Region: us-central1

**Step 2: Implement user data retrieval**
- Fetch user document from `users/{uid}` collection
- Extract `leetcodeUsername` from user data
- Handle case where user document doesn't exist (throw error)
- Add logging for audit trail

**Step 3: Create helper function deleteUserFirestoreData**
- Accept `uid` and optional `leetcodeUsername` parameters
- Use Firestore batches (limit: 500 operations per batch)
- Implement batch management to handle multiple batches if needed

**Step 4: Implement direct document deletions**
Delete these documents using specific document IDs:
- `users/{uid}`
- `leaderboards/{leetcodeUsername}` (if username exists)
- `userProfiles/{leetcodeUsername}` (if username exists)
- `userBadges/{leetcodeUsername}` (if username exists)
- `refreshMeta/{leetcodeUsername}` (if username exists)

**Step 5: Implement query-based deletions**
Query and delete all matching documents:
- `userCalendars` - WHERE username == leetcodeUsername (validate uid matches)
- `emailVerifications` - WHERE uid == authUid
- `leetcodeVerifications` - WHERE uid == authUid
- `leetcodeVerificationAttempts` - WHERE uid == authUid

**Step 6: Delete Firebase Auth account**
- Use `admin.auth().deleteUser(uid)` after Firestore deletions complete
- Add error handling for Auth deletion failures
- Add logging for audit trail

**Step 7: Return success response**
- Return success status and deletion timestamp
- Add comprehensive logging throughout

**Step 8: Deploy Cloud Function**
- Build: `npm run build`
- Deploy: `firebase deploy --only functions:deleteAccount`

**Step 9: Commit backend changes**
- Commit message: "feat: add deleteAccount Cloud Function with security safeguards"

---

## Task 2: Update Frontend Settings Page

**Files:**
- Modify: `frontend/src/pages/Settings.tsx`

**Step 1: Import auth from firebase**
- Add `auth` to existing firebase imports

**Step 2: Replace handleDeleteAccount function**
- Remove the mock implementation (sleep + navigate)
- Call `httpsCallable(functions, "deleteAccount")`
- Show success toast on completion
- Sign out user using `auth.signOut()`
- Navigate to landing page "/"
- Handle errors with error toast
- Maintain loading state throughout

**Step 3: Test the delete account flow**
Manual testing:
- Run frontend dev server
- Sign in with test account
- Navigate to Settings
- Click "Delete account" button
- Confirm in dialog
- Verify success toast, sign out, and redirect

**Step 4: Commit frontend changes**
- Commit message: "feat: implement delete account functionality in Settings page"

---

## Collections Deleted

**Direct deletions (using document IDs):**
- `users/{uid}`
- `leaderboards/{leetcodeUsername}`
- `userProfiles/{leetcodeUsername}`
- `userBadges/{leetcodeUsername}`
- `refreshMeta/{leetcodeUsername}`

**Query-based deletions (using WHERE clauses):**
- `userCalendars` (all documents where username matches)
- `emailVerifications` (all documents where uid matches)
- `leetcodeVerifications` (all documents where uid matches)
- `leetcodeVerificationAttempts` (all documents where uid matches)

**Not deleted:**
- `mail` collection (kept for audit trail)
- `leaderboardCache` (rebuilt automatically by existing triggers)

---

## Testing Checklist

**Backend Security Tests:**
- [ ] Function rejects unauthenticated requests
- [ ] Function only deletes documents belonging to authenticated user
- [ ] No collection-level deletes occur
- [ ] All queries use proper WHERE clauses
- [ ] Users cannot delete other users' accounts

**Backend Functionality Tests:**
- [ ] Function deletes all user documents correctly
- [ ] Function handles users without LeetCode username
- [ ] Function handles users with multiple calendar years
- [ ] Function handles users with pending verifications
- [ ] Function deletes Firebase Auth account
- [ ] Function returns success response
- [ ] Batches are managed correctly (no 500-operation limit errors)

**Frontend Tests:**
- [ ] Delete button shows loading state
- [ ] Confirmation dialog appears before deletion
- [ ] Success toast displays after deletion
- [ ] User is signed out after successful deletion
- [ ] User is redirected to landing page
- [ ] Error toast shows if deletion fails
- [ ] Loading state is cleared on error

---

## Edge Cases to Handle

**User States:**
- User without LeetCode account linked
- User with LeetCode account but no calendar data
- User with multiple calendar years (2023, 2024, 2025, etc.)
- User with pending email verifications
- User with pending LeetCode verifications
- User with many verification attempts (batch limit)

**Error Scenarios:**
- Firestore deletion succeeds but Auth deletion fails
- Network timeout during deletion
- User spams delete button (rapid clicks)
- User document doesn't exist
- Partial deletion due to permission issues

---

## Verification Steps

**After Implementation:**

1. **Check Firestore Console:**
   - Verify user document is deleted from `users` collection
   - Verify leaderboard entry is deleted from `leaderboards` collection
   - Verify all userCalendars documents are deleted
   - Verify all verification documents are deleted
   - Confirm no orphaned documents remain

2. **Check Firebase Auth Console:**
   - Verify user is removed from Authentication users list
   - Confirm email is no longer registered

3. **Check Firebase Logs:**
   - Review Cloud Function execution logs
   - Verify all batches committed successfully
   - Check for any errors or warnings
   - Confirm audit trail is complete

4. **Test End-to-End Flow:**
   - Create new test account
   - Complete onboarding
   - Link LeetCode account
   - Delete account
   - Verify all data is removed
   - Try signing in again (should fail)

5. **Test Edge Cases:**
   - Delete user without LeetCode account
   - Delete user with pending verifications
   - Delete user with multiple calendar years
   - Test error handling with network issues

---

## Rollback Plan

**If Critical Issues Occur:**

1. **Immediately disable the Cloud Function:**
   ```bash
   firebase functions:delete deleteAccount
   ```

2. **Revert frontend changes:**
   ```bash
   git revert HEAD~1  # Revert frontend commit
   git push
   ```

3. **Revert backend changes:**
   ```bash
   git revert HEAD  # Revert backend commit
   git push
   ```

4. **Redeploy previous version:**
   ```bash
   cd firebase-functions/functions
   git checkout HEAD~2
   npm run build
   firebase deploy --only functions
   ```

5. **Communicate with users:**
   - If any accounts were incorrectly deleted, document the issue
   - Use Firestore backup/export to restore data if available
   - Recreate Auth accounts manually if necessary

**Prevention:**
- Test thoroughly with test accounts first
- Monitor Cloud Function logs during initial rollout
- Keep Firestore backups enabled
- Consider feature flag for gradual rollout

---

## Success Criteria

**Implementation is complete when:**
- [ ] Cloud Function deploys successfully
- [ ] All security tests pass
- [ ] All functionality tests pass
- [ ] Edge cases are handled gracefully
- [ ] Error messages are user-friendly
- [ ] Audit logging is comprehensive
- [ ] Code is committed and deployed
- [ ] Manual testing confirms expected behavior
- [ ] No data leaks or security vulnerabilities
- [ ] User experience is smooth and informative
