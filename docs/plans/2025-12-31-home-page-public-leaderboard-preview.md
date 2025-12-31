# Home Page Public Leaderboard Preview Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace dummy leaderboard data on home page with real public leaderboard data showing top 10 users from all universities.

**Architecture:** Frontend component fetches from existing Firestore `leaderboardCache/public-currentStreak` document (which updates hourly via Cloud Function). Display top 10 users. No backend changes needed - hourly refresh already configured.

**Tech Stack:** React + TypeScript, Firebase Firestore, existing Cloud Function infrastructure

---

## Context: Existing Infrastructure

**Already Working (No Changes Needed):**
- Cloud Function `refreshLeaderboardData` runs every hour (`0 * * * *`)
- Creates 8 cache documents in `leaderboardCache` collection:
  - 4 for all users: `main-{currentStreak,totalSolved,solvedLast30,longestStreak}`
  - 4 for public profiles: `public-{currentStreak,totalSolved,solvedLast30,longestStreak}`
- Public cache filters users where `publicProfile === true`
- Cache includes: rank, uid, displayName, avatar, university, totalSolved, currentStreak, etc.

**What We're Building:**
- Modify `PublicLeaderboardSection` component to fetch real data
- Display top 10 from `public-currentStreak` cache
- Show all universities (not filtered by specific university)

---

## Task 1: Update PublicLeaderboardSection Component

**Files:**
- Modify: `frontend/src/components/landing/PublicLeaderboardSection.tsx`

**Step 1: Remove dummy data and add imports**

Remove the `mockLeaderboard` array (lines 4-50).

Add these imports at the top:

```typescript
import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
```

**Step 2: Add TypeScript interface**

Add this interface after imports (before component definition):

```typescript
interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  totalSolved: number;
  currentStreak: number;
  leetcodeUsername: string | null;
}
```

**Step 3: Add state management inside component**

Replace the component to use React hooks. Inside `PublicLeaderboardSection` function, before the return statement, add:

```typescript
const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState<string | null>(null);
```

**Step 4: Implement data fetching with useEffect**

Add this useEffect hook after state declarations:

```typescript
useEffect(() => {
  const fetchPublicLeaderboard = async () => {
    setLoading(true);
    setError(null);

    try {
      // Fetch public leaderboard sorted by current streak
      const cacheDoc = await getDoc(
        doc(db, "leaderboardCache", "public-currentStreak")
      );

      if (cacheDoc.exists()) {
        const data = cacheDoc.data();
        const users = data?.users;

        // Validate that users is an array
        if (Array.isArray(users)) {
          // Take only top 10 users
          setLeaderboardData(users.slice(0, 10));
        } else {
          console.error("Invalid public leaderboard data format:", data);
          setError("Leaderboard data is malformed.");
          setLeaderboardData([]);
        }
      } else {
        setError("Public leaderboard not available yet.");
        setLeaderboardData([]);
      }
    } catch (err) {
      console.error("Error fetching public leaderboard:", err);
      setError("Failed to load leaderboard.");
      setLeaderboardData([]);
    } finally {
      setLoading(false);
    }
  };

  fetchPublicLeaderboard();
}, []); // Empty dependency array - fetch once on mount
```

**Step 5: Update JSX to handle loading state**

Inside the return statement, before the table rendering section, add loading state:

Replace the `<div className="bg-card rounded-xl border border-border overflow-hidden">` section with:

```typescript
{loading && (
  <div className="bg-card rounded-xl border border-border p-8 text-center">
    <p className="text-muted-foreground">Loading leaderboard...</p>
  </div>
)}

{error && (
  <div className="bg-card rounded-xl border border-border p-8 text-center">
    <p className="text-destructive">{error}</p>
  </div>
)}

{!loading && !error && leaderboardData.length === 0 && (
  <div className="bg-card rounded-xl border border-border p-8 text-center">
    <p className="text-muted-foreground">No public profiles available yet.</p>
  </div>
)}

{!loading && !error && leaderboardData.length > 0 && (
  <div className="bg-card rounded-xl border border-border overflow-hidden">
    {/* Keep existing header structure */}
    <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
      <div className="col-span-1">#</div>
      <div className="col-span-4">User</div>
      <div className="col-span-3 hidden md:block">University</div>
      <div className="col-span-2 text-right">Solved</div>
      <div className="col-span-2 text-right">Streak</div>
    </div>

    {/* Map over real data instead of mock */}
    {leaderboardData.map((user) => (
      <a
        key={user.uid}
        href={user.leetcodeUsername ? `https://leetcode.com/${user.leetcodeUsername}` : undefined}
        target={user.leetcodeUsername ? "_blank" : undefined}
        rel={user.leetcodeUsername ? "noopener noreferrer" : undefined}
        className={`grid grid-cols-12 gap-4 px-4 py-4 border-b border-border last:border-0 group ${
          user.leetcodeUsername ? "hover-card-effect cursor-pointer" : "cursor-default"
        }`}
      >
        <div className="col-span-1 flex items-center">
          {user.rank <= 3 ? (
            <Trophy
              className={`w-5 h-5 ${
                user.rank === 1
                  ? "text-primary"
                  : user.rank === 2
                  ? "text-muted-foreground"
                  : "text-medium"
              }`}
            />
          ) : (
            <span className="text-muted-foreground">{user.rank}</span>
          )}
        </div>

        <div className="col-span-4 flex items-center gap-3">
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.displayName}
              className="w-8 h-8 rounded-full"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
              {user.displayName[0]}
            </div>
          )}
          <span className="font-medium truncate">{user.displayName}</span>
          {user.leetcodeUsername && (
            <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          )}
        </div>

        <div className="col-span-3 hidden md:flex items-center text-sm text-muted-foreground truncate">
          {user.university}
        </div>

        <div className="col-span-2 flex items-center justify-end font-medium">
          {user.totalSolved}
        </div>

        <div className="col-span-2 flex items-center justify-end gap-1.5 text-primary">
          <Flame className="w-4 h-4" />
          <span className="font-medium">{user.currentStreak}</span>
        </div>
      </a>
    ))}
  </div>
)}
```

**Step 6: Test locally**

Run the development server:

```bash
cd frontend
npm run dev
```

Expected behavior:
- Visit home page (http://localhost:5173)
- Scroll to "public leaderboard" section
- Should see loading state briefly
- Then displays top 10 users from real public leaderboard data
- Each row shows: rank, user (with avatar), university, total solved, current streak
- Clicking row with public LeetCode username opens their profile
- Updates automatically every hour (via backend Cloud Function)

**Step 7: Verify data correctness**

Manual checks:
1. **Loading state**: Initially shows "Loading leaderboard..."
2. **Real data**: Displays actual user names (not "Alex Chen", "Sarah Kim", etc.)
3. **Top 10 only**: Exactly 10 users shown (or fewer if < 10 public profiles exist)
4. **Sorted by streak**: Users ordered by currentStreak descending
5. **Public profiles only**: Only users who opted in to public visibility
6. **All universities**: Mix of different universities (not filtered)
7. **Clickable links**: Rows with leetcodeUsername are clickable and open LeetCode profiles

**Step 8: Test error states**

Simulate errors to verify handling:

1. **Network error**: Disconnect internet, reload page
   - Expected: "Failed to load leaderboard." message

2. **Empty cache**: If no public profiles exist yet
   - Expected: "No public profiles available yet." message

**Step 9: Commit changes**

```bash
git add frontend/src/components/landing/PublicLeaderboardSection.tsx
git commit -m "feat: replace home page dummy leaderboard with real public data

