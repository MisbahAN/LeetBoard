# Leaderboard Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement a fully functional leaderboard page with real Firestore data, hourly batch refresh, pagination, search, and university filtering.

**Architecture:** Cache-based system where Cloud Functions pre-compute sorted leaderboard views in `leaderboardCache` collection. Hourly batch refresh updates all verified users. Frontend reads from cache for instant performance.

**Tech Stack:** Firebase Cloud Functions (Node.js v2), Cloud Scheduler, Firestore, React 18, TypeScript, Tailwind CSS, shadcn/ui

---

## Task 1: Create helper utilities for leaderboard caching

**Files:**
- Create: `firebase-functions/functions/src/leaderboard/utils.ts`

**Step 1: Create leaderboard utilities file**

Create `firebase-functions/functions/src/leaderboard/utils.ts`:

```typescript
/**
 * Utility functions for leaderboard caching and sorting
 */

export type SortMetric = 'currentStreak' | 'totalSolved' | 'solvedLast30' | 'longestStreak';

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
}

export const UNIVERSITY_LOGOS: Record<string, string> = {
  'University of Alberta': '/university-logos/ualberta.png',
  'University of Calgary': '/university-logos/ucalgary.jpeg',
  'University of Waterloo': '/university-logos/uwaterloo.webp',
  'University of Toronto': '/university-logos/utoronto.png',
  'University of British Columbia': '/university-logos/ubc.png',
  'York University': '/university-logos/yorku.png',
  'Simon Fraser University': '/university-logos/sfu.png',
  'University of Ottawa': '/university-logos/uottawa.png',
};

/**
 * Utility to split array into chunks
 */
export function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

/**
 * Utility to sleep for specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Build sorted leaderboard from users array
 * Assigns ranks with tie-breaking (same metric = same rank)
 */
export function buildSortedLeaderboard(
  users: any[],
  metric: SortMetric
): LeaderboardUser[] {
  // Sort by metric (descending), then by displayName (ascending) for ties
  const sorted = users.sort((a, b) => {
    const metricDiff = (b[metric] || 0) - (a[metric] || 0);
    if (metricDiff !== 0) return metricDiff;
    return (a.displayName || '').localeCompare(b.displayName || '');
  });

  // Assign ranks (ties get same rank, next rank skips)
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
```

**Step 2: Commit utilities**

```bash
git add firebase-functions/functions/src/leaderboard/utils.ts
git commit -m "feat(leaderboard): add utility functions for caching and sorting"
```

---

## Task 2: Create rebuildLeaderboardCache Cloud Function

**Files:**
- Create: `firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts`

**Step 1: Create rebuildLeaderboardCache function**

Create `firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts`:

```typescript
import {onCall} from "firebase-functions/v2/https";
import {HttpsError} from "firebase-functions/v2/https";
import {logger} from "firebase-functions/logger";
import * as admin from "firebase-admin";
import {getFirestore} from "firebase-admin/firestore";
import {
  buildSortedLeaderboard,
  SortMetric,
  LeaderboardUser,
} from "./utils";

const db = getFirestore();

/**
 * Rebuild leaderboard cache from leaderboards collection
 * Creates 8 cache documents (4 sort metrics × 2 visibility levels)
 * Can be called manually or triggered after batch refresh
 */
export const rebuildLeaderboardCache = onCall(
  {region: "us-central1", timeoutSeconds: 300},
  async (request) => {
    logger.info("Starting leaderboard cache rebuild");

    // 1. Read ALL users from leaderboards collection
    const leaderboardsSnapshot = await db.collection("leaderboards").get();

    const allUsers = leaderboardsSnapshot.docs.map(doc => ({
      uid: doc.id,
      ...doc.data(),
    }));

    logger.info(`Found ${allUsers.length} users in leaderboards collection`);

    const sortMetrics: SortMetric[] = [
      'currentStreak',
      'totalSolved',
      'solvedLast30',
      'longestStreak'
    ];

    const cacheWrites: Promise<any>[] = [];

    // 2. For each sort metric, build main and public caches
    for (const metric of sortMetrics) {
      // Build main leaderboard (all verified users)
      const mainUsers = buildSortedLeaderboard(allUsers, metric);

      cacheWrites.push(
        db.collection("leaderboardCache").doc(`main-${metric}`).set({
          users: mainUsers,
          lastUpdated: admin.firestore.Timestamp.now(),
          totalUsers: mainUsers.length,
        })
      );

      // Build public leaderboard (only publicProfile: true)
      const publicUsersData = allUsers.filter(u => u.publicProfile === true);
      const publicUsers = buildSortedLeaderboard(publicUsersData, metric);

      cacheWrites.push(
        db.collection("leaderboardCache").doc(`public-${metric}`).set({
          users: publicUsers,
          lastUpdated: admin.firestore.Timestamp.now(),
          totalUsers: publicUsers.length,
        })
      );
    }

    // Write all cache documents in parallel
    await Promise.all(cacheWrites);

    logger.info(
      `Rebuilt leaderboard cache for ${allUsers.length} users (8 documents created)`
    );

    return {
      success: true,
      totalUsers: allUsers.length,
      cacheDocuments: sortMetrics.length * 2,
    };
  }
);
```

