# Leaderboard Fixes & Enhancements Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix leaderboard column alignment, add graduation year display, fix data integrity issues (displayName, avatar, privacy toggle), and create sync command.

**Architecture:** Update backend interfaces and cloud functions to include graduationYear, fix displayName source to use users collection instead of LeetCode API, ensure avatar and privacy settings propagate correctly through the data pipeline (users → leaderboards → cache). Frontend updates grid layout to show graduation year in all views and degree/program when filtered.

**Tech Stack:** TypeScript, Firebase Cloud Functions v2, React, Firestore, Tailwind CSS

---

### Task 1: Add graduationYear to Backend Interfaces

**Files:**
- Modify: `firebase-functions/functions/src/leaderboard/utils.ts:7-37`

**Step 1: Add graduationYear to RawLeaderboardUser interface**

In `utils.ts`, update the interface:

```typescript
export interface RawLeaderboardUser {
  uid: string;
  displayName?: string;
  avatar?: string | null;
  university?: string;
  totalSolved?: number;
  solvedLast30?: number;
  currentStreak?: number;
  longestStreak?: number;
  leetcodeProfilePublic?: boolean;
  username?: string;
  degreeLevel?: string;
  program?: string;
  graduationYear?: number;
  [key: string]: any; // Allow additional properties from Firestore
}
```

**Step 2: Add graduationYear to LeaderboardUser interface**

```typescript
export interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  universityLogo: string | null;
  totalSolved: number;
  solvedLast30: number;
  currentStreak: number;
  longestStreak: number;
  leetcodeUsername: string | null; // null if leetcodeProfilePublic is false
  degreeLevel?: string;
  program?: string;
  graduationYear?: number;
}
```

**Step 3: Add graduationYear to buildSortedLeaderboard mapping**

In the same file around line 95-109, update the mapping:

```typescript
rankedUsers.push({
  rank: currentRank,
  uid: user.uid,
  displayName: user.displayName || 'Unknown',
  avatar: user.avatar || null,
  university: user.university || 'Unknown',
  universityLogo: user.university ? (UNIVERSITY_LOGOS[user.university] || null) : null,
  totalSolved: user.totalSolved || 0,
  solvedLast30: user.solvedLast30 || 0,
  currentStreak: user.currentStreak || 0,
  longestStreak: user.longestStreak || 0,
  leetcodeUsername: user.leetcodeProfilePublic ? (user.username || null) : null,
  degreeLevel: user.degreeLevel,
  program: user.program,
  graduationYear: user.graduationYear,
});
```

**Step 4: Build TypeScript**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds with no errors

**Step 5: Commit**

```bash
git add firebase-functions/functions/src/leaderboard/utils.ts
git commit -m "feat: add graduationYear to leaderboard interfaces"
```

---

### Task 2: Fix displayName Source in refreshLeaderboardData

**Files:**
- Modify: `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts:173-208`

**Step 1: Update leaderboardDoc to use displayName from users collection**

Find the section where `leaderboardDoc` is created (around line 185-200) and change:

```typescript
// Prepare documents
const leaderboardDoc = {
  uid,
  username: leetcodeUsername,
  displayName: userData?.displayName ?? profileData.name ?? leetcodeUsername, // Use users.displayName first
  avatar: profileData.avatar ?? null,
  university: userData?.university ?? null,
  totalSolved: profileData.totalSolved ?? 0,
  solvedLast30,
  currentStreak: computedCurrentStreak,
  longestStreak,
  graduationYear: userData?.graduationYear ?? null,
  degreeLevel: userData?.degreeLevel ?? null,
  program: userData?.program ?? null,
  publicProfile: userData?.publicProfile ?? false,
  leetcodeProfilePublic: userData?.leetcodeProfilePublic ?? false,
  lastUpdatedAt: now,
};
```

**Step 2: Build TypeScript**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds with no errors

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts
git commit -m "fix: use displayName from users collection instead of LeetCode API"
```

---

### Task 3: Add graduationYear to rebuildLeaderboardCache

**Files:**
- Modify: `firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts:25-43`

**Step 1: Add graduationYear to user mapping**

Update the mapping in rebuildLeaderboardCache (around line 26-42):

```typescript
const allUsers: RawLeaderboardUser[] = leaderboardsSnapshot.docs.map(doc => {
  const data = doc.data();
  return {
    uid: data.uid, // Use uid from document data, not document ID
    displayName: data.displayName,
    avatar: data.avatar ?? null,
    university: data.university,
    totalSolved: data.totalSolved ?? 0,
    solvedLast30: data.solvedLast30 ?? 0,
    currentStreak: data.currentStreak ?? 0,
    longestStreak: data.longestStreak ?? 0,
    leetcodeProfilePublic: data.leetcodeProfilePublic ?? false,
    username: data.username,
    publicProfile: data.publicProfile ?? false,
    degreeLevel: data.degreeLevel,
    program: data.program,
    graduationYear: data.graduationYear,
  };
});
```

**Step 2: Build TypeScript**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds with no errors

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts
git commit -m "feat: include graduationYear in cache rebuild"
```

