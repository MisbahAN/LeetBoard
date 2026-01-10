#!/usr/bin/env node

const { getAdmin, getFirestore } = require("./firebaseAdmin");
const { FieldValue } = require("firebase-admin/firestore");

const UNIVERSITY_LOGOS = {
  'University of Alberta': '/university-logos/ualberta.png',
  'University of Calgary': '/university-logos/ucalgary.jpeg',
  'University of Waterloo': '/university-logos/uwaterloo.webp',
  'University of Toronto': '/university-logos/utoronto.png',
  'University of British Columbia': '/university-logos/ubc.png',
  'York University': '/university-logos/yorku.png',
  'Simon Fraser University': '/university-logos/sfu.png',
  'University of Ottawa': '/university-logos/uottawa.svg',
  'Ontario Tech University': '/university-logos/ontariotechu.png',
  'Toronto Metropolitan University': '/university-logos/tmu.png',
  'McGill University': '/university-logos/mcgill.svg',
  'McMaster University': '/university-logos/mcmaster.svg',
};

// Build sorted leaderboard matching the cloud function logic
function buildSortedLeaderboard(users, metric) {
  // Sort by metric (descending), then by displayName (ascending) for ties
  const sorted = users.sort((a, b) => {
    const metricDiff = (b[metric] || 0) - (a[metric] || 0);
    if (metricDiff !== 0) return metricDiff;
    return (a.displayName || '').localeCompare(b.displayName || '');
  });

  // Assign ranks (ties get same rank, next rank skips)
  let currentRank = 1;
  const rankedUsers = [];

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
      universityLogo: user.university ? (UNIVERSITY_LOGOS[user.university] || null) : null,
      totalSolved: user.totalSolved || 0,
      solvedLast30: user.solvedLast30 || 0,
      currentStreak: user.currentStreak || 0,
      longestStreak: user.longestStreak || 0,
      leetcodeUsername: user.leetcodeProfilePublic ? (user.username || null) : null,
      leetcodeProfilePublic: user.leetcodeProfilePublic || false,
      degreeLevel: user.degreeLevel,
      program: user.program,
      graduationYear: user.graduationYear,
      publicProfile: user.publicProfile || false,
    });
  }

  return rankedUsers;
}

async function syncLeaderboard() {
  try {
    console.log("🔄 Syncing leaderboard cache...");

    const db = getFirestore();

    // 1. Read ALL users from leaderboards collection
    const leaderboardsSnapshot = await db.collection("leaderboards").get();

    // Also fetch all users for backfilling missing fields
    const usersSnapshot = await db.collection("users").get();
    const usersMap = new Map();
    usersSnapshot.docs.forEach((doc) => {
      usersMap.set(doc.id, doc.data());
    });

    // Validate and parse Firestore documents
    const allUsers = leaderboardsSnapshot.docs.map((doc) => {
      const data = doc.data();
      const userData = usersMap.get(data.uid);

      const user = {
        uid: data.uid,
        displayName: data.displayName,
        avatar: data.avatar ?? null,
        university: data.university ?? 'Unknown',
        totalSolved: data.totalSolved ?? 0,
        solvedLast30: data.solvedLast30 ?? 0,
        currentStreak: data.currentStreak ?? 0,
        longestStreak: data.longestStreak ?? 0,
        leetcodeProfilePublic: data.leetcodeProfilePublic ?? false,
        username: data.username ?? null,
        publicProfile: data.publicProfile ?? false,
      };

      // Backfill optional fields from users collection if missing in leaderboards
      // Avatar: prefer leaderboards.avatar, fallback to users.leetcodeAvatar, then users.photoURL
      if (!user.avatar && userData) {
        user.avatar = userData.leetcodeAvatar ?? userData.photoURL ?? null;
      }

      if (data.degreeLevel !== undefined) {
        user.degreeLevel = data.degreeLevel;
      } else if (userData?.degreeLevel !== undefined) {
        user.degreeLevel = userData.degreeLevel;
      }

      if (data.program !== undefined) {
        user.program = data.program;
      } else if (userData?.program !== undefined) {
        user.program = userData.program;
      }

      if (data.graduationYear !== undefined) {
        user.graduationYear = data.graduationYear;
      } else if (userData?.graduationYear !== undefined) {
        user.graduationYear = userData.graduationYear;
      }

      return user;
    });

    console.log(`Found ${allUsers.length} users in leaderboards collection`);

    if (allUsers.length === 0) {
      console.warn("⚠️  No users found - creating empty cache documents");
    }

    const sortMetrics = [
      "currentStreak",
      "totalSolved",
      "solvedLast30",
      "longestStreak",
    ];

    const cacheWrites = [];

    // 2. For each sort metric, build main and public caches
    for (const metric of sortMetrics) {
      // Build main leaderboard (all verified users)
      const mainUsers = buildSortedLeaderboard(allUsers, metric);

      cacheWrites.push(
        db.collection("leaderboardCache").doc(`main-${metric}`).set({
          users: mainUsers,
          lastUpdated: new Date(),
          totalUsers: mainUsers.length,
        })
      );

      // Build public leaderboard (all users - publicProfile no longer used for filtering)
      const publicUsers = buildSortedLeaderboard(allUsers, metric);

      cacheWrites.push(
        db.collection("leaderboardCache").doc(`public-${metric}`).set({
          users: publicUsers,
          lastUpdated: new Date(),
          totalUsers: publicUsers.length,
        })
      );
    }

    // Write all cache documents with failure handling
    const results = await Promise.allSettled(cacheWrites);

    const failures = results.filter((r) => r.status === "rejected");
    if (failures.length > 0) {
      console.error(`${failures.length} cache writes failed`);
      throw new Error(
        `Failed to write ${failures.length}/${results.length} cache documents`
      );
    }

    console.log("✅ Leaderboard cache synced successfully!");
    console.log(`   - Processed ${allUsers.length} users`);
    console.log(
      `   - Created 8 cache documents (4 metrics × 2 visibility levels)`
    );

    process.exit(0);
  } catch (error) {
    console.error("❌ Error syncing leaderboard:", error.message);
    process.exit(1);
  }
}

syncLeaderboard();
