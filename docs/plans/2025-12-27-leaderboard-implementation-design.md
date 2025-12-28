# Leaderboard Implementation Design

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:writing-plans to create implementation plan, then superpowers:executing-plans to implement.

**Goal:** Implement a fully functional leaderboard page on the main portal with real Firestore data, hourly refresh, pagination, search, and university filtering.

**Architecture:** Cache-based leaderboard system where Cloud Functions pre-compute and store sorted leaderboard views in a `leaderboardCache` collection. Frontend reads from cache for instant performance. Hourly batch refresh updates all verified users' data and rebuilds cache.

**Tech Stack:** Firebase Cloud Functions (Node.js), Cloud Scheduler, Firestore, React 18, TypeScript, Tailwind CSS, shadcn/ui

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Data Flow](#data-flow)
3. [Backend Implementation](#backend-implementation)
4. [Frontend Implementation](#frontend-implementation)
5. [Security & Privacy](#security--privacy)
6. [Error Handling](#error-handling)
7. [Testing Strategy](#testing-strategy)
8. [Future Considerations](#future-considerations)

---

## Architecture Overview

### High-Level System Design

```
┌─────────────────────────────────────────────────────────────┐
│                     Cloud Scheduler (Hourly)                 │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  refreshLeaderboardData (Cloud Function)                     │
│  - Fetches all leetcodeVerified users                        │
│  - Batches 50 users/minute                                   │
│  - Calls Render API for each user                            │
│  - Updates userProfiles, userCalendars, userBadges           │
│  - Updates leaderboards collection with aggregates           │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  rebuildLeaderboardCache (Cloud Function)                    │
│  - Reads ALL users from leaderboards collection              │
│  - Sorts in-memory by 4 metrics (no Firestore indexes)       │
│  - Creates 8 cache documents:                                │
│    • main-currentStreak, main-totalSolved,                   │
│      main-solvedLast30, main-longestStreak                   │
│    • public-currentStreak, public-totalSolved,               │
│      public-solvedLast30, public-longestStreak               │
│  - Each cache stores ALL verified users with ranks           │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│               leaderboardCache Collection                    │
│  Document Structure:                                         │
│  {                                                           │
│    users: [                                                  │
│      {                                                       │
│        rank: 1,                                              │
│        uid: "abc123",                                        │
│        displayName: "Alex Chen",                             │
│        avatar: "https://...",                                │
│        university: "University of Waterloo",                 │
│        universityLogo: "/university-logos/uwaterloo.webp",   │
│        totalSolved: 847,                                     │
│        solvedLast30: 42,                                     │
│        currentStreak: 142,                                   │
│        longestStreak: 142,                                   │
│        leetcodeUsername: "alexchen" (if public)              │
│      },                                                      │
│      ...                                                     │
│    ],                                                        │
│    lastUpdated: Timestamp,                                   │
│    totalUsers: 1247                                          │
│  }                                                           │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│          Frontend Leaderboard Page                           │
│  - Single Firestore read on mount/sort change                │
│  - Client-side university filtering                          │
│  - Client-side search with autocomplete                      │
│  - Pagination (50 users/page)                                │
│  - Pinned current user row (if outside top 50)               │
└─────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### 1. Hourly Batch Refresh Flow

**Trigger:** Cloud Scheduler at :00 every hour

**Steps:**
1. `refreshLeaderboardData` Cloud Function triggered
2. Query `users` collection for all `leetcodeVerified: true`
3. Split users into batches of 50
4. For each batch (with 1-minute delay between batches):
   - Call Render API: `/:username/profile`, `/:username/calendar`, `/:username/badges`
   - Update `userProfiles/{uid}` with profile data
   - Update `userCalendars/{uid}_{year}` with calendar/streak data
   - Update `userBadges/{uid}` with badge data
   - Update `leaderboards/{uid}` with computed aggregates:
     - `totalSolved` (from profile)
     - `solvedLast30` (computed from submissionCalendar, last 30 days)
     - `currentStreak` (from calendar)
     - `longestStreak` (computed from submissionCalendar history)
5. After all batches complete, call `rebuildLeaderboardCache`

**Rate Limiting Strategy:**
- 50 users per minute = 3000 users per hour max
- 1-minute delay between batches prevents Render API rate limits
- Individual API failures don't stop the batch (log and continue)

---

### 2. Cache Rebuild Flow

**Trigger:** Called by `refreshLeaderboardData` or manually for testing

**Steps:**
1. Read ALL documents from `leaderboards` collection (no query limits)
2. For each of 4 sort metrics (currentStreak, totalSolved, solvedLast30, longestStreak):

   **a. Build main leaderboard (all verified users):**
   - Filter users: all with `leetcodeVerified: true`
   - Sort in-memory by metric (descending)
   - Assign ranks (ties get same rank, next rank skips numbers)
   - Build user objects with all fields

   **b. Build public leaderboard (for landing page future use):**
   - Filter users: `publicProfile: true`
   - Sort in-memory by metric (descending)
   - Assign ranks
   - Build user objects

3. Write 8 cache documents to `leaderboardCache` collection
4. Each document includes metadata: `lastUpdated`, `totalUsers`

**Tie-Breaking Logic:**
- Users with identical stat values get the same rank
- Sort alphabetically by `displayName` for display order
- Next rank number skips (e.g., two users at rank 5 → next is rank 7)

**University Logo Mapping:**
```typescript
const UNIVERSITY_LOGOS = {
  "University of Alberta": "/university-logos/ualberta.png",
  "University of Calgary": "/university-logos/ucalgary.jpeg",
  "University of Waterloo": "/university-logos/uwaterloo.webp",
  "University of Toronto": "/university-logos/utoronto.png",
  "University of British Columbia": "/university-logos/ubc.png",
};
```

---

### 3. Frontend Read Flow

**User visits `/leaderboard`:**

1. **Initial Load:**
   - Read cache document based on default sort: `leaderboardCache/main-currentStreak`
   - Extract `users` array (contains ALL verified users with ranks)
   - Display first 50 users (page 1)
   - Check if current user is in top 50:
     - If yes: Highlight their row with yellow/amber background
     - If no: Show separator row + pinned user row after top 50

2. **Sort Change:**
   - Read new cache document (e.g., `leaderboardCache/main-totalSolved`)
   - Reset to page 1
   - Re-render table

3. **University Filter:**
   - Client-side filter cached `users` array by `university` field
   - Recalculate ranks within filtered set (rank #1 for UAlberta, etc.)
   - Reset to page 1
   - Re-render table with university logo + name

4. **Pagination:**
   - Slice cached array: `users.slice((page - 1) * 50, page * 50)`
   - No additional Firestore reads
   - Update URL query param: `?page=2`

5. **Search:**
   - User types in search bar (min 2 characters)
   - Client-side filter for autocomplete suggestions (max 10 results)
   - Match against `displayName` (always) and `leetcodeUsername` (if `leetcodeProfilePublic: true`)
   - User selects result:
     - Calculate page number: `Math.ceil(rank / 50)`
     - Navigate to that page
     - Scroll to user's row and flash yellow highlight

---

## Backend Implementation

### Cloud Function 1: `refreshLeaderboardData`

**File:** `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts`

**Trigger:** Cloud Scheduler (cron: `0 * * * *` = every hour at :00)

**Pseudocode:**
```typescript
export const refreshLeaderboardData = functions.pubsub
  .schedule('0 * * * *')
  .timeZone('America/Edmonton')
  .onRun(async (context) => {

    // 1. Get all verified users
    const usersSnapshot = await admin.firestore()
      .collection('users')
      .where('leetcodeVerified', '==', true)
      .get();

    const users = usersSnapshot.docs.map(doc => ({
      uid: doc.id,
      leetcodeUsername: doc.data().leetcodeUsername,
    }));

    // 2. Split into batches of 50
    const batches = chunkArray(users, 50);

    // 3. Process each batch with 1-minute delay
    for (let i = 0; i < batches.length; i++) {
      await processBatch(batches[i]);

      if (i < batches.length - 1) {
        await sleep(60000); // 1 minute delay
      }
    }

    // 4. Rebuild cache after all batches complete
    await rebuildLeaderboardCache();

    console.log(`Refreshed ${users.length} users across ${batches.length} batches`);
  });

async function processBatch(users: User[]) {
  const promises = users.map(user => refreshUserData(user));

  // Process batch in parallel (50 concurrent API calls)
  const results = await Promise.allSettled(promises);

  // Log failures but don't throw
  results.forEach((result, idx) => {
    if (result.status === 'rejected') {
      console.error(`Failed to refresh user ${users[idx].uid}:`, result.reason);
    }
  });
}

async function refreshUserData(user: User) {
  const { uid, leetcodeUsername } = user;

  try {
    // Call Render API
    const apiUrl = functions.config().leetboard.api_url;
    const apiKey = functions.config().leetboard.api_key;

    const [profileRes, calendarRes, badgesRes] = await Promise.all([
      axios.get(`${apiUrl}/${leetcodeUsername}/profile`, {
        headers: { 'x-api-key': apiKey },
      }),
      axios.get(`${apiUrl}/${leetcodeUsername}/calendar?year=${new Date().getFullYear()}`, {
        headers: { 'x-api-key': apiKey },
      }),
      axios.get(`${apiUrl}/${leetcodeUsername}/badges`, {
        headers: { 'x-api-key': apiKey },
      }),
    ]);

    const now = admin.firestore.Timestamp.now();

    // Compute solvedLast30 from submissionCalendar
    const solvedLast30 = computeSolvedLast30Days(
      JSON.parse(calendarRes.data.submissionCalendar)
    );

    // Compute longestStreak from submissionCalendar
    const longestStreak = computeLongestStreak(
      JSON.parse(calendarRes.data.submissionCalendar)
    );

    // Update collections
    await Promise.all([
      admin.firestore().collection('userProfiles').doc(uid).set({
        username: leetcodeUsername,
        ...profileRes.data,
        lastSyncedAt: now,
      }),

      admin.firestore().collection('userCalendars').doc(`${uid}_${new Date().getFullYear()}`).set({
        username: leetcodeUsername,
        year: new Date().getFullYear(),
        ...calendarRes.data,
        submissionCalendar: JSON.parse(calendarRes.data.submissionCalendar),
        lastSyncedAt: now,
      }),

      admin.firestore().collection('userBadges').doc(uid).set({
        username: leetcodeUsername,
        ...badgesRes.data,
        lastSyncedAt: now,
      }),

      // Update leaderboards collection with aggregates
      admin.firestore().collection('leaderboards').doc(uid).set({
        username: leetcodeUsername,
        displayName: (await admin.firestore().collection('users').doc(uid).get()).data()?.displayName,
        avatar: profileRes.data.avatar,
        university: (await admin.firestore().collection('users').doc(uid).get()).data()?.university,
        totalSolved: profileRes.data.totalSolved || 0,
        solvedLast30,
        currentStreak: calendarRes.data.streak || 0,
        longestStreak,
        publicProfile: (await admin.firestore().collection('users').doc(uid).get()).data()?.publicProfile || false,
        leetcodeProfilePublic: (await admin.firestore().collection('users').doc(uid).get()).data()?.leetcodeProfilePublic || false,
        lastUpdatedAt: now,
      }, { merge: true }),
    ]);

  } catch (error) {
    // Retry logic with exponential backoff
    if (axios.isAxiosError(error) && error.response?.status === 429) {
      await sleep(5000);
      return refreshUserData(user); // Retry once
    }
    throw error;
  }
}

function computeSolvedLast30Days(submissionCalendar: Record<string, number>): number {
  const now = Date.now() / 1000;
  const thirtyDaysAgo = now - (30 * 24 * 60 * 60);

  return Object.entries(submissionCalendar)
    .filter(([timestamp]) => parseInt(timestamp) >= thirtyDaysAgo)
    .reduce((sum, [_, count]) => sum + count, 0);
}

function computeLongestStreak(submissionCalendar: Record<string, number>): number {
  const timestamps = Object.keys(submissionCalendar)
    .map(ts => parseInt(ts))
    .sort((a, b) => a - b);

  let longest = 0;
  let current = 0;

  for (let i = 0; i < timestamps.length; i++) {
    if (i === 0 || timestamps[i] - timestamps[i - 1] === 86400) {
      current++;
      longest = Math.max(longest, current);
    } else {
      current = 1;
    }
  }

  return longest;
}
```

---

### Cloud Function 2: `rebuildLeaderboardCache`

**File:** `firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts`

**Trigger:** Called by `refreshLeaderboardData` or manually callable

**Pseudocode:**
```typescript
export const rebuildLeaderboardCache = functions.https.onCall(async (data, context) => {

  // 1. Read ALL users from leaderboards collection
  const leaderboardsSnapshot = await admin.firestore()
    .collection('leaderboards')
    .get();

  const allUsers = leaderboardsSnapshot.docs.map(doc => ({
    uid: doc.id,
    ...doc.data(),
  }));

  const sortMetrics: SortMetric[] = ['currentStreak', 'totalSolved', 'solvedLast30', 'longestStreak'];

  // 2. For each sort metric, build main and public caches
  for (const metric of sortMetrics) {

    // Build main leaderboard (all verified users)
    const mainUsers = buildSortedLeaderboard(allUsers, metric, false);
    await admin.firestore().collection('leaderboardCache').doc(`main-${metric}`).set({
      users: mainUsers,
      lastUpdated: admin.firestore.Timestamp.now(),
      totalUsers: mainUsers.length,
    });

    // Build public leaderboard (only publicProfile: true)
    const publicUsers = buildSortedLeaderboard(
      allUsers.filter(u => u.publicProfile === true),
      metric,
      true
    );
    await admin.firestore().collection('leaderboardCache').doc(`public-${metric}`).set({
      users: publicUsers,
      lastUpdated: admin.firestore.Timestamp.now(),
      totalUsers: publicUsers.length,
    });
  }

  console.log(`Rebuilt leaderboard cache for ${allUsers.length} users`);
  return { success: true, totalUsers: allUsers.length };
});

function buildSortedLeaderboard(
  users: any[],
  metric: SortMetric,
  isPublic: boolean
): LeaderboardUser[] {

  // 1. Sort users by metric (descending), then by displayName (ascending)
  const sorted = users.sort((a, b) => {
    const metricDiff = (b[metric] || 0) - (a[metric] || 0);
    if (metricDiff !== 0) return metricDiff;
    return (a.displayName || '').localeCompare(b.displayName || '');
  });

  // 2. Assign ranks (ties get same rank)
  let currentRank = 1;
  const rankedUsers: LeaderboardUser[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const user = sorted[i];

    // Check if this user's metric is different from previous
    if (i > 0 && user[metric] !== sorted[i - 1][metric]) {
      currentRank = i + 1;
    }

    rankedUsers.push({
      rank: currentRank,
      uid: user.uid,
      displayName: user.displayName || 'Unknown',
      avatar: user.avatar || null,
      university: user.university || 'Unknown',
      universityLogo: UNIVERSITY_LOGOS[user.university] || null,
      totalSolved: user.totalSolved || 0,
      solvedLast30: user.solvedLast30 || 0,
      currentStreak: user.currentStreak || 0,
      longestStreak: user.longestStreak || 0,
      leetcodeUsername: user.leetcodeProfilePublic ? user.username : null,
    });
  }

  return rankedUsers;
}

const UNIVERSITY_LOGOS: Record<string, string> = {
  'University of Alberta': '/university-logos/ualberta.png',
  'University of Calgary': '/university-logos/ucalgary.jpeg',
  'University of Waterloo': '/university-logos/uwaterloo.webp',
  'University of Toronto': '/university-logos/utoronto.png',
  'University of British Columbia': '/university-logos/ubc.png',
};
```

---

## Frontend Implementation

### Component Structure

**File:** `frontend/src/pages/Leaderboard.tsx`

**Key Features:**
- Single Firestore read on mount/sort change
- Client-side filtering and pagination
- Search with autocomplete
- Pinned current user row
- University logos (resized to 24px × 24px)

**Pseudocode:**
```typescript
const Leaderboard = () => {
  const { user } = useAuth(); // Current logged-in user
  const [sortBy, setSortBy] = useState<SortOption>('currentStreak');
  const [universityFilter, setUniversityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  const USERS_PER_PAGE = 50;

  // 1. Fetch leaderboard data on mount or sort change
  useEffect(() => {
    fetchLeaderboardData();
  }, [sortBy]);

  async function fetchLeaderboardData() {
    setLoading(true);
    const cacheDoc = await getDoc(
      doc(db, 'leaderboardCache', `main-${sortBy}`)
    );

    if (cacheDoc.exists()) {
      setLeaderboardData(cacheDoc.data().users);
    }
    setLoading(false);
  }

  // 2. Client-side university filtering
  const filteredData = useMemo(() => {
    if (universityFilter === 'all') return leaderboardData;

    return leaderboardData
      .filter(u => u.university === getUniversityName(universityFilter))
      .map((user, index) => ({ ...user, rank: index + 1 })); // Recalculate ranks
  }, [leaderboardData, universityFilter]);

  // 3. Search filtering
  const searchResults = useMemo(() => {
    if (!searchQuery || searchQuery.length < 2) return [];

    const query = searchQuery.toLowerCase();
    return filteredData
      .filter(u => {
        const nameMatch = u.displayName.toLowerCase().includes(query);
        const usernameMatch = u.leetcodeUsername?.toLowerCase().includes(query);
        return nameMatch || (usernameMatch && u.leetcodeUsername !== null);
      })
      .slice(0, 10); // Max 10 suggestions
  }, [filteredData, searchQuery]);

  // 4. Pagination
  const totalPages = Math.ceil(filteredData.length / USERS_PER_PAGE);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * USERS_PER_PAGE;
    return filteredData.slice(start, start + USERS_PER_PAGE);
  }, [filteredData, currentPage]);

  // 5. Current user detection
  const currentUserData = useMemo(() => {
    if (!user) return null;
    return filteredData.find(u => u.uid === user.uid);
  }, [filteredData, user]);

  const isCurrentUserInTopN = currentUserData && currentUserData.rank <= USERS_PER_PAGE;

  // 6. Render functions
  const renderRow = (user: LeaderboardUser, isCurrentUser: boolean) => (
    <div
      key={user.uid}
      onClick={() => user.leetcodeUsername && handleRowClick(user.leetcodeUsername)}
      className={`grid gap-4 px-4 py-4 border-b border-border last:border-0
        transition-colors group
        ${user.leetcodeUsername ? 'cursor-pointer hover:bg-card-hover' : 'cursor-default'}
        ${isCurrentUser ? 'bg-leetcode-yellow/20' : ''}
        ${isFiltered ? 'grid-cols-[...]' : 'grid-cols-[...]'}`}
    >
      {/* Rank */}
      <div className="flex items-center">{getRankDisplay(user.rank)}</div>

      {/* User */}
      <div className="flex items-center gap-3 min-w-0">
        {user.avatar ? (
          <img src={user.avatar} alt={user.displayName} className="w-8 h-8 rounded-full" />
        ) : (
          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
            {user.displayName[0]}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium truncate">{user.displayName}</p>
          {user.leetcodeUsername && (
            <p className="text-xs text-muted-foreground truncate">@{user.leetcodeUsername}</p>
          )}
        </div>
        {user.leetcodeUsername && (
          <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100" />
        )}
      </div>

      {/* University (with logo) */}
      {!isFiltered && (
        <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground truncate">
          {user.universityLogo && (
            <img src={user.universityLogo} alt="" className="w-6 h-6 object-contain" />
          )}
          <span>{user.university}</span>
        </div>
      )}

      {/* Stats columns */}
      <div className="flex items-center justify-end font-medium">{user.totalSolved}</div>
      <div className="hidden sm:flex items-center justify-end text-muted-foreground">
        {user.solvedLast30}
      </div>
      <div className="flex items-center justify-end gap-1 text-primary font-medium">
        {user.currentStreak}
      </div>
      <div className="hidden sm:flex items-center justify-end text-muted-foreground">
        {user.longestStreak}
      </div>
    </div>
  );

  return (
    <AppLayout isLoggedIn user={user}>
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold">leaderboard</h1>
        <p className="text-sm text-muted-foreground">verified LeetCode students only</p>
      </div>

      {/* Controls: Sort, Filter, Search */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          {/* Sort & Filter (left side) */}
          <div className="flex items-center gap-4">
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="currentStreak">Current streak</SelectItem>
                <SelectItem value="totalSolved">Total solved</SelectItem>
                <SelectItem value="solvedLast30">Solved this month</SelectItem>
                <SelectItem value="longestStreak">Longest streak</SelectItem>
              </SelectContent>
            </Select>

            <Select value={universityFilter} onValueChange={setUniversityFilter}>
              <SelectTrigger className="w-[220px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All universities</SelectItem>
                <SelectItem value="ualberta">University of Alberta</SelectItem>
                <SelectItem value="ucalgary">University of Calgary</SelectItem>
                <SelectItem value="uwaterloo">University of Waterloo</SelectItem>
                <SelectItem value="utoronto">University of Toronto</SelectItem>
                <SelectItem value="ubc">University of British Columbia</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Search (right side) */}
          <div className="relative">
            <Input
              type="text"
              placeholder="Search by name or username..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-[250px]"
            />
            {searchResults.length > 0 && (
              <div className="absolute top-full mt-1 w-full bg-popover border rounded-md shadow-lg z-50">
                {searchResults.map(user => (
                  <div
                    key={user.uid}
                    onClick={() => handleSearchSelect(user)}
                    className="px-3 py-2 hover:bg-accent cursor-pointer flex items-center gap-2"
                  >
                    <span className="text-xs text-muted-foreground">#{user.rank}</span>
                    <span className="font-medium">{user.displayName}</span>
                    {user.leetcodeUsername && (
                      <span className="text-xs text-muted-foreground">@{user.leetcodeUsername}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="max-w-5xl mx-auto px-4 pb-8">
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          {/* Table Header */}
          <div className="grid gap-4 px-4 py-3 bg-background-secondary border-b text-sm font-medium text-muted-foreground">
            <div>Rank</div>
            <div>User</div>
            {!isFiltered && <div>University</div>}
            <div className="text-right">Total Solved</div>
            <div className="text-right">Solved This Month</div>
            <div className="text-right">🔥</div>
            <div className="text-right">Longest 🔥</div>
          </div>

          {/* Table Body */}
          {paginatedData.map(user => renderRow(user, user.uid === currentUserData?.uid))}

          {/* Pinned user row (if not in top N) */}
          {currentUserData && !isCurrentUserInTopN && (
            <>
              <div className="px-4 py-3 text-center text-sm text-muted-foreground border-b">
                ... {currentUserData.rank - USERS_PER_PAGE - 1} users between ranks {USERS_PER_PAGE + 1} and {currentUserData.rank - 1} ...
              </div>
              {renderRow(currentUserData, true)}
            </>
          )}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-center gap-2 mt-6">
          <Button
            variant="outline"
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(page => {
                // Show first, last, current, and 2 pages around current
                return page === 1 || page === totalPages ||
                  Math.abs(page - currentPage) <= 2;
              })
              .map((page, idx, arr) => (
                <>
                  {idx > 0 && arr[idx - 1] !== page - 1 && <span>...</span>}
                  <Button
                    key={page}
                    variant={page === currentPage ? 'default' : 'outline'}
                    onClick={() => setCurrentPage(page)}
                  >
                    {page}
                  </Button>
                </>
              ))}
          </div>

          <Button
            variant="outline"
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </AppLayout>
  );
};
```

---

## Security & Privacy

### Firestore Security Rules

**Add to `firebase-functions/firestore.rules`:**

```javascript
// leaderboardCache collection - read-only for authenticated users
match /leaderboardCache/{cacheDoc} {
  allow read: if request.auth != null;
  allow write: if false; // Only Cloud Functions
}
```

### Privacy Controls

**Two visibility flags:**

1. **`publicProfile`** (in `users` collection)
   - Controls appearance on landing page public leaderboard (future feature)
   - Does NOT affect main portal leaderboard
   - All verified users appear on main portal regardless of this setting

2. **`leetcodeProfilePublic`** (in `users` collection)
   - Controls whether LeetCode username is shown and clickable
   - If `false`: Username hidden, row not clickable, no link to LeetCode profile
   - If `true`: Username shown as subtext, row clickable, opens LeetCode profile

**Implementation in cache:**
```typescript
// In rebuildLeaderboardCache
rankedUsers.push({
  ...user,
  leetcodeUsername: user.leetcodeProfilePublic ? user.username : null,
});
```

---

## Error Handling

### Backend Error Scenarios

**1. Render API Rate Limiting:**
- Detect 429 response
- Wait 5 seconds, retry once
- If still fails, log error and skip user
- Don't stop batch processing

**2. Individual User API 404:**
- Log warning: "User not found on LeetCode"
- Skip user, don't update their data
- Continue batch

**3. Firestore Write Failures:**
- Retry up to 3 times with exponential backoff
- If still fails, log error and continue
- Don't fail entire batch

**4. Zero Verified Users:**
- Write empty arrays to cache documents
- Frontend shows: "No verified users yet. Be the first!"

---

### Frontend Error Scenarios

**1. Cache Document Not Found:**
- Show error message: "Leaderboard data unavailable. Please try again later."
- Log error to console
- Provide retry button

**2. Empty Filtered Results:**
- Show: "No verified users found for this university."

**3. No Search Results:**
- Show: "No users found matching your search."

**4. User Not Logged In:**
- Show leaderboard normally
- No pinned row
- No yellow highlights

**5. User Not Verified:**
- Show leaderboard normally
- No pinned row
- Show banner: "Verify your LeetCode account to appear on the leaderboard"

---

## Testing Strategy

### Manual Testing Checklist

**Backend:**
- [ ] Manually trigger `refreshLeaderboardData` via Firebase Console
- [ ] Verify batching works (check logs for batch timestamps)
- [ ] Verify `leaderboardCache` documents created with correct structure
- [ ] Test with user who has `leetcodeProfilePublic: false`
- [ ] Test tie-breaking (two users with same streak)
- [ ] Test with zero verified users

**Frontend:**
- [ ] Leaderboard loads and displays top 50 users
- [ ] Sort dropdown changes data correctly
- [ ] University filter works (client-side)
- [ ] University logos display at 24px × 24px
- [ ] Pagination shows correct users per page
- [ ] Current user pinned row appears when outside top 50
- [ ] Separator row shows correct user count
- [ ] Search autocomplete shows max 10 results
- [ ] Clicking search result navigates to correct page
- [ ] LeetCode username hidden when `leetcodeProfilePublic: false`
- [ ] Row not clickable when username hidden
- [ ] Yellow highlight on current user row

### Emulator Testing

**Setup:**
1. Use seed script (from separate issue) to populate 100 users
2. Manually call `rebuildLeaderboardCache` function
3. Test frontend against emulator data

---

## Future Considerations

### Landing Page Leaderboard (Separate Issue)

**When implementing:**
- Use `public-*` cache documents from `leaderboardCache`
- Filter by `publicProfile: true`
- Simpler UI (no pagination, just top 10-20)
- No search or advanced filtering

### Performance Optimizations

**If user count exceeds 5000:**
- Consider splitting cache by university (8 docs × 5 unis = 40 docs)
- Or implement Firestore pagination with `.startAfter()` cursors
- Or move to Cloud Storage for large JSON files

### Analytics

**Future tracking:**
- Track which sort options are most popular
- Track university filter usage
- Track search usage patterns

---

## Implementation Checklist

### Backend Tasks
- [ ] Create `refreshLeaderboardData` Cloud Function
- [ ] Create `rebuildLeaderboardCache` Cloud Function
- [ ] Add helper functions: `computeSolvedLast30Days`, `computeLongestStreak`
- [ ] Deploy Cloud Scheduler trigger (cron: `0 * * * *`)
- [ ] Test batch processing with emulator
- [ ] Add error handling and retry logic
- [ ] Deploy to production

### Frontend Tasks
- [ ] Update `Leaderboard.tsx` to read from cache
- [ ] Implement client-side university filtering
- [ ] Add university logos (resize to 24px × 24px)
- [ ] Implement pagination (50 per page)
- [ ] Implement search with autocomplete
- [ ] Add pinned current user row logic
- [ ] Add separator row when user outside top 50
- [ ] Update column headers ("Total Solved", "Solved This Month", etc.)
- [ ] Style current user row with yellow/amber background
- [ ] Test all edge cases

### Infrastructure Tasks
- [ ] Add Firestore security rules for `leaderboardCache`
- [ ] Deploy security rules to production
- [ ] Set up Cloud Scheduler in Firebase Console
- [ ] Configure environment variables for Render API

---

## Success Criteria

- [ ] Leaderboard displays all verified users with real data from Firestore
- [ ] Hourly refresh updates all users' data via batch processing
- [ ] Cache rebuild completes successfully and creates 8 documents
- [ ] Frontend reads from cache with single Firestore query
- [ ] Sorting works for all 4 metrics (currentStreak, totalSolved, solvedLast30, longestStreak)
- [ ] University filter works with logos displayed correctly
- [ ] Pagination shows 50 users per page
- [ ] Current user pinned row appears when outside top 50
- [ ] Search autocomplete finds users by name or username
- [ ] LeetCode username hidden when `leetcodeProfilePublic: false`
- [ ] Row clickability respects privacy settings
- [ ] No Firestore read/write quota issues
- [ ] No console errors during normal operation