---

### Task 4: Add graduationYear to refreshLeaderboardData Cache Rebuild

**Files:**
- Modify: `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts:310-327`

**Step 1: Add graduationYear to cache rebuild mapping**

Find the `rebuildCache` function's user mapping (around line 310-327) and update:

```typescript
const allUsers = leaderboardsSnapshot.docs.map(doc => {
  const data = doc.data();
  return {
    uid: data.uid, // Use uid from document data, not document ID
    displayName: data.displayName,
    avatar: data.avatar ?? null,
    university: data.university,
    totalSolved: data.totalSolved ?? 0,
    solvedLast30: data.solvedLast30 ?? 0,
    currentStreak: data.currentStreak ?? 0,
    longestStreak: data.longestStreak ?? 0,
    leetcodeProfilePublic: data.leetcodeProfilePublic ?? false,
    username: data.username,
    publicProfile: data.publicProfile ?? false,
    degreeLevel: data.degreeLevel,
    program: data.program,
    graduationYear: data.graduationYear,
  };
});
```

**Step 2: Build TypeScript**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds with no errors

**Step 3: Commit**

```bash
git add firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts
git commit -m "feat: include graduationYear in refreshLeaderboardData cache rebuild"
```

---

### Task 5: Update Frontend LeaderboardUser Interface

**Files:**
- Modify: `frontend/src/pages/Leaderboard.tsx:19-33`

**Step 1: Add graduationYear to interface**

```typescript
interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  universityLogo: string | null;
  totalSolved: number;
  solvedLast30: number;
  currentStreak: number;
  longestStreak: number;
  leetcodeUsername: string | null;
  degreeLevel?: string;
  program?: string;
  graduationYear?: number;
}
```

**Step 2: Commit**

```bash
git add frontend/src/pages/Leaderboard.tsx
git commit -m "feat: add graduationYear to frontend LeaderboardUser interface"
```

---

### Task 6: Update Leaderboard Table Layout - Headers

**Files:**
- Modify: `frontend/src/pages/Leaderboard.tsx:437-456`

**Step 1: Update table header grid layout**

Replace the header div (around line 438-456) with:

```tsx
{/* Table Header */}
<div className="grid gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground grid-cols-[48px_1fr_minmax(140px,1fr)_100px_100px_120px_100px_120px]">
  <div>#</div>
  <div>User</div>
  <div className="hidden md:block">{isFiltered ? "Degree & Program" : "University"}</div>
  <div className="text-right hidden md:block">Grad Year</div>
  <div className="text-right">Total Solved</div>
  <div className="text-right hidden sm:block whitespace-nowrap">Solved This Month</div>
  <div className="text-right">
    <Flame className="w-4 h-4 inline" />
  </div>
  <div className="text-right hidden sm:block">
    Longest <Flame className="w-3 h-3 inline ml-1" />
  </div>
</div>
```

**Step 2: Verify the columns match the new layout**

Expected columns:
1. Rank (48px)
2. User (1fr)
3. University or Degree&Program (minmax(140px,1fr))
4. Grad Year (100px, hidden on small screens)
5. Total Solved (100px)
6. Solved This Month (120px, nowrap, hidden on small screens)
7. Current Streak (100px)
8. Longest Streak (120px, hidden on small screens)

**Step 3: Commit**

```bash
git add frontend/src/pages/Leaderboard.tsx
git commit -m "feat: update leaderboard header layout with graduation year"
```

---

### Task 7: Update Leaderboard Table Layout - Rows

**Files:**
- Modify: `frontend/src/pages/Leaderboard.tsx:226-306`

**Step 1: Update renderRow grid layout**

Update the row div (around line 226-233):

```tsx
<div
  key={userData.uid}
  id={`user-${userData.uid}`}
  onClick={() => handleRowClick(userData.leetcodeUsername)}
  className={`grid gap-4 px-4 py-4 border-b border-border last:border-0 transition-colors grid-cols-[48px_1fr_minmax(140px,1fr)_100px_100px_120px_100px_120px] ${
    isClickable ? "cursor-pointer hover:bg-card-hover group" : ""
  } ${isCurrentUser ? "bg-primary/10" : ""}`}
>
```

**Step 2: Update University/Degree column to match header**

Around line 271-291, ensure it displays correctly:

```tsx
{/* University / Program column */}
<div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground min-w-0">
  {isFiltered ? (
    <span className="truncate">
      {userData.degreeLevel && userData.program
        ? `${userData.degreeLevel.charAt(0).toUpperCase() + userData.degreeLevel.slice(1)} in ${userData.program}`
        : userData.program || userData.degreeLevel || "—"}
    </span>
  ) : (
    <>
      {userData.universityLogo && (
        <img
          src={userData.universityLogo}
          alt={userData.university}
          className="w-6 h-6 flex-shrink-0 object-contain"
        />
      )}
      <span className="truncate">{userData.university}</span>
    </>
  )}
</div>
```