- Fetch top 10 from leaderboardCache/public-currentStreak
- Add loading and error states
- Display real user data sorted by current streak
- Only show users with publicProfile=true
- Updates hourly via existing Cloud Function
- Closes #22"
```

---

## Task 2: Verification Testing

**Files:**
- None (manual testing only)

**Step 1: Test with populated cache**

Verify the component works with real data:

1. Ensure at least 10 users have `publicProfile: true` in production/staging
2. Wait for next hourly cache refresh (or manually trigger `refreshLeaderboardData` function)
3. Reload home page
4. Verify top 10 users display correctly
5. Verify clicking opens correct LeetCode profiles

**Step 2: Test with < 10 public users**

If fewer than 10 public profiles exist:

1. Component should display all available users (e.g., 3, 5, 7)
2. No error message should appear
3. Table should render correctly with fewer rows

**Step 3: Cross-browser testing**

Test on:
- Chrome (desktop)
- Safari (desktop)
- Mobile Safari (iPhone)
- Mobile Chrome (Android)

Verify:
- Loading states work
- Data displays correctly
- Links are clickable
- Responsive layout works (university column hidden on mobile)

**Step 4: Verify hourly updates**

To confirm data freshes automatically:

1. Note current top user and their streak
2. Have that user solve LeetCode problems
3. Wait for next hourly refresh (check Cloud Function logs)
4. Reload home page after refresh completes
5. Verify updated streak value appears

**Step 5: Document completion**

Add testing notes to GitHub issue #22:
- Confirm real data displays
- Confirm top 10 limit works
- Confirm hourly updates work
- Confirm all universities appear
- Add screenshots showing before (dummy) vs after (real data)

---

## Rollback Plan

If issues occur after deployment:

**Quick Rollback:**

```bash
# Revert the commit
git revert HEAD

# Rebuild and redeploy frontend
cd frontend
npm run build
firebase deploy --only hosting
```

**Alternative - Temporary Fix:**

If cache has issues, can temporarily show empty state:

```typescript
// In PublicLeaderboardSection.tsx, force error state:
const [error, setError] = useState<string | null>("Leaderboard temporarily unavailable");
```

---

## Success Criteria

✅ Home page displays top 10 real users (not dummy data)
✅ Data fetched from `leaderboardCache/public-currentStreak`
✅ Only users with `publicProfile: true` appear
✅ All universities included (not filtered)
✅ Sorted by current streak descending
✅ Loading and error states work correctly
✅ Updates hourly automatically (via existing Cloud Function)
✅ Clicking username opens LeetCode profile
✅ Responsive design works on mobile
✅ No console errors
✅ Closes issue #22

---

## Notes

**No backend changes required** - Cloud Function already creates `public-currentStreak` cache hourly.

**Cache structure** (from `refreshLeaderboardData.ts:369-379`):
```typescript
{
  users: LeaderboardUser[], // Sorted array
  lastUpdated: Timestamp,
  totalUsers: number
}
```

**Each user object** (from `utils.ts:24-39`):
```typescript
{
  rank: number,
  uid: string,
  displayName: string,
  avatar: string | null,
  university: string,
  universityLogo: string | null,
  totalSolved: number,
  solvedLast30: number,
  currentStreak: number,
  longestStreak: number,
  leetcodeUsername: string | null, // null if leetcodeProfilePublic: false
  degreeLevel?: string,
  program?: string,
  graduationYear?: number
}
```

**Hourly update schedule** (from `refreshLeaderboardData.ts:46`):
```
schedule: "0 * * * *" // Every hour at :00 minutes
timeZone: "America/Edmonton"
```
