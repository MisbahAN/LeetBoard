# Leaderboard Visibility Implementation Notes

## Current State
- publicProfile and leetcodeProfilePublic fields now stored in Firestore
- Settings page allows users to toggle visibility
- Onboarding captures initial preference

## Required Future Work

### Public Leaderboard Page
**File:** `frontend/src/pages/Leaderboard.tsx`

The leaderboard query must filter by `publicProfile: true`:

```typescript
const q = query(
  collection(db, "leaderboards"),
  where("publicProfile", "==", true),  // <-- CRITICAL: Only show public profiles
  orderBy("totalSolved", "desc"),
  limit(50)
);
```

### Dashboard LeetCode Data Display
**File:** `frontend/src/pages/Dashboard.tsx`

When viewing other users' profiles (future feature), check `leetcodeProfilePublic`:

```typescript
// Only show LeetCode stats if user has opted in
if (userData.leetcodeProfilePublic === true) {
  // Render LeetCode stats, heatmap, badges
} else {
  // Show "This user's LeetCode data is private" message
}
```

### Security Enforcement
**Already implemented:**
- Firestore rules prevent direct client writes
- Cloud Functions validate all updates
- Default values are privacy-first (false)

### Testing Checklist
- [ ] Public leaderboard only shows users with publicProfile: true
- [ ] Private profiles cannot see other users' private LeetCode data
- [ ] Settings page updates propagate to leaderboards collection
- [ ] Direct Firestore write attempts are blocked by security rules