**Step 3: Add Graduation Year column after University/Program**

Insert this after the University/Program div:

```tsx
{/* Graduation Year */}
<div className="hidden md:flex items-center justify-end text-sm text-muted-foreground">
  {userData.graduationYear || "—"}
</div>
```

**Step 4: Add whitespace-nowrap to Solved This Month cell**

Update the "Solved This Month" div:

```tsx
{/* Solved This Month */}
<div className="hidden sm:flex items-center justify-end text-muted-foreground whitespace-nowrap">
  {userData.solvedLast30}
</div>
```

**Step 5: Commit**

```bash
git add frontend/src/pages/Leaderboard.tsx
git commit -m "feat: add graduation year column and fix text wrapping"
```

---

### Task 8: Create Sync Leaderboard Script

**Files:**
- Create: `scripts/sync-leaderboard.js`

**Step 1: Create the sync script**

```javascript
#!/usr/bin/env node

const { getAdmin, getFirestore } = require('./firebaseAdmin');

async function syncLeaderboard() {
  try {
    console.log('🔄 Syncing leaderboard cache...');

    const admin = getAdmin();
    const db = getFirestore();

    // Get the rebuildLeaderboardCache cloud function URL
    const projectId = 'leetboard-misbahan';
    const region = 'us-central1';
    const functionName = 'rebuildLeaderboardCache';

    const url = `https://${region}-${projectId}.cloudfunctions.net/${functionName}`;

    console.log(`📡 Calling cloud function: ${url}`);

    // Use Firebase Admin to authenticate the request
    const { GoogleAuth } = require('google-auth-library');
    const auth = new GoogleAuth();
    const client = await auth.getIdTokenClient(url);

    const response = await client.request({
      url,
      method: 'POST',
      data: {},
    });

    console.log('✅ Leaderboard cache synced successfully!');
    console.log('Response:', response.data);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error syncing leaderboard:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

syncLeaderboard();
```

**Step 2: Add npm script to root package.json**

If there's no root package.json, create one:

```json
{
  "name": "leetboard",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "sync-leaderboard": "node scripts/sync-leaderboard.js"
  },
  "dependencies": {
    "google-auth-library": "^9.0.0"
  }
}
```

**Step 3: Install dependencies**

Run: `npm install google-auth-library`
Expected: Package installed successfully

**Step 4: Test the script**

Run: `npm run sync-leaderboard`
Expected: Script connects to cloud function and rebuilds cache

**Step 5: Commit**

```bash
git add scripts/sync-leaderboard.js package.json package-lock.json
git commit -m "feat: add sync-leaderboard command to rebuild cache manually"
```

---

### Task 9: Deploy Cloud Functions

**Files:**
- N/A (deployment only)

**Step 1: Build functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: TypeScript builds successfully

**Step 2: Deploy functions**

Run: `firebase deploy --only functions`
Expected: All functions deploy successfully

**Step 3: Verify deployment**

Check Firebase console to ensure all functions are updated:
- refreshLeaderboardData
- rebuildLeaderboardCache
- onUserProfileUpdate

**Step 4: Commit deployment confirmation**

```bash
git add -A
git commit -m "deploy: update cloud functions with graduation year and displayName fixes"
```

---

### Task 10: Test & Verify

**Files:**
- N/A (manual testing)

**Step 1: Run sync command**

Run: `npm run sync-leaderboard`
Expected: Cache rebuilds with new data structure

**Step 2: Check Firestore console**

Verify `leaderboardCache` collection documents contain:
- `graduationYear` field
- `displayName` shows real names (not leetcode usernames)
- `degreeLevel` and `program` fields populated

**Step 3: Test frontend locally**

Run: `cd frontend && npm run dev`
Navigate to leaderboard and verify:
- All columns aligned properly
- "Solved This Month" doesn't wrap
- Graduation year displays
- Degree & program display when filtered
- Privacy toggle hides username correctly

**Step 4: Toggle privacy setting**

In Settings, toggle `leetcodeProfilePublic` off and verify:
- Row still appears on leaderboard
- Shows "Private profile" instead of username
- Row is not clickable
- Real name still displays

**Step 5: Create final commit**

```bash
git add -A
git commit -m "test: verify leaderboard fixes and graduation year display"
```

**Step 6: Push to remote**

```bash
git push origin misbah
```

---

## Testing Checklist

- [ ] TypeScript builds without errors
- [ ] All functions deploy successfully
- [ ] Sync command works and rebuilds cache
- [ ] Graduation year displays in all views
- [ ] Degree & program display when filtering by university
- [ ] "Solved This Month" column doesn't wrap
- [ ] All columns aligned with headers
- [ ] Display names show real names (not leetcode usernames)
- [ ] Avatar displays from LeetCode API
- [ ] Privacy toggle hides username but keeps row visible with "Private profile"
- [ ] UI responsive on mobile/tablet/desktop
- [ ] No console errors in browser

## Success Criteria

All items in testing checklist pass ✅
