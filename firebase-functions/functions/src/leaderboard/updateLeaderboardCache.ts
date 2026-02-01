import * as logger from "firebase-functions/logger";
import {getFirestore, FieldValue} from "firebase-admin/firestore";

// Lazy initialization - get db instance when needed
function getDb() {
  return getFirestore();
}

interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string | null;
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

type SortMetric = "currentStreak" | "totalSolved" | "solvedLast30" | "longestStreak";

const SORT_METRICS: SortMetric[] = ["currentStreak", "totalSolved", "solvedLast30", "longestStreak"];

/**
 * Incrementally update leaderboard cache for a single user.
 * This updates the 8 cache documents (4 metrics × 2 visibility levels) by:
 * 1. Reading each cache document
 * 2. Removing old entry for this user (if exists)
 * 3. Inserting new entry in correct sorted position
 * 4. Recalculating ranks
 * 5. Writing back to Firestore
 *
 * This is more efficient than full rebuild for single-user updates (O(n) vs O(n log n)).
 */
export async function updateLeaderboardCacheForUser(
  username: string,
  leaderboardData: Record<string, unknown>
): Promise<void> {
  logger.info("Incrementally updating leaderboard cache for user", { username });

  const db = getDb();
  const batch = db.batch();

  // Fetch user document for Google photo fallback
  const uid = leaderboardData.uid as string;
  const userDoc = await db.collection("users").doc(uid).get();
  const userData = userDoc.data();

  // Priority for avatar: LeetCode avatar (leaderboard) → LeetCode avatar (user) → Google photo → null
  // Use defensive chaining to handle undefined leaderboardData
  const avatar = (leaderboardData?.avatar as string | null) ?? userData?.leetcodeAvatar ?? userData?.photoURL ?? null;

  // Process all 8 cache documents (4 metrics × 2 visibility levels)
  for (const metric of SORT_METRICS) {
    for (const visibility of ["main", "public"]) {
      const cacheDocId = `${visibility}-${metric}`;
      const cacheRef = db.collection("leaderboardCache").doc(cacheDocId);

      const cacheDoc = await cacheRef.get();

      if (!cacheDoc.exists) {
        logger.warn(`Cache document ${cacheDocId} does not exist, skipping`, { username });
        continue;
      }

      const cacheData = cacheDoc.data();
      let users = (cacheData?.users as LeaderboardUser[]) || [];

      // Remove existing entry for this user (case-insensitive comparison)
      users = users.filter(
        u => u.leetcodeUsername?.toLowerCase() !== username.toLowerCase()
      );

      // Check username visibility (publicProfile no longer used for filtering)
      const showUsername = leaderboardData.leetcodeProfilePublic === true;

      // Create new user entry
      const newUser: LeaderboardUser = {
        rank: 0, // Will be recalculated
        uid: leaderboardData.uid as string,
        displayName: leaderboardData.displayName as string,
        avatar,
        university: (leaderboardData.university as string) || null,
        universityLogo: getUniversityLogo(leaderboardData.university as string),
        totalSolved: (leaderboardData.totalSolved as number) || 0,
        solvedLast30: (leaderboardData.solvedLast30 as number) || 0,
        currentStreak: (leaderboardData.currentStreak as number) || 0,
        longestStreak: (leaderboardData.longestStreak as number) || 0,
        leetcodeUsername: showUsername ? username : null,
        degreeLevel: leaderboardData.degreeLevel as string | undefined,
        program: leaderboardData.program as string | undefined,
        graduationYear: leaderboardData.graduationYear as number | undefined,
      };

      // Insert in correct sorted position
      const insertIndex = findInsertPosition(users, newUser, metric);
      users.splice(insertIndex, 0, newUser);

      // Recalculate ranks based on metric
      users = recalculateRanks(users, metric);

      // Update cache document
      batch.set(cacheRef, {
        users,
        lastUpdated: FieldValue.serverTimestamp(),
        totalUsers: users.length,
      });
    }
  }

  await batch.commit();
  logger.info("Leaderboard cache updated incrementally", { username });
}

/**
 * Find the correct insert position for a user in a sorted array.
 * Uses binary search for O(log n) performance.
 */
function findInsertPosition(
  users: LeaderboardUser[],
  newUser: LeaderboardUser,
  metric: SortMetric
): number {
  let left = 0;
  let right = users.length;

  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    // Binary search for descending order: move right if mid < newUser
    if (compareUsers(users[mid], newUser, metric) < 0) {
      left = mid + 1;
    } else {
      right = mid;
    }
  }

  return left;
}

/**
 * Compare two users based on a metric.
 * Returns: positive if a < b (a should come after b in descending order)
 *          negative if a > b (a should come before b)
 *          0 if equal
 */
function compareUsers(a: LeaderboardUser, b: LeaderboardUser, metric: SortMetric): number {
  const aValue = a[metric];
  const bValue = b[metric];

  // Descending order (higher values first)
  if (bValue !== aValue) {
    return bValue - aValue;
  }

  // Tie-breaker: alphabetical by display name
  return a.displayName.localeCompare(b.displayName);
}

/**
 * Recalculate ranks after insertion.
 * Ranks are 1-indexed and handle ties (same value = same rank).
 */
function recalculateRanks(users: LeaderboardUser[], metric: SortMetric): LeaderboardUser[] {
  let currentRank = 1;

  return users.map((user, index) => {
    // If not first user and value differs from previous, update rank
    if (index > 0 && user[metric] !== users[index - 1][metric]) {
      currentRank = index + 1;
    }

    return { ...user, rank: currentRank };
  });
}

/**
 * Get university logo path from university name.
 */
function getUniversityLogo(university: string | null): string | null {
  if (!university) return null;

  const universityLogos: Record<string, string> = {
    "University of Alberta": "/university-logos/ualberta.png",
    "University of Calgary": "/university-logos/ucalgary.jpeg",
    "University of Waterloo": "/university-logos/uwaterloo.webp",
    "University of Toronto": "/university-logos/utoronto.png",
    "University of British Columbia": "/university-logos/ubc.png",
    "Simon Fraser University": "/university-logos/sfu.png",
    "York University": "/university-logos/yorku.png",
    "University of Ottawa": "/university-logos/uottawa.svg",
    "Ontario Tech University": "/university-logos/ontariotechu.png",
    "Toronto Metropolitan University": "/university-logos/tmu.png",
    "McGill University": "/university-logos/mcgill.svg",
    "McMaster University": "/university-logos/mcmaster.svg",
  };

  return universityLogos[university] || null;
}