**Step 2: Export rebuildLeaderboardCache in index.ts**

Modify `firebase-functions/functions/src/index.ts` at the end of the file:

Add this line at the very end:

```typescript
export {rebuildLeaderboardCache} from "./leaderboard/rebuildLeaderboardCache";
```

**Step 3: Build and test manually**

Run from `firebase-functions/functions/`:

```bash
npm run build
```

Expected: No TypeScript errors

**Step 4: Commit rebuildLeaderboardCache**

```bash
git add firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts firebase-functions/functions/src/index.ts
git commit -m "feat(leaderboard): add rebuildLeaderboardCache Cloud Function"
```

---

## Task 3: Create refreshLeaderboardData scheduled function

**Files:**
- Create: `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts`

**Step 1: Create refreshLeaderboardData function**

Create `firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts`:

```typescript
import {onSchedule} from "firebase-functions/v2/scheduler";
import {logger} from "firebase-functions/logger";
import {getFirestore, FieldValue} from "firebase-admin/firestore";
import {chunkArray, sleep} from "./utils";
import axios from "axios";

const db = getFirestore();

const DEFAULT_API_BASE_URL = "https://leetboard-ccvm.onrender.com";
const API_BASE_URL = (process.env.LEETBOARD_API_BASE_URL ?? DEFAULT_API_BASE_URL)
  .replace(/\/+$/, "");
const API_KEY = process.env.LEETBOARD_API_KEY;

interface User {
  uid: string;
  leetcodeUsername: string;
}

interface RenderProfileSummary {
  username: string;
  name?: string;
  avatar?: string;
  [key: string]: any;
}

interface RenderProfileStats {
  totalSolved?: number;
  easySolved?: number;
  mediumSolved?: number;
  hardSolved?: number;
  [key: string]: any;
}

interface RenderCalendarResponse {
  activeYears?: number[];
  streak?: number;
  totalActiveDays?: number;
  dccBadges?: Array<Record<string, unknown>>;
  submissionCalendar?: string;
  [key: string]: any;
}

interface RenderBadgesResponse {
  badgesCount?: number;
  badges?: Array<Record<string, unknown>>;
  upcomingBadges?: Array<Record<string, unknown>>;
  activeBadge?: Record<string, unknown> | null;
}

type SubmissionCalendarMap = Record<string, number>;

/**
 * Scheduled function that runs every hour
 * Refreshes all verified users' LeetCode data in batches
 */
export const refreshLeaderboardData = onSchedule(
  {
    schedule: "0 * * * *", // Every hour at :00
    timeZone: "America/Edmonton",
    region: "us-central1",
    timeoutSeconds: 540,
    memory: "512MiB",
    secrets: ["LEETBOARD_API_KEY"],
  },
  async (event) => {
    logger.info("Starting hourly leaderboard refresh");

    // 1. Get all verified users
    const usersSnapshot = await db
      .collection("users")
      .where("leetcodeVerified", "==", true)
      .get();

    const users: User[] = usersSnapshot.docs.map(doc => ({
      uid: doc.id,
      leetcodeUsername: doc.data().leetcodeUsername,
    }));

    logger.info(`Found ${users.length} verified users to refresh`);

    if (users.length === 0) {
      logger.info("No verified users found, skipping refresh");
      return;
    }

    // 2. Split into batches of 50
    const batches = chunkArray(users, 50);
    logger.info(`Processing ${batches.length} batches (50 users each)`);

    // 3. Process each batch with 1-minute delay
    for (let i = 0; i < batches.length; i++) {
      logger.info(`Processing batch ${i + 1}/${batches.length}`);
      await processBatch(batches[i]);

      if (i < batches.length - 1) {
        logger.info("Waiting 60 seconds before next batch");
        await sleep(60000); // 1 minute delay
      }
    }

    logger.info("All batches complete, triggering cache rebuild");

    // 4. Rebuild cache after all batches complete
    // Import and call rebuildLeaderboardCache
    const {rebuildLeaderboardCache} = await import("./rebuildLeaderboardCache");

    try {
      await rebuildLeaderboardCache.run({data: {}, auth: undefined as any});
      logger.info("Cache rebuild complete");
    } catch (error) {
      logger.error("Cache rebuild failed", {error});
    }

    logger.info(`Hourly refresh complete: ${users.length} users refreshed`);
  }
);

async function processBatch(users: User[]) {
  const promises = users.map(user => refreshUserData(user));

  // Process batch in parallel (50 concurrent API calls)
  const results = await Promise.allSettled(promises);

  // Log failures but don't throw
  results.forEach((result, idx) => {
    if (result.status === "rejected") {
      logger.error(`Failed to refresh user ${users[idx].uid}:`, result.reason);
    }
  });
}

async function refreshUserData(user: User) {
  const {uid, leetcodeUsername} = user;

  try {
    if (!API_BASE_URL || !API_KEY) {
      throw new Error("Render API not configured");
    }

    // Call Render API
    const [profileRes, calendarRes, badgesRes] = await Promise.all([
      axios.get(`${API_BASE_URL}/${leetcodeUsername}/profile`, {
        headers: {"x-api-key": API_KEY},
      }),
      axios.get(
        `${API_BASE_URL}/${leetcodeUsername}/calendar?year=${new Date().getFullYear()}`,
        {headers: {"x-api-key": API_KEY}}
      ),
      axios.get(`${API_BASE_URL}/${leetcodeUsername}/badges`, {
        headers: {"x-api-key": API_KEY},
      }),
    ]);

    const now = new Date();
    const parsedCalendar = parseSubmissionCalendar(calendarRes.data.submissionCalendar);

    // Compute aggregates
    const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
    const computedCurrentStreak = typeof calendarRes.data.streak === "number"
      ? calendarRes.data.streak
      : computeCurrentStreak(parsedCalendar);
    const longestStreak = computeLongestStreak(parsedCalendar);

    // Get user data for graduation year and program
    const userDoc = await db.collection("users").doc(uid).get();
    const userData = userDoc.data();

    // Prepare documents
    const leaderboardDoc = {
      uid,
      username: leetcodeUsername,
      displayName: profileRes.data.name ?? profileRes.data.username ?? leetcodeUsername,
      avatar: profileRes.data.avatar ?? null,
      university: userData?.university ?? null,
      totalSolved: profileRes.data.totalSolved ?? 0,
      solvedLast30,
      currentStreak: computedCurrentStreak,
      longestStreak,
      graduationYear: userData?.graduationYear ?? null,
      program: userData?.program ?? null,
      publicProfile: userData?.publicProfile ?? false,
      leetcodeProfilePublic: userData?.leetcodeProfilePublic ?? false,
      lastUpdatedAt: now,
    };

    // Write to Firestore (leaderboards collection only for now)
    await db
      .collection("leaderboards")
      .doc(leetcodeUsername)
      .set(leaderboardDoc, {merge: true});

    logger.info(`Refreshed user ${uid} (${leetcodeUsername})`);
  } catch (error) {
    // Retry logic for rate limiting
    if (axios.isAxiosError(error) && error.response?.status === 429) {
      logger.warn(`Rate limited for ${leetcodeUsername}, waiting 5 seconds`);
      await sleep(5000);
      return refreshUserData(user); // Retry once
    }
    throw error;
  }
}

function parseSubmissionCalendar(raw: string | SubmissionCalendarMap | null): SubmissionCalendarMap {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as SubmissionCalendarMap;
    } catch {
      return {};
    }
  }
  return raw;
}

function computeSolvedWithinDays(calendar: SubmissionCalendarMap, days: number): number {
  if (days <= 0) return 0;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const cutoff = nowSeconds - days * 24 * 60 * 60;
  let total = 0;
  for (const [timestamp, submissions] of Object.entries(calendar)) {
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || ts < cutoff) continue;
    total += submissions;
  }
  return total;
}

function computeCurrentStreak(calendar: SubmissionCalendarMap): number {
  const activeDays = buildActiveDaySet(calendar);
  const todayDay = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  let streak = 0;
  for (let day = todayDay; activeDays.has(day); day -= 1) {
    streak += 1;
  }
  return streak;
}

function computeLongestStreak(calendar: SubmissionCalendarMap): number {
  const activeDays = Array.from(buildActiveDaySet(calendar)).sort((a, b) => a - b);
  if (activeDays.length === 0) return 0;
  let longest = 1;
  let current = 1;
  for (let i = 1; i < activeDays.length; i += 1) {
    if (activeDays[i] === activeDays[i - 1] + 1) {
      current += 1;
    } else {
      current = 1;
    }
    longest = Math.max(longest, current);
  }
  return longest;
}

function buildActiveDaySet(calendar: SubmissionCalendarMap): Set<number> {
  const days = new Set<number>();
  for (const [timestamp, submissions] of Object.entries(calendar)) {
    if (submissions <= 0) continue;
    const ts = Number(timestamp);
    if (!Number.isFinite(ts)) continue;
    const dayNumber = Math.floor(ts / (24 * 60 * 60));
    days.add(dayNumber);
  }
  return days;
}
```

