import {onDocumentUpdated} from "firebase-functions/v2/firestore";
import {logger} from "firebase-functions/logger";
import {getFirestore} from "firebase-admin/firestore";

const db = getFirestore();

/**
 * Firestore trigger that rebuilds the leaderboard cache when leetcodeProfilePublic changes
 * This ensures real-time updates when users toggle their profile visibility
 */
export const onUserProfileUpdate = onDocumentUpdated(
  {
    document: "users/{uid}",
    region: "us-central1",
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();

    if (!before || !after) {
      logger.warn("Missing before or after data in user profile update");
      return;
    }

    // Check if leetcodeProfilePublic field changed
    const visibilityChanged = before.leetcodeProfilePublic !== after.leetcodeProfilePublic;

    if (!visibilityChanged) {
      // No visibility change, skip cache rebuild
      return;
    }

    const uid = event.params.uid;
    logger.info("Profile visibility changed, rebuilding cache", {
      uid,
      before: before.leetcodeProfilePublic,
      after: after.leetcodeProfilePublic,
    });

    // Update leaderboards collection to match
    if (after.leetcodeUsername) {
      try {
        await db
          .collection("leaderboards")
          .doc(after.leetcodeUsername)
          .update({
            leetcodeProfilePublic: after.leetcodeProfilePublic,
            lastUpdatedAt: new Date(),
          });
      } catch (error) {
        logger.error("Failed to update leaderboards collection", {uid, error});
        // Continue with cache rebuild even if leaderboards update fails
      }
    }

    // Rebuild cache
    try {
      const {rebuildLeaderboardCacheInternal} = await import("./rebuildLeaderboardCache.js");
      await rebuildLeaderboardCacheInternal();
      logger.info("Cache rebuild complete after visibility change", {uid});
    } catch (error) {
      logger.error("Cache rebuild failed after visibility change", {uid, error});
      throw error;
    }
  }
);
