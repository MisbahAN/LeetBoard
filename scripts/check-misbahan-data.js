#!/usr/bin/env node

const { getAdmin, getFirestore } = require("./firebaseAdmin");

const admin = getAdmin();
const db = getFirestore();

async function checkData() {
  // Check leaderboard document
  const leaderboardDoc = await db.collection("leaderboards").doc("misbahan").get();

  if (leaderboardDoc.exists) {
    const data = leaderboardDoc.data();
    console.log("=== Firestore leaderboards/misbahan ===");
    console.log(`Current Streak: ${data.currentStreak}`);
    console.log(`Total Solved: ${data.totalSolved}`);
    console.log(`Solved Last 30: ${data.solvedLast30}`);
    console.log(`Longest Streak: ${data.longestStreak}`);
    const lastUpdated = data.lastUpdatedAt;
    if (lastUpdated && lastUpdated.toDate) {
      console.log(`Last Updated: ${lastUpdated.toDate().toISOString()}`);
    } else {
      console.log(`Last Updated: ${lastUpdated}`);
    }
  } else {
    console.log("misbahan document not found in leaderboards collection");
  }

  process.exit(0);
}

checkData().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});