**Step 2: Export refreshLeaderboardData in index.ts**

Modify `firebase-functions/functions/src/index.ts` at the end:

Add this line:

```typescript
export {refreshLeaderboardData} from "./leaderboard/refreshLeaderboardData";
```

**Step 3: Build and check for errors**

Run from `firebase-functions/functions/`:

```bash
npm run build
```

Expected: No TypeScript errors

**Step 4: Commit refreshLeaderboardData**

```bash
git add firebase-functions/functions/src/leaderboard/refreshLeaderboardData.ts firebase-functions/functions/src/index.ts
git commit -m "feat(leaderboard): add hourly scheduled refresh function"
```

---

## Task 4: Add Firestore security rules for leaderboardCache

**Files:**
- Modify: `firebase-functions/firestore.rules`

**Step 1: Check current rules file**

Read `firebase-functions/firestore.rules` to find where to add new rules

**Step 2: Add leaderboardCache rules**

Add this match block inside the `match /databases/{database}/documents` section:

```
// leaderboardCache collection - read-only for authenticated users
match /leaderboardCache/{cacheDoc} {
  allow read: if request.auth != null;
  allow write: if false; // Only Cloud Functions
}
```

**Step 3: Commit security rules**

```bash
git add firebase-functions/firestore.rules
git commit -m "feat(leaderboard): add Firestore security rules for cache"
```

