# University Standings Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement University Standings feature that allows users to compare universities based on aggregate statistics and individual achievement records.

**Architecture:** Create a new page at `/university-standings` with two sections: (1) Rankings showing universities sorted by aggregate metrics (total solved, avg per student, etc.), (2) Records showing champion spotlights for individual achievements. Backend uses new `universityStandingsCache` Firestore collection following existing leaderboard cache pattern. Frontend uses client-side filtering for search. Cloud Functions compute aggregates and update cache on user profile changes.

**Tech Stack:** React 18, TypeScript, Firebase Firestore, Cloud Functions (TypeScript), shadcn/ui, Tailwind CSS

---

## Task 1: Create University Standings Cache Cloud Function

**Files:**
- Create: `firebase-functions/functions/src/universityStandings/rebuildUniversityStandingsCache.ts`
- Create: `firebase-functions/functions/src/universityStandings/utils.ts`
- Modify: `firebase-functions/functions/src/index.ts:1-end`

**Step 1: Create utils file with types and helper functions**

Create `firebase-functions/functions/src/universityStandings/utils.ts`:

```typescript
import {SUPPORTED_UNIVERSITIES} from "../constants/universities";

export type SortMetric =
  | "totalSolved"
  | "totalSolvedLast30"
  | "avgPerStudent"
  | "activeStudents";

export interface RecordHolder {
  value: number;
  userId: string;
  displayName: string;
  leetcodeUsername: string | null;
  avatar: string | null;
  isPublic: boolean;
}

export interface UniversityStanding {
  rank: number;
  universityName: string;
  universityLogo: string;
  totalSolved: number;
  totalSolvedLast30: number;
  activeStudentCount: number;
  avgSolvedPerActiveStudent: number;
  longestStreakRecord: RecordHolder;
  currentStreakLeader: RecordHolder;
  individualTotalSolvedRecord: RecordHolder;
}

/**
 * Get university logo from university name
 */
export function getUniversityLogo(universityName: string): string {
  const uni = SUPPORTED_UNIVERSITIES.find(u => u.name === universityName);
  return uni?.logo || "";
}

/**
 * Build sorted leaderboard by metric
 */
export function buildSortedStandings(
  standings: UniversityStanding[],
  metric: SortMetric
): UniversityStanding[] {
  // Sort descending by metric
  const sorted = [...standings].sort((a, b) => {
    const aValue = a[metric];
    const bValue = b[metric];

    if (bValue !== aValue) {
      return bValue - aValue;
    }

    // Tie-breaker: alphabetical by university name
    return a.universityName.localeCompare(b.universityName);
  });

  // Assign ranks (handle ties)
  let currentRank = 1;
  return sorted.map((standing, index) => {
    if (index > 0 && standing[metric] !== sorted[index - 1][metric]) {
      currentRank = index + 1;
    }
    return {...standing, rank: currentRank};
  });
}
```

**Step 2: Create rebuild cache function**

Create `firebase-functions/functions/src/universityStandings/rebuildUniversityStandingsCache.ts`:

```typescript
import {onCall, HttpsError} from "firebase-functions/v2/https";
import {logger} from "firebase-functions/logger";
import {getFirestore, FieldValue} from "firebase-admin/firestore";
import {
  buildSortedStandings,
  SortMetric,
  UniversityStanding,
  RecordHolder,
  getUniversityLogo,
} from "./utils";

const db = getFirestore();

/**
 * Internal function to rebuild university standings cache
 */
export async function rebuildUniversityStandingsCacheInternal(): Promise<{
  totalUniversities: number;
  cacheDocuments: number;
}> {
  logger.info("Starting university standings cache rebuild");

  // 1. Read ALL users from leaderboards collection
  const leaderboardsSnapshot = await db.collection("leaderboards").get();

  if (leaderboardsSnapshot.empty) {
    logger.warn("No users found - creating empty cache documents");
  }

  // 2. Group users by university and calculate aggregates
  const universityMap = new Map<string, {
    users: Array<{
      uid: string;
      displayName: string;
      avatar: string | null;
      username: string | null;
      totalSolved: number;
      solvedLast30: number;
      currentStreak: number;
      longestStreak: number;
      leetcodeProfilePublic: boolean;
    }>;
  }>();

  for (const doc of leaderboardsSnapshot.docs) {
    const data = doc.data();
    const university = data.university;

    if (!university) continue; // Skip users without university

    if (!universityMap.has(university)) {
      universityMap.set(university, {users: []});
    }

    // Fetch user document for avatar fallback
    const userDoc = await db.collection("users").doc(data.uid).get();
    const userData = userDoc.data();
    const avatar = data.avatar ?? userData?.leetcodeAvatar ?? userData?.photoURL ?? null;

    universityMap.get(university)!.users.push({
      uid: data.uid,
      displayName: data.displayName,
      avatar,
      username: data.username,
      totalSolved: data.totalSolved ?? 0,
      solvedLast30: data.solvedLast30 ?? 0,
      currentStreak: data.currentStreak ?? 0,
      longestStreak: data.longestStreak ?? 0,
      leetcodeProfilePublic: data.leetcodeProfilePublic ?? false,
    });
  }

  logger.info(`Found ${universityMap.size} universities`);

  // 3. Calculate aggregates for each university
  const universityStandings: UniversityStanding[] = [];

  for (const [universityName, {users}] of universityMap.entries()) {
    const totalSolved = users.reduce((sum, u) => sum + u.totalSolved, 0);
    const totalSolvedLast30 = users.reduce((sum, u) => sum + u.solvedLast30, 0);
    const activeStudentCount = users.length;
    const avgSolvedPerActiveStudent = activeStudentCount > 0
      ? Math.round(totalSolved / activeStudentCount)
      : 0;

    // Find record holders
    const longestStreakUser = users.reduce((max, u) =>
      u.longestStreak > max.longestStreak ? u : max
    );
    const currentStreakUser = users.reduce((max, u) =>
      u.currentStreak > max.currentStreak ? u : max
    );
    const totalSolvedUser = users.reduce((max, u) =>
      u.totalSolved > max.totalSolved ? u : max
    );

    const createRecordHolder = (user: typeof users[0]): RecordHolder => ({
      value: 0, // Will be set below
      userId: user.uid,
      displayName: user.displayName,
      leetcodeUsername: user.leetcodeProfilePublic ? user.username : null,
      avatar: user.avatar,
      isPublic: user.leetcodeProfilePublic,
    });

    const longestStreakRecord = createRecordHolder(longestStreakUser);
    longestStreakRecord.value = longestStreakUser.longestStreak;

    const currentStreakLeader = createRecordHolder(currentStreakUser);
    currentStreakLeader.value = currentStreakUser.currentStreak;

    const individualTotalSolvedRecord = createRecordHolder(totalSolvedUser);
    individualTotalSolvedRecord.value = totalSolvedUser.totalSolved;

    universityStandings.push({
      rank: 0, // Will be calculated during sorting
      universityName,
      universityLogo: getUniversityLogo(universityName),
      totalSolved,
      totalSolvedLast30,
      activeStudentCount,
      avgSolvedPerActiveStudent,
      longestStreakRecord,
      currentStreakLeader,
      individualTotalSolvedRecord,
    });
  }

  // 4. Build cache documents for each sort metric
  const sortMetrics: SortMetric[] = [
    "totalSolved",
    "totalSolvedLast30",
    "avgPerStudent",
    "activeStudents",
  ];

  const cacheWrites: Promise<FirebaseFirestore.WriteResult>[] = [];

  for (const metric of sortMetrics) {
    const sorted = buildSortedStandings(universityStandings, metric);

    cacheWrites.push(
      db.collection("universityStandingsCache").doc(`main-${metric}`).set({
        universities: sorted,
        lastUpdated: FieldValue.serverTimestamp(),
        totalUniversities: sorted.length,
      })
    );
  }

  // 5. Write all cache documents
  const results = await Promise.allSettled(cacheWrites);

  const failures = results.filter(r => r.status === "rejected");
  if (failures.length > 0) {
    logger.error(`${failures.length} cache writes failed`, {failures});
    throw new HttpsError(
      "internal",
      `Failed to write ${failures.length}/${results.length} cache documents`
    );
  }

  logger.info(
    `Rebuilt university standings cache for ${universityMap.size} universities (${sortMetrics.length} documents created)`
  );

  return {
    totalUniversities: universityMap.size,
    cacheDocuments: sortMetrics.length,
  };
}

/**
 * Rebuild university standings cache from leaderboards collection
 * Creates 4 cache documents (one per sort metric)
 * Can be called manually or triggered after leaderboard updates
 */
export const rebuildUniversityStandingsCache = onCall(
  {region: "us-central1", timeoutSeconds: 300, memory: "512MiB"},
  async (request) => {
    try {
      const result = await rebuildUniversityStandingsCacheInternal();
      return {
        success: true,
        ...result,
      };
    } catch (error) {
      logger.error("Failed to rebuild university standings cache", {
        error,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      if (error instanceof HttpsError) {
        throw error;
      }

      throw new HttpsError(
        "internal",
        "Failed to rebuild cache. Please try again later."
      );
    }
  }
);
```

**Step 3: Create constants file for universities**

Create `firebase-functions/functions/src/constants/universities.ts`:

```typescript
export interface University {
  name: string;
  logo: string;
  domain: string;
}

export const SUPPORTED_UNIVERSITIES: University[] = [
  {
    name: "University of Alberta",
    logo: "/university-logos/ualberta.png",
    domain: "ualberta.ca",
  },
  {
    name: "University of Calgary",
    logo: "/university-logos/ucalgary.jpeg",
    domain: "ucalgary.ca",
  },
  {
    name: "University of Waterloo",
    logo: "/university-logos/uwaterloo.webp",
    domain: "uwaterloo.ca",
  },
  {
    name: "University of Toronto",
    logo: "/university-logos/utoronto.png",
    domain: "utoronto.ca",
  },
  {
    name: "University of British Columbia",
    logo: "/university-logos/ubc.png",
    domain: "ubc.ca",
  },
  {
    name: "Simon Fraser University",
    logo: "/university-logos/sfu.png",
    domain: "sfu.ca",
  },
  {
    name: "York University",
    logo: "/university-logos/yorku.png",
    domain: "yorku.ca",
  },
  {
    name: "University of Ottawa",
    logo: "/university-logos/uottawa.svg",
    domain: "uottawa.ca",
  },
  {
    name: "Ontario Tech University",
    logo: "/university-logos/ontariotechu.png",
    domain: "ontariotechu.ca",
  },
  {
    name: "Toronto Metropolitan University",
    logo: "/university-logos/tmu.png",
    domain: "torontomu.ca",
  },
  {
    name: "McGill University",
    logo: "/university-logos/mcgill.svg",
    domain: "mcgill.ca",
  },
  {
    name: "McMaster University",
    logo: "/university-logos/mcmaster.svg",
    domain: "mcmaster.ca",
  },
];
```

**Step 4: Export new function in index.ts**

Modify `firebase-functions/functions/src/index.ts`, add export at end:

```typescript
export {rebuildUniversityStandingsCache} from "./universityStandings/rebuildUniversityStandingsCache";
```

**Step 5: Build Cloud Functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds with no errors

**Step 6: Commit Cloud Functions**

```bash
git add firebase-functions/functions/src/universityStandings/ firebase-functions/functions/src/constants/universities.ts firebase-functions/functions/src/index.ts
git commit -m "feat: university standings cache function #114"
```

---

## Task 2: Trigger Cache Rebuild on Leaderboard Updates

**Files:**
- Modify: `firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts:1-end`

**Step 1: Import and call university standings rebuild**

Modify `firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts`, add import at top:

```typescript
import {rebuildUniversityStandingsCacheInternal} from "../universityStandings/rebuildUniversityStandingsCache";
```

**Step 2: Trigger university cache rebuild after leaderboard rebuild**

In `rebuildLeaderboardCacheInternal` function, after existing cache rebuild logic (around line 108), add:

```typescript
  logger.info(
    `Rebuilt leaderboard cache for ${allUsers.length} users (8 documents created)`
  );

  // Also rebuild university standings cache
  try {
    logger.info("Triggering university standings cache rebuild");
    await rebuildUniversityStandingsCacheInternal();
    logger.info("University standings cache rebuild completed");
  } catch (error) {
    logger.error("Failed to rebuild university standings cache", {error});
    // Don't throw - leaderboard rebuild succeeded, this is auxiliary
  }

  return {
    totalUsers: allUsers.length,
    cacheDocuments: sortMetrics.length * 2,
  };
```

**Step 3: Build Cloud Functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds

**Step 4: Commit changes**

```bash
git add firebase-functions/functions/src/leaderboard/rebuildLeaderboardCache.ts
git commit -m "feat: trigger university standings rebuild #114"
```

---

## Task 3: Create UniversityStandings Page Component

**Files:**
- Create: `frontend/src/pages/UniversityStandings.tsx`

**Step 1: Create page component with basic structure**

Create `frontend/src/pages/UniversityStandings.tsx`:

```typescript
import { useState, useMemo, useEffect, useCallback } from "react";
import { Search } from "lucide-react";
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
import AppLayout from "@/components/layout/AppLayout";

type SortOption = "totalSolved" | "totalSolvedLast30" | "avgPerStudent" | "activeStudents";

interface RecordHolder {
  value: number;
  userId: string;
  displayName: string;
  leetcodeUsername: string | null;
  avatar: string | null;
  isPublic: boolean;
}

interface UniversityData {
  rank: number;
  universityName: string;
  universityLogo: string;
  totalSolved: number;
  totalSolvedLast30: number;
  activeStudentCount: number;
  avgSolvedPerActiveStudent: number;
  longestStreakRecord: RecordHolder;
  currentStreakLeader: RecordHolder;
  individualTotalSolvedRecord: RecordHolder;
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "totalSolved", label: "Total problems solved" },
  { value: "totalSolvedLast30", label: "Solved this month" },
  { value: "avgPerStudent", label: "Average per student" },
  { value: "activeStudents", label: "Active students" },
];

const UniversityStandings = () => {
  const { user, userProfile } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>("totalSolved");
  const [searchQuery, setSearchQuery] = useState("");
  const [standingsData, setStandingsData] = useState<UniversityData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStandingsData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const cacheDoc = await getDoc(
        doc(db, "universityStandingsCache", `main-${sortBy}`)
      );

      if (cacheDoc.exists()) {
        const data = cacheDoc.data();
        const universities = data?.universities;

        if (Array.isArray(universities)) {
          setStandingsData(universities);
        } else {
          console.error("Invalid standings data format:", data);
          setError("Standings data is malformed. Please try again later.");
          setStandingsData([]);
        }
      } else {
        setError("Standings data not available. Please try again later.");
        setStandingsData([]);
      }
    } catch (err) {
      console.error("Error fetching standings:", err);
      setError("Failed to load standings. Please try again later.");
      setStandingsData([]);
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  // Fetch standings data on mount or sort change
  useEffect(() => {
    fetchStandingsData();
  }, [fetchStandingsData]);

  // Client-side search filtering
  const filteredData = useMemo(() => {
    if (!Array.isArray(standingsData)) {
      return [];
    }

    if (!searchQuery || searchQuery.length < 2) {
      return standingsData;
    }

    const query = searchQuery.toLowerCase();
    return standingsData.filter(u =>
      u.universityName.toLowerCase().includes(query)
    );
  }, [standingsData, searchQuery]);

  return (
    <AppLayout
      isLoggedIn={!!user}
      user={userProfile ? {
        displayName: userProfile.displayName,
        firstName: userProfile.firstName || '',
        lastName: userProfile.lastName || '',
        leetcodeAvatar: userProfile.leetcodeAvatar ?? null,
        googleAvatar: userProfile.photoURL ?? null
      } : undefined}
    >
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold">University Standings</h1>
        <p className="text-sm text-muted-foreground">
          Compare universities across the platform
        </p>
      </div>

      {/* Controls */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Sort dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Sort by:</span>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                <SelectTrigger className="w-[220px] bg-card">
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
            </div>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search universities..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-card"
            />
          </div>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="bg-card rounded-xl border border-border p-12 text-center">
            <p className="text-muted-foreground">Loading standings...</p>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="bg-card rounded-xl border border-border p-12 text-center">
            <p className="text-destructive">{error}</p>
          </div>
        </div>
      )}

      {/* Rankings Section - will add in next task */}
      {!loading && !error && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="space-y-4">
            {filteredData.length === 0 ? (
              <div className="bg-card rounded-xl border border-border p-12 text-center">
                <p className="text-muted-foreground">No universities found.</p>
              </div>
            ) : (
              <p className="text-muted-foreground">
                Rankings will be displayed here ({filteredData.length} universities)
              </p>
            )}
          </div>
        </div>
      )}

      {/* Records Section - will add in Task 5 */}
    </AppLayout>
  );
};

export default UniversityStandings;
```

