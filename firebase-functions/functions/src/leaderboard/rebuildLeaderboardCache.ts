import {onCall, HttpsError} from "firebase-functions/v2/https";
import {logger} from "firebase-functions/logger";
import {getFirestore, FieldValue} from "firebase-admin/firestore";
import {
  buildSortedLeaderboard,
  SortMetric,
  RawLeaderboardUser,
} from "./utils";
import {rebuildUniversityStandingsCacheInternal} from "../universityStandings/rebuildUniversityStandingsCache";

const db = getFirestore();

/**
 * Internal function to rebuild leaderboard cache
 * Used by both the onCall function and Firestore triggers
 */
export async function rebuildLeaderboardCacheInternal(): Promise<{
  totalUsers: number;
  cacheDocuments: number;
}> {
  logger.info("Starting leaderboard cache rebuild");

      // 1. Read ALL users from leaderboards collection
      const leaderboardsSnapshot = await db.collection("leaderboards").get();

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

      // Process leaderboard documents with pre-fetched user data
      const allUsers: RawLeaderboardUser[] = leaderboardDocs.map(doc => {
        const data = doc.data;
        const userData = userDataMap[data.uid];

        // Priority for avatar: LeetCode avatar (leaderboard) → LeetCode avatar (user) → Google photo → null
        const avatar = data.avatar ?? userData?.leetcodeAvatar ?? userData?.photoURL ?? null;

        return {
          uid: data.uid, // Use uid from document data, not document ID
          displayName: data.displayName,
          avatar,
          university: data.university ?? null,
          totalSolved: data.totalSolved ?? 0,
          solvedLast30: data.solvedLast30 ?? 0,
          currentStreak: data.currentStreak ?? 0,
          longestStreak: data.longestStreak ?? 0,
          leetcodeProfilePublic: data.leetcodeProfilePublic ?? false,
          username: data.username,
          publicProfile: data.publicProfile ?? false,
          degreeLevel: data.degreeLevel ?? null,
          program: data.program ?? null,
          graduationYear: data.graduationYear ?? null,
        };
      });

      logger.info(`Found ${allUsers.length} users in leaderboards collection`);

      if (allUsers.length === 0) {
        logger.warn("No users found - creating empty cache documents");
      }

      const sortMetrics: SortMetric[] = [
        'currentStreak',
        'totalSolved',
        'solvedLast30',
        'longestStreak'
      ];

      const cacheWrites: Promise<FirebaseFirestore.WriteResult>[] = [];

      // 2. For each sort metric, build main and public caches
      for (const metric of sortMetrics) {
        // Build main leaderboard (all verified users)
        const mainUsers = buildSortedLeaderboard(allUsers, metric);

        cacheWrites.push(
          db.collection("leaderboardCache").doc(`main-${metric}`).set({
            users: mainUsers,
            lastUpdated: FieldValue.serverTimestamp(),
            totalUsers: mainUsers.length,
          })
        );

        // Build public leaderboard (all users - publicProfile no longer used for filtering)
        const publicUsers = buildSortedLeaderboard(allUsers, metric);

        cacheWrites.push(
          db.collection("leaderboardCache").doc(`public-${metric}`).set({
            users: publicUsers,
            lastUpdated: FieldValue.serverTimestamp(),
            totalUsers: publicUsers.length,
          })
        );
      }

      // Write all cache documents with failure handling
      const results = await Promise.allSettled(cacheWrites);

      const failures = results.filter(r => r.status === 'rejected');
      if (failures.length > 0) {
        logger.error(`${failures.length} cache writes failed`, {failures});
        throw new HttpsError(
          "internal",
          `Failed to write ${failures.length}/${results.length} cache documents`
        );
      }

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
}

/**
 * Rebuild leaderboard cache from leaderboards collection
 * Creates 8 cache documents (4 sort metrics × 2 visibility levels)
 * Can be called manually or triggered after batch refresh
 */
export const rebuildLeaderboardCache = onCall(
  {region: "us-central1", timeoutSeconds: 300, memory: "512MiB"},
  async (request) => {
    try {
      const result = await rebuildLeaderboardCacheInternal();
      return {
        success: true,
        ...result,
      };
    } catch (error) {
      logger.error("Failed to rebuild leaderboard cache", {
        error,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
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