---

## Task 5: Update frontend Leaderboard page - Part 1 (Data fetching & state)

**Files:**
- Modify: `frontend/src/pages/Leaderboard.tsx:1-369`

**Step 1: Update imports and types**

Replace lines 1-12 with:

```typescript
import { useState, useMemo, useEffect } from "react";
import { ExternalLink, Flame, Trophy, Search } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import AppLayout from "@/components/layout/AppLayout";

type SortOption = "currentStreak" | "totalSolved" | "solvedLast30" | "longestStreak";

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
}
```

**Step 2: Update component state**

Replace lines 30-153 (everything from mock data to the start of Leaderboard component) with:

```typescript
const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "currentStreak", label: "Current streak" },
  { value: "totalSolved", label: "Total solved" },
  { value: "solvedLast30", label: "Solved this month" },
  { value: "longestStreak", label: "Longest streak" },
];

const UNIVERSITIES = [
  { value: "all", label: "All universities" },
  { value: "University of Alberta", label: "University of Alberta" },
  { value: "University of Calgary", label: "University of Calgary" },
  { value: "University of Waterloo", label: "University of Waterloo" },
  { value: "University of Toronto", label: "University of Toronto" },
  { value: "University of British Columbia", label: "University of British Columbia" },
];

const USERS_PER_PAGE = 50;

const Leaderboard = () => {
  const { user } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>("currentStreak");
  const [universityFilter, setUniversityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch leaderboard data on mount or sort change
  useEffect(() => {
    fetchLeaderboardData();
  }, [sortBy]);

  async function fetchLeaderboardData() {
    setLoading(true);
    setError(null);

    try {
      const cacheDoc = await getDoc(
        doc(db, "leaderboardCache", `main-${sortBy}`)
      );

      if (cacheDoc.exists()) {
        const data = cacheDoc.data();
        setLeaderboardData(data.users || []);
      } else {
        setError("Leaderboard data not available. Please try again later.");
      }
    } catch (err) {
      console.error("Error fetching leaderboard:", err);
      setError("Failed to load leaderboard. Please try again later.");
    } finally {
      setLoading(false);
    }
  }
```