**Step 2: Test page renders without errors**

Run: `cd frontend && npm run dev`
Navigate to: `http://localhost:5173/university-standings`
Expected: Page loads with loading state, then shows placeholder text

**Step 3: Commit page component**

```bash
git add frontend/src/pages/UniversityStandings.tsx
git commit -m "feat: create university standings page #113"
```

---

## Task 4: Create UniversityRankingCard Component

**Files:**
- Create: `frontend/src/components/universityStandings/UniversityRankingCard.tsx`
- Modify: `frontend/src/pages/UniversityStandings.tsx:1-end`

**Step 1: Create ranking card component**

Create `frontend/src/components/universityStandings/UniversityRankingCard.tsx`:

```typescript
import { Trophy } from "lucide-react";

interface UniversityRankingCardProps {
  rank: number;
  universityName: string;
  universityLogo: string;
  primaryMetric: {
    label: string;
    value: number;
  };
  stats: {
    activeStudents: number;
    totalLast30: number;
    avgPerUser: number;
  };
}

const UniversityRankingCard = ({
  rank,
  universityName,
  universityLogo,
  primaryMetric,
  stats,
}: UniversityRankingCardProps) => {
  const getRankDisplay = () => {
    if (rank === 1) {
      return (
        <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
          <Trophy className="w-6 h-6 text-primary" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
          <Trophy className="w-6 h-6 text-muted-foreground" />
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-12 h-12 rounded-full bg-medium/20 flex items-center justify-center">
          <Trophy className="w-6 h-6 text-medium" />
        </div>
      );
    }
    return (
      <div className="w-12 h-12 flex items-center justify-center text-2xl font-bold text-muted-foreground">
        {rank}
      </div>
    );
  };

  return (
    <div className="bg-card rounded-xl border border-border p-6 hover:border-primary/50 transition-colors">
      {/* Header: Rank + University */}
      <div className="flex items-center gap-4 mb-6">
        {getRankDisplay()}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {universityLogo && (
            <img
              src={universityLogo}
              alt={universityName}
              className="w-10 h-10 object-contain flex-shrink-0"
            />
          )}
          <h3 className="text-lg font-semibold truncate">{universityName}</h3>
        </div>
      </div>

      {/* Primary Metric */}
      <div className="text-center mb-6">
        <p className="text-4xl font-bold text-primary mb-1">
          {primaryMetric.value.toLocaleString()}
        </p>
        <p className="text-sm text-muted-foreground">{primaryMetric.label}</p>
      </div>

      {/* Supplementary Stats */}
      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
        <div className="text-center">
          <p className="text-lg font-semibold">{stats.activeStudents}</p>
          <p className="text-xs text-muted-foreground">Active Students</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold">{stats.totalLast30}</p>
          <p className="text-xs text-muted-foreground">This Month</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold">{stats.avgPerUser}</p>
          <p className="text-xs text-muted-foreground">Avg/Student</p>
        </div>
      </div>
    </div>
  );
};

export default UniversityRankingCard;
```

**Step 2: Update UniversityStandings page to use card component**

Modify `frontend/src/pages/UniversityStandings.tsx`, add import at top:

