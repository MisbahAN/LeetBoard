# GitHub Issues to Create

Copy and paste these into GitHub Issues manually.

---

## Issue 1: Display Real University Email on Settings Page

**Title:** `Display real university email instead of placeholder on Settings page`

**Labels:** `bug`, `frontend`

**Description:**
```
## Current Behavior
Settings page shows placeholder text "university@example.com" instead of the user's actual university email.

## Expected Behavior
Settings page should display the user's real university email from Firebase Auth.

## Steps to Reproduce
1. Sign in to the app
2. Navigate to Settings page
3. Look at "University Email" field
4. See placeholder instead of real email

## Location
`frontend/src/pages/Settings.tsx`

## Suggested Fix
Replace the hardcoded placeholder with the actual email from the user's auth context or Firestore profile.

## Priority
Medium - UX issue that confuses users about which email is verified
```

---

## Issue 2: Display Real LeetCode Username on Settings Page

**Title:** `Display real LeetCode username instead of placeholder on Settings page`

**Labels:** `bug`, `frontend`

**Description:**
```
## Current Behavior
Settings page shows placeholder text "leetcode_user" instead of the user's actual verified LeetCode username.

## Expected Behavior
Settings page should display the user's real LeetCode username from Firestore.

## Steps to Reproduce
1. Sign in to the app
2. Complete LeetCode verification
3. Navigate to Settings page
4. Look at "LeetCode Username" field
5. See placeholder instead of verified username

## Location
`frontend/src/pages/Settings.tsx`

## Suggested Fix
Fetch the `leetcodeUsername` field from the user's Firestore document and display it.

## Priority
Medium - UX issue that makes users think their verification didn't work

## Related Issues
Similar to university email placeholder issue
```

---

## Issue 3: Implement Leaderboard Feature

**Title:** `Implement leaderboard page with sorting, filtering, and search`

**Labels:** `enhancement`, `feature`, `backend`, `frontend`

**Status:** ✅ **COMPLETED** (This PR)

**Description:**
```
## Feature Request
Add a comprehensive leaderboard page that displays all verified LeetCode users from participating universities.

## Requirements
- [x] Display all verified users
- [x] Sort by: Current Streak, Total Solved, Solved This Month, Longest Streak
- [x] Filter by university
- [x] Search by name or LeetCode username
- [x] Pagination (50 users per page)
- [x] Always show current user (even if outside top 50)
- [x] Respect privacy settings (publicProfile, leetcodeProfilePublic)
- [x] Show university logos
- [x] Click row to open LeetCode profile
- [x] Hourly data refresh via Cloud Function
- [x] Efficient cache-based architecture

## Implementation
See PR #XXX for complete implementation details.

## Testing
Tested with 125 users in Firebase emulator. All functionality verified.

## Documentation
- Design document: `docs/plans/2025-12-27-leaderboard-implementation-design.md`
- Implementation plan: `docs/plans/2025-12-27-leaderboard-implementation.md`
- Summary: `docs/leaderboard-implementation-summary.md`
- Testing guide: `TESTING_GUIDE.md`
```

---

## How to Create Issues

1. Go to: `https://github.com/MisbahAN/LeetBoard/issues`
2. Click "New Issue"
3. Copy the **Title** from above
4. Paste the **Description** into the issue body
5. Add the specified **Labels**
6. Click "Submit new issue"

**Note:** Issue #3 (Leaderboard) is already completed in this PR and can be closed immediately after creating the PR.
