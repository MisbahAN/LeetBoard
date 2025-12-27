#!/usr/bin/env node

const { getAdmin, getFirestore } = require("./firebaseAdmin");

async function backfillDegreeLevel() {
  try {
    console.log("🔄 Backfilling degreeLevel to leaderboard documents...");

    const db = getFirestore();

    // Get all leaderboard documents
    const leaderboardsSnapshot = await db.collection("leaderboards").get();
    console.log(`Found ${leaderboardsSnapshot.docs.length} leaderboard documents`);

    let updated = 0;
    let skipped = 0;
    let failed = 0;

    // Process each leaderboard document
    for (const leaderboardDoc of leaderboardsSnapshot.docs) {
      const leaderboardData = leaderboardDoc.data();
      const uid = leaderboardData.uid;

      if (!uid) {
        console.log(`⚠️  Skipping ${leaderboardDoc.id} - no uid field`);
        skipped++;
        continue;
      }

      // Check if degreeLevel already exists
      if (leaderboardData.degreeLevel !== undefined) {
        skipped++;
        continue;
      }

      try {
        // Get corresponding user document
        const userDoc = await db.collection("users").doc(uid).get();

        if (!userDoc.exists) {
          console.log(`⚠️  User ${uid} not found for leaderboard ${leaderboardDoc.id}`);
          skipped++;
          continue;
        }

        const userData = userDoc.data();
        const degreeLevel = userData.degreeLevel ?? null;

        // Update leaderboard document with degreeLevel
        await db.collection("leaderboards").doc(leaderboardDoc.id).update({
          degreeLevel: degreeLevel,
        });

        console.log(`✅ Updated ${leaderboardDoc.id} (${userData.fullName || leaderboardData.displayName}) with degreeLevel: ${degreeLevel}`);
        updated++;
      } catch (error) {
        console.error(`❌ Failed to update ${leaderboardDoc.id}:`, error.message);
        failed++;
      }
    }

    console.log("\n📊 Backfill Summary:");
    console.log(`   - Updated: ${updated}`);
    console.log(`   - Skipped: ${skipped}`);
    console.log(`   - Failed: ${failed}`);
    console.log("\n✅ Backfill complete!");

    process.exit(0);
  } catch (error) {
    console.error("❌ Error during backfill:", error.message);
    process.exit(1);
  }
}

backfillDegreeLevel();