```typescript
import UniversityRankingCard from "@/components/universityStandings/UniversityRankingCard";
```

Replace the rankings section placeholder (around line 145) with:

```typescript
      {/* Rankings Section */}
      {!loading && !error && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="space-y-4">
            {filteredData.length === 0 ? (
              <div className="bg-card rounded-xl border border-border p-12 text-center">
                <p className="text-muted-foreground">No universities found.</p>
              </div>
            ) : (
              filteredData.map((university) => {
                // Get primary metric value and label
                const primaryMetric = {
                  label: SORT_OPTIONS.find(opt => opt.value === sortBy)?.label || "Metric",
                  value: university[sortBy],
                };

                return (
                  <UniversityRankingCard
                    key={university.universityName}
                    rank={university.rank}
                    universityName={university.universityName}
                    universityLogo={university.universityLogo}
                    primaryMetric={primaryMetric}
                    stats={{
                      activeStudents: university.activeStudentCount,
                      totalLast30: university.totalSolvedLast30,
                      avgPerUser: university.avgSolvedPerActiveStudent,
                    }}
                  />
                );
              })
            )}
          </div>
        </div>
      )}
```

**Step 3: Test ranking cards display**

Run: `cd frontend && npm run dev`
Navigate to: `http://localhost:5173/university-standings`
Expected: University cards display in vertical list, trophy icons for top 3

**Step 4: Commit ranking card component**

```bash
git add frontend/src/components/universityStandings/UniversityRankingCard.tsx frontend/src/pages/UniversityStandings.tsx
git commit -m "feat: add university ranking cards #113"
```

---

## Task 5: Create RecordCard Component

**Files:**
- Create: `frontend/src/components/universityStandings/RecordCard.tsx`
- Modify: `frontend/src/pages/UniversityStandings.tsx:1-end`

**Step 1: Create record card component**

Create `frontend/src/components/universityStandings/RecordCard.tsx`:

```typescript
import { useState } from "react";
import { ChevronDown, ChevronUp, Flame, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RecordHolder {
  value: number;
  userId: string;
  displayName: string;
  leetcodeUsername: string | null;
  avatar: string | null;
  isPublic: boolean;
}

interface RecordCardProps {
  title: string;
  icon: "flame" | "trophy";
  universityName: string;
  universityLogo: string;
  recordValue: number;
  recordHolder: RecordHolder;
}

const RecordCard = ({
  title,
  icon,
  universityName,
  universityLogo,
  recordValue,
  recordHolder,
}: RecordCardProps) => {
  const [expanded, setExpanded] = useState(false);

  const IconComponent = icon === "flame" ? Flame : Trophy;

  const handleLeetCodeClick = () => {
    if (recordHolder.isPublic && recordHolder.leetcodeUsername) {
      window.open(`https://leetcode.com/${recordHolder.leetcodeUsername}`, "_blank");
    }
  };

  return (
    <div className="bg-card rounded-xl border border-border p-6">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <IconComponent className={`w-5 h-5 ${icon === "flame" ? "text-primary" : "text-primary"}`} />
        <h3 className="text-lg font-semibold">{title}</h3>
      </div>

      {/* University */}
      <div className="flex items-center gap-3 mb-4">
        {universityLogo && (
          <img
            src={universityLogo}
            alt={universityName}
            className="w-8 h-8 object-contain"
          />
        )}
        <p className="font-medium">{universityName}</p>
      </div>

      {/* Record Value */}
      <p className="text-4xl font-bold text-primary mb-4">
        {recordValue.toLocaleString()}
        {icon === "flame" && <span className="text-lg ml-1">days</span>}
      </p>

      {/* Expand/Collapse Button */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setExpanded(!expanded)}
        className="w-full mb-4"
      >
        {expanded ? (
          <>
            <ChevronUp className="w-4 h-4 mr-2" />
            Hide record holder
          </>
        ) : (
          <>
            <ChevronDown className="w-4 h-4 mr-2" />
            View record holder
          </>
        )}
      </Button>

      {/* Expanded Details */}
      {expanded && (
        <div className="pt-4 border-t border-border space-y-3 animate-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            {recordHolder.avatar ? (
              <img
                src={recordHolder.avatar}
                alt={recordHolder.displayName}
                className="w-10 h-10 rounded-full"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-sm font-medium">
                {recordHolder.displayName?.[0] || '?'}
              </div>
            )}
            <div className="flex-1">
              <p className="font-medium">{recordHolder.displayName}</p>
              {recordHolder.isPublic && recordHolder.leetcodeUsername ? (
                <p className="text-sm text-muted-foreground">
                  @{recordHolder.leetcodeUsername}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  Private profile
                </p>
              )}
            </div>
          </div>

          {recordHolder.isPublic && recordHolder.leetcodeUsername && (
            <Button
              variant="default"
              size="sm"
              onClick={handleLeetCodeClick}
              className="w-full"
            >
              View LeetCode Profile
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export default RecordCard;
```

**Step 2: Update UniversityStandings page to add records section**

Modify `frontend/src/pages/UniversityStandings.tsx`, add import at top:

```typescript
import RecordCard from "@/components/universityStandings/RecordCard";
```

Add records section after rankings section (before closing `</AppLayout>`):

```typescript
      {/* Records Section */}
      {!loading && !error && filteredData.length > 0 && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <h2 className="text-xl font-bold mb-4">University Records</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Find champion for each record category */}
            {(() => {
              const longestStreakChampion = filteredData.reduce((max, u) =>
                u.longestStreakRecord.value > max.longestStreakRecord.value ? u : max
              );

              const currentStreakChampion = filteredData.reduce((max, u) =>
                u.currentStreakLeader.value > max.currentStreakLeader.value ? u : max
              );

              const totalSolvedChampion = filteredData.reduce((max, u) =>
                u.individualTotalSolvedRecord.value > max.individualTotalSolvedRecord.value ? u : max
              );

              return (
                <>
                  <RecordCard
                    title="Longest Streak Record"
                    icon="flame"
                    universityName={longestStreakChampion.universityName}
                    universityLogo={longestStreakChampion.universityLogo}
                    recordValue={longestStreakChampion.longestStreakRecord.value}
                    recordHolder={longestStreakChampion.longestStreakRecord}
                  />

                  <RecordCard
                    title="Current Streak Leader"
                    icon="flame"
                    universityName={currentStreakChampion.universityName}
                    universityLogo={currentStreakChampion.universityLogo}
                    recordValue={currentStreakChampion.currentStreakLeader.value}
                    recordHolder={currentStreakChampion.currentStreakLeader}
                  />

                  <RecordCard
                    title="Individual Total Solved Record"
                    icon="trophy"
                    universityName={totalSolvedChampion.universityName}
                    universityLogo={totalSolvedChampion.universityLogo}
                    recordValue={totalSolvedChampion.individualTotalSolvedRecord.value}
                    recordHolder={totalSolvedChampion.individualTotalSolvedRecord}
                  />
                </>
              );
            })()}
          </div>
        </div>
      )}
    </AppLayout>
```

**Step 3: Test record cards**

Run: `cd frontend && npm run dev`
Navigate to: `http://localhost:5173/university-standings`
Actions:
1. Scroll to Records section
2. Click "View record holder" on each card
3. Expected: Smooth expansion animation, profile details shown
4. If public profile, click "View LeetCode Profile"
5. Expected: Opens LeetCode profile in new tab

**Step 4: Commit record card component**

```bash
git add frontend/src/components/universityStandings/RecordCard.tsx frontend/src/pages/UniversityStandings.tsx
git commit -m "feat: add university records section #115"
```

---

## Task 6: Add University Standings to Navigation

**Files:**
- Modify: `frontend/src/components/layout/AppNavbar.tsx:100-end`
- Modify: `frontend/src/App.tsx:1-end`

**Step 1: Add nav link to AppNavbar**

Modify `frontend/src/components/layout/AppNavbar.tsx`, find the navigation links section (around line 120-160) and add new link after Leaderboard:

```typescript
            <Button
              variant="ghost"
              className={`text-sm ${
                isActive("/university-standings")
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => navigate("/university-standings")}
            >
              Universities
            </Button>
```

**Step 2: Add route to App.tsx**

Modify `frontend/src/App.tsx`, add import at top:

```typescript
import UniversityStandings from "./pages/UniversityStandings";
```

Add route after Leaderboard route (around line 33):

```typescript
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/university-standings" element={<UniversityStandings />} />
```

**Step 3: Test navigation**

Run: `cd frontend && npm run dev`
Actions:
1. Click "Universities" in navbar
2. Expected: Navigate to `/university-standings`
3. Verify nav link is highlighted when on page
4. Navigate away and back
5. Expected: Navigation works smoothly

**Step 4: Commit navigation changes**

```bash
git add frontend/src/components/layout/AppNavbar.tsx frontend/src/App.tsx
git commit -m "feat: add university standings to navigation #116"
```

---

## Task 7: Deploy Cloud Functions

**Files:**
- N/A (deployment only)

**Step 1: Build functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: Build succeeds

**Step 2: Deploy functions to Firebase**

Run: `cd firebase-functions && firebase deploy --only functions:rebuildUniversityStandingsCache`
Expected: Function deploys successfully

**Step 3: Manually trigger cache rebuild**

Run via Firebase Console or using curl:
```bash
# Get your Firebase project ID and region
# Call the function manually to populate initial cache
```

Or use Firebase console Functions tab to test the function.

**Step 4: Verify cache documents created**

Check Firestore Console:
- Collection: `universityStandingsCache`
- Documents: `main-totalSolved`, `main-totalSolvedLast30`, `main-avgPerStudent`, `main-activeStudents`
- Expected: 4 documents exist with university data

**Step 5: Document deployment**

Create note in commit message about manual cache population requirement.

---

## Task 8: Add Onboarding Protection to University Standings

**Files:**
- Modify: `frontend/src/pages/UniversityStandings.tsx:1-30`

**Step 1: Add onboarding redirect logic**

Modify `frontend/src/pages/UniversityStandings.tsx`, add imports at top:

```typescript
import { useNavigate } from "react-router-dom";
```

Add redirect logic after state declarations (around line 55):

```typescript
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const [sortBy, setSortBy] = useState<SortOption>("totalSolved");
  // ... other state

  // Redirect to onboarding if user hasn't completed it
  useEffect(() => {
    if (userProfile && !userProfile.onboardingComplete) {
      navigate("/onboarding", { replace: true });
    }
  }, [userProfile, navigate]);
```

**Step 2: Test onboarding protection**

Manual test:
1. Sign in but don't complete onboarding (set `onboardingComplete: false` in Firestore)
2. Try to navigate to `/university-standings`
3. Expected: Redirect to `/onboarding`

**Step 3: Commit onboarding protection**

```bash
git add frontend/src/pages/UniversityStandings.tsx
git commit -m "feat: require onboarding for university standings #116"
```

---

## Task 9: Add Search Result Indication

**Files:**
- Modify: `frontend/src/pages/UniversityStandings.tsx:120-180`

**Step 1: Add search result count display**

Modify `frontend/src/pages/UniversityStandings.tsx`, update search section to show result count:

```typescript
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search universities..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-card"
            />
            {searchQuery && filteredData.length > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                Showing {filteredData.length} of {standingsData.length} universities
              </p>
            )}
          </div>