**Step 3: Commit data fetching changes**

```bash
git add frontend/src/pages/Leaderboard.tsx
git commit -m "feat(leaderboard): add Firestore data fetching and state management"
```

---

## Task 6: Update frontend Leaderboard page - Part 2 (Filtering & pagination)

**Files:**
- Modify: `frontend/src/pages/Leaderboard.tsx:150-369`

**Step 1: Add filtering and pagination logic**

After the `fetchLeaderboardData` function, add:

```typescript
  // Client-side university filtering
  const filteredData = useMemo(() => {
    let filtered = [...leaderboardData];

    // Apply university filter
    if (universityFilter !== "all") {
      filtered = filtered.filter(u => u.university === universityFilter);

      // Recalculate ranks for filtered data
      let currentRank = 1;
      filtered = filtered.map((user, index) => {
        if (index > 0 && user.currentStreak !== filtered[index - 1].currentStreak) {
          currentRank = index + 1;
        }
        return { ...user, rank: currentRank };
      });
    }

    // Reset to page 1 when filter changes
    if (currentPage > 1 && filtered.length <= USERS_PER_PAGE) {
      setCurrentPage(1);
    }

    return filtered;
  }, [leaderboardData, universityFilter]);

  // Search autocomplete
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

  // Pagination
  const totalPages = Math.ceil(filteredData.length / USERS_PER_PAGE);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * USERS_PER_PAGE;
    return filteredData.slice(start, start + USERS_PER_PAGE);
  }, [filteredData, currentPage]);

  // Current user detection
  const currentUserData = useMemo(() => {
    if (!user) return null;
    return filteredData.find(u => u.uid === user.uid);
  }, [filteredData, user]);

  const isCurrentUserInTopN = currentUserData && currentUserData.rank <= USERS_PER_PAGE;
  const isCurrentUserOnCurrentPage = paginatedData.some(u => u.uid === user?.uid);
```

**Step 2: Commit filtering and pagination**

```bash
git add frontend/src/pages/Leaderboard.tsx
git commit -m "feat(leaderboard): add filtering, pagination, and search logic"
```

---

## Task 7: Update frontend Leaderboard page - Part 3 (UI & render)

**Files:**
- Modify: `frontend/src/pages/Leaderboard.tsx:184-369`

**Step 1: Add helper functions for UI**

After the `isCurrentUserOnCurrentPage` calculation, add:

```typescript
  const handleRowClick = (leetcodeUsername: string | null) => {
    if (leetcodeUsername) {
      window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
    }
  };

  const handleSearchSelect = (selectedUser: LeaderboardUser) => {
    const pageNumber = Math.ceil(selectedUser.rank / USERS_PER_PAGE);
    setCurrentPage(pageNumber);
    setSearchQuery("");

    // Scroll to user row after page loads
    setTimeout(() => {
      const element = document.getElementById(`user-${selectedUser.uid}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        element.classList.add("animate-pulse");
        setTimeout(() => element.classList.remove("animate-pulse"), 2000);
      }
    }, 100);
  };

  const getRankDisplay = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
          <Trophy className="w-4 h-4 text-primary" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
          <Trophy className="w-4 h-4 text-muted-foreground" />
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-8 h-8 rounded-full bg-medium/20 flex items-center justify-center">
          <Trophy className="w-4 h-4 text-medium" />
        </div>
      );
    }
    return (
      <div className="w-8 h-8 flex items-center justify-center text-muted-foreground">
        {rank}
      </div>
    );
  };

  const isFiltered = universityFilter !== "all";
