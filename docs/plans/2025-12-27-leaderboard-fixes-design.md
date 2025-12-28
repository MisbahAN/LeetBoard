# Leaderboard Fixes & Enhancements Design

**Date:** 2025-12-27
**Status:** Approved

## Overview

Fix critical issues with leaderboard display, data integrity, and add graduation year display across all views.

## Issues to Fix

### 1. UI Column Alignment & Layout
- "Solved This Month" text wrapping to next line
- Column headers misaligned with values
- Degree and program data not displaying

### 2. Data Integrity Issues
- DisplayName showing LeetCode username instead of real name
- Avatar not propagating from users → leaderboards → leaderboardCache
- LeetCode username visible even when `leetcodeProfilePublic` is false

### 3. Missing Graduation Year Display
- All universities view should show graduation year
- Individual university views should show graduation year, degree, and program

### 4. Need Sync Command
- Terminal command to manually trigger leaderboard cache rebuild

## Design

### Table Structure

**All Universities View:**
```
Rank | User | University | Graduation Year | Total Solved | Solved This Month | Current Streak | Longest Streak
```

**Individual University View (filtered):**
```
Rank | User | Degree & Program | Graduation Year | Total Solved | Solved This Month | Current Streak | Longest Streak
```

### Column Specifications

- **Rank:** 48px fixed width
- **User:** Flexible (1fr) - shows avatar/initials + name + leetcode username or "Private profile"
- **University/Degree & Program:** minmax(140px, 1fr) - shows university logo + name OR degree level + program
- **Graduation Year:** 100px - shows year
- **Total Solved:** 100px - right-aligned
- **Solved This Month:** 120px - right-aligned with `whitespace-nowrap`
- **Current Streak:** 100px - right-aligned with flame icon
- **Longest Streak:** 120px - right-aligned with flame icon (hidden on small screens)

### Data Flow Fixes

#### Display Name Priority
1. **Source of truth:** `users` collection `displayName` field (NOT LeetCode API)
2. **Flow:** Users collection → Leaderboards collection → LeaderboardCache
3. **Change required:** `refreshLeaderboardData.ts` must read `displayName` from users doc, not from LeetCode API response

#### Avatar Priority
1. **Storage:** LeetCode avatar stored in `users.leetcodeAvatar`
2. **Display priority:** LeetCode avatar → Google avatar → Initials
3. **Flow:** LeetCode API → users.leetcodeAvatar → leaderboards.avatar → cache
4. **Change required:** Ensure avatar propagates to leaderboardCache

#### Privacy Toggle Behavior
- **When ON (`leetcodeProfilePublic: true`):**
  - Shows: Real name + "@leetcodeusername"
  - Row is clickable → opens LeetCode profile

- **When OFF (`leetcodeProfilePublic: false`):**
  - Shows: Real name + "Private profile" (italic, muted)
  - Row is NOT clickable
  - `leetcodeUsername` field is null in cache

#### Graduation Year & Degree/Program
- **Source:** `users.graduationYear`, `users.degreeLevel`, `users.program`
- **Flow:** Users → Leaderboards → Cache
- **Display format (filtered view):** "Bachelors in Computer Science" or fallback to program/degree alone
- **Change required:** Add `graduationYear` to interfaces and cache building

### Sync Command

Create script: `scripts/sync-leaderboard.js`

```javascript
// Uses Firebase Admin SDK to call rebuildLeaderboardCache function
// Can be run with: npm run sync-leaderboard
```

Add to `package.json`:
```json
"scripts": {
  "sync-leaderboard": "node scripts/sync-leaderboard.js"
}
```

## Implementation Plan

### Phase 1: Backend Data Fixes
1. Add `graduationYear` to all interfaces (RawLeaderboardUser, LeaderboardUser)
2. Fix `refreshLeaderboardData.ts`:
   - Read `displayName` from users collection (not LeetCode API)
   - Ensure `graduationYear` is included in leaderboard doc
   - Ensure `leetcodeProfilePublic` properly controls username visibility
3. Update `rebuildLeaderboardCache.ts` to include `graduationYear`
4. Update `onUserProfileUpdate.ts` to sync `leetcodeProfilePublic` changes

### Phase 2: Frontend UI Fixes
1. Update `Leaderboard.tsx` interfaces to include `graduationYear`
2. Redesign grid layout:
   - All universities: 8 columns with graduation year
   - Filtered: 8 columns with degree/program and graduation year
3. Add `whitespace-nowrap` to "Solved This Month" header and cells
4. Format degree display: "Bachelors in Computer Science"
5. Ensure column alignment between headers and values

### Phase 3: Sync Command
1. Create `scripts/sync-leaderboard.js`
2. Add npm script to package.json
3. Test sync command

### Phase 4: Testing & Deployment
1. Test privacy toggle behavior
2. Verify graduation year displays correctly
3. Check column alignment on various screen sizes
4. Deploy functions
5. Run sync command to rebuild cache
6. Verify all data displays correctly

## Success Criteria

- [ ] "Solved This Month" doesn't wrap
- [ ] All columns aligned with headers
- [ ] Graduation year visible in all views
- [ ] Degree and program visible when filtering by university
- [ ] Display name shows real name (not leetcode username)
- [ ] Avatar displays correctly from LeetCode
- [ ] Privacy toggle hides username but keeps row visible
- [ ] Sync command successfully rebuilds cache
- [ ] UI responsive on mobile/tablet/desktop