```

**Step 2: Test search indication**

Run: `cd frontend && npm run dev`
Actions:
1. Type in search box
2. Expected: Result count appears below search
3. Clear search
4. Expected: Result count disappears

**Step 3: Commit search enhancement**

```bash
git add frontend/src/pages/UniversityStandings.tsx
git commit -m "feat: add search result count display #117"
```

---

## Task 10: Add Loading Skeleton States

**Files:**
- Modify: `frontend/src/pages/UniversityStandings.tsx:140-160`

**Step 1: Add skeleton loading cards**

Modify `frontend/src/pages/UniversityStandings.tsx`, replace loading state with skeleton:

```typescript
      {/* Loading state */}
      {loading && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="bg-card rounded-xl border border-border p-6 animate-pulse"
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 rounded-full bg-muted"></div>
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-10 h-10 rounded bg-muted"></div>
                    <div className="h-6 bg-muted rounded w-48"></div>
                  </div>
                </div>
                <div className="text-center mb-6">
                  <div className="h-10 bg-muted rounded w-32 mx-auto mb-2"></div>
                  <div className="h-4 bg-muted rounded w-24 mx-auto"></div>
                </div>
                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
                  <div className="h-8 bg-muted rounded"></div>
                  <div className="h-8 bg-muted rounded"></div>
                  <div className="h-8 bg-muted rounded"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
```

**Step 2: Test loading skeletons**

Run: `cd frontend && npm run dev`
Actions:
1. Navigate to page
2. Expected: See 5 skeleton cards with pulsing animation while loading
3. After load completes
4. Expected: Skeletons replaced with real data

**Step 3: Commit loading skeletons**

```bash
git add frontend/src/pages/UniversityStandings.tsx
git commit -m "feat: add loading skeleton states #113"
```

---

## Task 11: Final Testing and Documentation

**Files:**
- Create: `docs/plans/2026-01-09-university-standings-test-checklist.md`

**Step 1: Create test checklist**

Create `docs/plans/2026-01-09-university-standings-test-checklist.md`:

```markdown
# University Standings Test Checklist

## Functional Testing

### Cloud Functions
- [ ] `rebuildUniversityStandingsCache` callable function works
- [ ] Cache documents created in `universityStandingsCache` collection
- [ ] Triggered automatically after leaderboard rebuild
- [ ] Handles empty leaderboards collection gracefully
- [ ] Handles universities with no students

### Frontend - Page Load
- [ ] Page loads without errors
- [ ] Loading skeletons display while fetching data
- [ ] Data displays after successful fetch
- [ ] Error message shown on fetch failure

### Frontend - Rankings Section
- [ ] University cards display in vertical list
- [ ] Trophy icons for top 3 ranks (gold, silver, bronze)
- [ ] Numeric ranks for rank 4+
- [ ] University logos display correctly
- [ ] Primary metric displays based on sort selection
- [ ] Supplementary stats (active students, this month, avg/student) display

### Frontend - Records Section
- [ ] 3 record cards display (longest streak, current streak, total solved)
- [ ] Correct champion university shown for each record
- [ ] "View record holder" button expands card
- [ ] Smooth expand/collapse animation
- [ ] User avatar displays (or initials fallback)
- [ ] Display name shows
- [ ] LeetCode username shows if public, "Private profile" if not
- [ ] "View LeetCode Profile" button appears only for public profiles
- [ ] Clicking profile button opens LeetCode in new tab

### Frontend - Search
- [ ] Search filters universities by name (case-insensitive)
- [ ] Search updates in real-time as user types
- [ ] Result count displays when searching
- [ ] "No universities found" message for empty results
- [ ] Clear search shows all universities again

### Frontend - Sort
- [ ] Sort dropdown has 4 options
- [ ] Changing sort fetches new cache document
- [ ] Rankings update correctly for each sort metric
- [ ] Primary metric label changes based on sort

### Frontend - Navigation
- [ ] "Universities" link appears in navbar
- [ ] Link is highlighted when on page
- [ ] Clicking link navigates to `/university-standings`
- [ ] Route registered in App.tsx

### Frontend - Auth Protection
- [ ] Redirects to onboarding if `onboardingComplete: false`
- [ ] Allows access if onboarding complete

## Edge Cases

### Data Edge Cases
- [ ] Empty standings data (no universities)
- [ ] Single university
- [ ] Tied metrics (same total solved, etc.)
- [ ] University with 1 student
- [ ] Private record holders

### UI Edge Cases
- [ ] Very long university names truncate properly
- [ ] Missing university logos handled gracefully
- [ ] Large metric values (10,000+) format with commas
- [ ] Mobile responsive layout works
- [ ] Small screens (< 640px) stack cards vertically

## Performance Testing
- [ ] Page loads in < 2 seconds
- [ ] Search filtering is instant (< 100ms)
- [ ] Expand/collapse animation is smooth (60fps)
- [ ] No memory leaks on sort change

## Browser Testing
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)
- [ ] Mobile Safari (iOS)
- [ ] Mobile Chrome (Android)

