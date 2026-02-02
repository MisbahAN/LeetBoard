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

  // 2. Batch fetch all user documents (avoid N+1 queries)
  const leaderboardDocs = leaderboardsSnapshot.docs.map(doc => ({
    ref: doc.ref,
    data: doc.data(),
  }));

  const userRefs = leaderboardDocs.map(doc =>
    db.collection("users").doc(doc.data.uid)
  );

  // Batch fetch all user documents at once
  const userDocs = userRefs.length > 0
    ? await db.getAll(...userRefs)
    : [];

  // Create a map of uid -> user data for quick lookup
  const userDataMap: Record<string, FirebaseFirestore.DocumentData | undefined> = {};
  userDocs.forEach(doc => {
    userDataMap[doc.id] = doc.data();
  });

  // 3. Group users by university and calculate aggregates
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

  for (const doc of leaderboardDocs) {
    const data = doc.data;
    const university = data.university;

    if (!university) continue; // Skip users without university

    if (!universityMap.has(university)) {
      universityMap.set(university, {users: []});
    }

    // Use pre-fetched user document data for avatar fallback
    const userData = userDataMap[data.uid];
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

  // 4. Calculate aggregates for each university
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

  // 5. Build cache documents for each sort metric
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

  // 6. Write all cache documents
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