```

**Step 2: Update renderRow function**

Replace the old `handleRowClick` and add the new `renderRow`:

```typescript
  const renderRow = (leaderboardUser: LeaderboardUser, isCurrentUser: boolean) => {
    const isClickable = leaderboardUser.leetcodeUsername !== null;

    return (
      <div
        id={`user-${leaderboardUser.uid}`}
        key={leaderboardUser.uid}
        onClick={() => handleRowClick(leaderboardUser.leetcodeUsername)}
        className={`grid gap-4 px-4 py-4 border-b border-border last:border-0
          transition-colors group
          ${isClickable ? 'cursor-pointer hover:bg-card-hover' : 'cursor-default'}
          ${isCurrentUser ? 'bg-primary/10 border-l-4 border-l-primary' : ''}
          ${isFiltered
            ? 'grid-cols-[48px_1fr_80px_80px_80px_80px]'
            : 'grid-cols-[48px_1fr_minmax(120px,1fr)_80px_80px_80px_80px]'
          }`}
      >
        {/* Rank */}
        <div className="flex items-center">
          {getRankDisplay(leaderboardUser.rank)}
        </div>

        {/* User */}
        <div className="flex items-center gap-3 min-w-0">
          {leaderboardUser.avatar ? (
            <img
              src={leaderboardUser.avatar}
              alt={leaderboardUser.displayName}
              className="w-8 h-8 rounded-full flex-shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
              {leaderboardUser.displayName[0]}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium truncate group-hover:text-primary transition-colors">
              {leaderboardUser.displayName}
            </p>
            {leaderboardUser.leetcodeUsername && (
              <p className="text-xs text-muted-foreground truncate">
                @{leaderboardUser.leetcodeUsername}
              </p>
            )}
          </div>
          {isClickable && (
            <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
          )}
        </div>

        {/* University (only in global view) */}
        {!isFiltered && (
          <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground truncate">
            {leaderboardUser.universityLogo && (
              <img
                src={leaderboardUser.universityLogo}
                alt=""
                className="w-6 h-6 object-contain flex-shrink-0"
              />
            )}
            <span className="truncate">{leaderboardUser.university}</span>
          </div>
        )}

        {/* Total Solved */}
        <div className="flex items-center justify-end font-medium">
          {leaderboardUser.totalSolved}
        </div>

        {/* Solved This Month */}
        <div className="hidden sm:flex items-center justify-end text-muted-foreground">
          {leaderboardUser.solvedLast30}
        </div>

        {/* Current Streak */}
        <div className="flex items-center justify-end gap-1 text-primary font-medium">
          {leaderboardUser.currentStreak}
        </div>

        {/* Longest Streak */}
        <div className="hidden sm:flex items-center justify-end text-muted-foreground">
          {leaderboardUser.longestStreak}
        </div>
      </div>
    );
  };
```

**Step 3: Commit renderRow function**

```bash
git add frontend/src/pages/Leaderboard.tsx
git commit -m "feat(leaderboard): add row rendering with conditional clickability"
```

---

## Task 8: Update frontend Leaderboard page - Part 4 (Complete JSX)

**Files:**
- Modify: `frontend/src/pages/Leaderboard.tsx:217-369`

**Step 1: Replace entire return statement**

Replace the entire `return` statement with:

```typescript
  if (loading) {
    return (
      <AppLayout isLoggedIn={!!user} user={user}>
        <div className="max-w-5xl mx-auto px-4 py-16 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground mt-4">Loading leaderboard...</p>
        </div>
      </AppLayout>
    );
  }

  if (error) {
    return (
      <AppLayout isLoggedIn={!!user} user={user}>
        <div className="max-w-5xl mx-auto px-4 py-16 text-center">
          <p className="text-destructive mb-4">{error}</p>
          <Button onClick={fetchLeaderboardData}>Retry</Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout isLoggedIn={!!user} user={user}>
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold">leaderboard</h1>
        <p className="text-sm text-muted-foreground">
          verified LeetCode students only
        </p>
      </div>

      {/* Controls */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          {/* Sort & Filter */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Sort by:</span>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
              <SelectTrigger className="w-[180px] bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border z-50">
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <span className="text-sm text-muted-foreground ml-4">Filter:</span>
            <Select value={universityFilter} onValueChange={setUniversityFilter}>
              <SelectTrigger className="w-[220px] bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border z-50">
                {UNIVERSITIES.map((uni) => (
                  <SelectItem key={uni.value} value={uni.value}>
                    {uni.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Search */}
          <div className="relative">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search by name or username..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-[250px] pl-9"
              />
            </div>
            {searchResults.length > 0 && (
              <div className="absolute top-full mt-1 w-full bg-popover border rounded-md shadow-lg z-50 max-h-[300px] overflow-y-auto">
                {searchResults.map(searchUser => (
                  <div
                    key={searchUser.uid}
                    onClick={() => handleSearchSelect(searchUser)}
                    className="px-3 py-2 hover:bg-accent cursor-pointer flex items-center gap-2 border-b last:border-0"
                  >
                    <span className="text-xs text-muted-foreground">#{searchUser.rank}</span>
                    <span className="font-medium flex-1">{searchUser.displayName}</span>
                    {searchUser.leetcodeUsername && (
                      <span className="text-xs text-muted-foreground">
                        @{searchUser.leetcodeUsername}
                      </span>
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
          <div
            className={`grid gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground ${
              isFiltered
                ? "grid-cols-[48px_1fr_80px_80px_80px_80px]"
                : "grid-cols-[48px_1fr_minmax(120px,1fr)_80px_80px_80px_80px]"
            }`}
          >
            <div>Rank</div>
            <div>User</div>
            {!isFiltered && <div className="hidden md:block">University</div>}
            <div className="text-right">Total Solved</div>
            <div className="text-right hidden sm:block">Solved This Month</div>
            <div className="text-right">
              <Flame className="w-4 h-4 inline" />
            </div>
            <div className="text-right hidden sm:block">Longest <Flame className="w-4 h-4 inline" /></div>
          </div>

          {/* Table Body */}
          {paginatedData.length === 0 ? (
            <div className="px-4 py-12 text-center text-muted-foreground">
              {universityFilter !== "all"
                ? "No verified users found for this university."
                : "No verified users yet. Be the first!"}
            </div>
          ) : (
            <>
              {paginatedData.map((leaderboardUser) =>
                renderRow(leaderboardUser, leaderboardUser.uid === user?.uid)
              )}

              {/* Pinned user row (if not in top N and not on current page) */}
              {currentUserData && !isCurrentUserInTopN && currentPage === 1 && !isCurrentUserOnCurrentPage && (
                <>
                  <div className="px-4 py-3 text-center text-sm text-muted-foreground border-b">
                    ... {currentUserData.rank - USERS_PER_PAGE - 1} users between ranks{" "}
                    {USERS_PER_PAGE + 1} and {currentUserData.rank - 1} ...
                  </div>
                  {renderRow(currentUserData, true)}
                </>
              )}
            </>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-6">
            <Button
              variant="outline"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((page) => {
                  // Show first, last, current, and 2 pages around current
                  return (
                    page === 1 ||
                    page === totalPages ||
                    Math.abs(page - currentPage) <= 2
                  );
                })
                .map((page, idx, arr) => (
                  <div key={page} className="flex items-center gap-1">
                    {idx > 0 && arr[idx - 1] !== page - 1 && (
                      <span className="text-muted-foreground px-2">...</span>
                    )}
                    <Button
                      variant={page === currentPage ? "default" : "outline"}
                      onClick={() => setCurrentPage(page)}
                      className="w-10"
                    >
                      {page}
                    </Button>
                  </div>
                ))}
            </div>

            <Button
              variant="outline"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Leaderboard;
```

**Step 2: Commit complete UI**

```bash
git add frontend/src/pages/Leaderboard.tsx
git commit -m "feat(leaderboard): complete UI with search, pagination, and pinned user row"
```

---

## Task 9: Test leaderboard locally with emulator

**Step 1: Start Firebase emulators**

Run from `firebase-functions/`:

```bash
firebase emulators:start
```

Expected: All emulators running (Functions, Firestore, Auth)

**Step 2: Manually call rebuildLeaderboardCache**

In Firebase Emulator UI (http://localhost:4000), go to Functions tab and manually trigger `rebuildLeaderboardCache`

Expected: Success response, check Firestore for `leaderboardCache` collection with 8 documents

**Step 3: Start frontend dev server**

Run from `frontend/`:

```bash
npm run dev
```

Expected: Vite dev server starts at http://localhost:5173

**Step 4: Visit leaderboard page**

Navigate to http://localhost:5173/leaderboard

Expected:
- [ ] Page loads without errors
- [ ] Shows message if no cache data exists
- [ ] If cache exists, displays users
- [ ] Sort dropdown works
- [ ] University filter works
- [ ] Search autocomplete appears
- [ ] Pagination controls visible

**Step 5: Document test results**

Create a simple test checklist in terminal or notes

---

## Task 10: Final deployment and documentation

**Files:**
- Modify: `README.md` or create deployment notes

**Step 1: Deploy Cloud Functions**

Run from `firebase-functions/`:

```bash
firebase deploy --only functions:rebuildLeaderboardCache,functions:refreshLeaderboardData
```

Expected: Both functions deployed successfully

**Step 2: Set up Cloud Scheduler**

Note: Cloud Scheduler must be configured manually in Google Cloud Console:
1. Go to Google Cloud Console → Cloud Scheduler
2. Create job named `hourly-leaderboard-refresh`
3. Frequency: `0 * * * *` (every hour)
4. Target: Pub/Sub topic used by `refreshLeaderboardData`
5. Timezone: `America/Edmonton`

**Step 3: Deploy Firestore rules**

Run from `firebase-functions/`:

```bash
firebase deploy --only firestore:rules
```

Expected: Rules deployed successfully

**Step 4: Manually trigger initial cache build**

In Firebase Console, manually invoke `rebuildLeaderboardCache` to populate cache

**Step 5: Push frontend to GitHub**

Run from project root:

```bash
git push origin misbah
```

Expected: Vercel auto-deploys frontend

**Step 6: Verify production deployment**

1. Visit https://leetboard-self.vercel.app/leaderboard
2. Confirm leaderboard loads with real data
3. Test sort, filter, search, pagination

**Step 7: Final commit**

```bash
git add .
git commit -m "feat(leaderboard): complete implementation with hourly refresh and caching"
git push origin misbah
```

---

## Success Criteria Checklist

**Backend:**
- [ ] `rebuildLeaderboardCache` function creates 8 cache documents
- [ ] `refreshLeaderboardData` scheduled function runs hourly
- [ ] Batch processing works (50 users/minute)
- [ ] Firestore security rules allow authenticated reads only
- [ ] Cloud Scheduler configured in production

**Frontend:**
- [ ] Leaderboard fetches data from `leaderboardCache`
- [ ] Sort dropdown changes between 4 metrics
- [ ] University filter works with logos (24px × 24px)
- [ ] Pagination shows 50 users per page
- [ ] Search autocomplete shows max 10 results
- [ ] Clicking search result jumps to user's page
- [ ] Current user row highlighted when present
- [ ] Pinned user row shows when outside top 50 (on page 1 only)
- [ ] LeetCode username hidden when `leetcodeProfilePublic: false`
- [ ] Row not clickable when username hidden
- [ ] Loading and error states work properly

**Infrastructure:**
- [ ] Cloud Scheduler triggers hourly refresh
- [ ] No Firestore quota issues
- [ ] No console errors in production

---

## Notes for Implementation

- **YAGNI:** Don't add features not in the plan
- **DRY:** Reuse existing helper functions from `index.ts` where possible
- **Test frequently:** Test each task before moving to the next
- **Commit often:** One commit per task
- **If blocked:** Check firestore-schema.md and existing Cloud Functions for patterns

---

## Troubleshooting

**Issue: "leaderboardCache document not found"**
- Solution: Manually call `rebuildLeaderboardCache` via Firebase Console

**Issue: "Rate limit exceeded from Render API"**
- Solution: Check batch delay is 60 seconds, reduce batch size if needed

**Issue: "University logos not displaying"**
- Solution: Verify logo files exist in `frontend/public/university-logos/`

**Issue: "Pinned user row not showing"**
- Solution: Check user is authenticated and has `leetcodeVerified: true`