## Issues Found
_Document any issues discovered during testing_

```

**Step 2: Run through test checklist manually**

Work through each item, checking functionality.

**Step 3: Fix any bugs found**

Make necessary fixes and commit with issue numbers.

**Step 4: Commit test documentation**

```bash
git add docs/plans/2026-01-09-university-standings-test-checklist.md
git commit -m "docs: add test checklist for university standings"
```

---

## Task 12: Update Firestore Schema Documentation

**Files:**
- Modify: `firestore-schema.md:end`

**Step 1: Add university standings cache to schema doc**

Modify `firestore-schema.md`, add section before "Firestore Rules Summary":

```markdown
---

## 12. `universityStandingsCache` collection

### Purpose

Pre-computed university standings and records for instant loading without aggregating from leaderboards collection.

This collection stores 4 cache documents (one per sort metric) that are rebuilt whenever leaderboard data changes.

### Used by

- University Standings page
- Fast sorting by aggregate metrics
- Record champion lookups

### Derived from

- `leaderboards` collection
- Rebuilt by `rebuildUniversityStandingsCache` Cloud Function

### Stored data (actual schema)

**Document keys:**
- `main-totalSolved` - Universities sorted by total problems solved
- `main-totalSolvedLast30` - Universities sorted by solved this month
- `main-avgPerStudent` - Universities sorted by average per active student
- `main-activeStudents` - Universities sorted by active student count

**Document structure:**
- `universities` - Array of university standing objects (array)
- `lastUpdated` - Timestamp when cache was built (Firestore Timestamp)
- `totalUniversities` - Total number of universities in this cache (number)

**University object structure in array:**
- `rank` - Computed rank based on sort metric (number)
- `universityName` - University name (string)
- `universityLogo` - Logo path (string)
- `totalSolved` - Total problems solved by all students (number)
- `totalSolvedLast30` - Total solved this month by all students (number)
- `activeStudentCount` - Number of students with activity (number)
- `avgSolvedPerActiveStudent` - Average problems per student (number)
- `longestStreakRecord` - Record holder object (object)
- `currentStreakLeader` - Record holder object (object)
- `individualTotalSolvedRecord` - Record holder object (object)

**Record holder object structure:**
- `value` - Record value (number)
- `userId` - Firebase Auth user ID (string)
- `displayName` - Display name (string)
- `leetcodeUsername` - LeetCode username if public (string, nullable)
- `avatar` - Avatar URL (string, nullable)
- `isPublic` - Is profile public? (boolean)

**Cache Rebuild Triggers:**
- Hourly scheduled refresh (via leaderboard rebuild)
- Manual cache rebuild (`rebuildUniversityStandingsCache` callable function)
- Leaderboard cache rebuild (automatic)

**Performance:**
- Eliminates need to aggregate from leaderboards on every page load
- Ranks are pre-computed during cache build
- Frontend reads single document based on selected metric

---
```

**Step 2: Commit schema updates**

```bash
git add firestore-schema.md
git commit -m "docs: add university standings cache schema"
```

---

## Success Criteria

- [ ] University standings cache Cloud Function deployed and working
- [ ] Cache rebuilds automatically when leaderboard updates
- [ ] University Standings page displays rankings with cards
- [ ] Rankings can be sorted by 4 different metrics
- [ ] Search filters universities by name
- [ ] Records section shows 3 champion spotlights
- [ ] Record cards expand to show holder details
- [ ] Public profiles link to LeetCode
- [ ] Navigation includes "Universities" link
- [ ] Page requires onboarding completion
- [ ] Loading skeletons show during data fetch
- [ ] Error states handled gracefully
- [ ] Mobile responsive design works
- [ ] No console errors

---

## Next Steps

After implementation:

1. Monitor Cloud Function logs for errors
2. Gather user feedback on metrics and UI
3. Consider adding:
   - University profile pages (`/university/:name`)
   - Historical trends charts
   - Month-over-month comparisons
   - Filtering by time periods (all-time, this month, this week)
