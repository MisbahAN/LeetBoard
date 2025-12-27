import {onCall} from "firebase-functions/v2/https";
import {logger} from "firebase-functions/logger";
import * as admin from "firebase-admin";
import {getFirestore} from "firebase-admin/firestore";
import {
  buildSortedLeaderboard,
  SortMetric,
  RawLeaderboardUser,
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

    const allUsers: RawLeaderboardUser[] = leaderboardsSnapshot.docs.map(doc => ({
      uid: doc.id,
      ...doc.data(),
    } as RawLeaderboardUser));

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
