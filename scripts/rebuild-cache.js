#!/usr/bin/env node

const { getAdmin, getFirestore } = require('./firebaseAdmin');

const admin = getAdmin();
const db = getFirestore();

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
  const sorted = users.sort((a, b) => {
    const metricDiff = (b[metric] || 0) - (a[metric] || 0);
    if (metricDiff !== 0) return metricDiff;
    return (a.displayName || '').localeCompare(b.displayName || '');
  });

  let currentRank = 1;
  const rankedUsers = [];

  for (let i = 0; i < sorted.length; i++) {
    const user = sorted[i];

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

// Build sorted university standings
function buildSortedUniversityStandings(standings, metric) {
  const metricMap = {
    'totalSolved': 'totalSolved',
    'totalSolvedLast30': 'totalSolvedLast30',
    'avgPerStudent': 'avgSolvedPerActiveStudent',
    'activeStudents': 'activeStudentCount'
  };

  const actualMetric = metricMap[metric] || metric;

  const sorted = [...standings].sort((a, b) => {
    const aValue = a[actualMetric];
    const bValue = b[actualMetric];

    if (bValue !== aValue) {
      return bValue - aValue;
    }

    return a.universityName.localeCompare(b.universityName);
  });

  let currentRank = 1;
  return sorted.map((standing, index) => {
    if (index > 0 && standing[actualMetric] !== sorted[index - 1][actualMetric]) {
      currentRank = index + 1;
    }
    return {...standing, rank: currentRank};
  });
}

async function syncLeaderboard() {
  try {
    console.log('🔄 Syncing leaderboard cache...');

    const leaderboardsSnapshot = await db.collection('leaderboards').get();

    const usersSnapshot = await db.collection('users').get();
    const usersMap = new Map();
    usersSnapshot.docs.forEach((doc) => {
      usersMap.set(doc.id, doc.data());
    });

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

    console.log(`   Found ${allUsers.length} users in leaderboards collection`);

    const sortMetrics = [
      'currentStreak',
      'totalSolved',
      'solvedLast30',
      'longestStreak',
    ];

    const cacheWrites = [];

    for (const metric of sortMetrics) {
      const mainUsers = buildSortedLeaderboard(allUsers, metric);

      cacheWrites.push(
        db.collection('leaderboardCache').doc(`main-${metric}`).set({
          users: mainUsers,
          lastUpdated: new Date(),
          totalUsers: mainUsers.length,
        })
      );

      const publicUsers = buildSortedLeaderboard(allUsers, metric);

      cacheWrites.push(
        db.collection('leaderboardCache').doc(`public-${metric}`).set({
          users: publicUsers,
          lastUpdated: new Date(),
          totalUsers: publicUsers.length,
        })
      );
    }

    const results = await Promise.allSettled(cacheWrites);
    const failures = results.filter((r) => r.status === 'rejected');

    if (failures.length > 0) {
      throw new Error(`Failed to write ${failures.length}/${results.length} cache documents`);
    }

    console.log('✅ Leaderboard cache synced');
    console.log(`   Created 8 cache documents (4 metrics × 2 visibility levels)`);
  } catch (error) {
    console.error('❌ Error syncing leaderboard:', error.message);
    throw error;
  }
}

async function rebuildUniversityCache() {
  try {
    console.log('🔄 Rebuilding university standings cache...');

    const leaderboardsSnapshot = await db.collection('leaderboards').get();
    console.log(`   Found ${leaderboardsSnapshot.size} users in leaderboards`);

    if (leaderboardsSnapshot.empty) {
      console.log('   No users found - skipping university cache');
      return;
    }

    const universityMap = new Map();

    for (const doc of leaderboardsSnapshot.docs) {
      const data = doc.data();
      const university = data.university;

      if (!university) continue;

      if (!universityMap.has(university)) {
        universityMap.set(university, { users: [] });
      }

      const userDoc = await db.collection('users').doc(data.uid).get();
      const userData = userDoc.data();
      const avatar = data.avatar || userData?.leetcodeAvatar || userData?.photoURL || null;

      universityMap.get(university).users.push({
        uid: data.uid,
        displayName: data.displayName,
        avatar,
        username: data.username,
        totalSolved: data.totalSolved || 0,
        solvedLast30: data.solvedLast30 || 0,
        currentStreak: data.currentStreak || 0,
        longestStreak: data.longestStreak || 0,
        leetcodeProfilePublic: data.leetcodeProfilePublic || false
      });
    }

    console.log(`   Found ${universityMap.size} universities`);

    const universityStandings = [];

    for (const [universityName, {users}] of universityMap.entries()) {
      const totalSolved = users.reduce((sum, u) => sum + u.totalSolved, 0);
      const totalSolvedLast30 = users.reduce((sum, u) => sum + u.solvedLast30, 0);
      const activeStudentCount = users.length;
      const avgSolvedPerActiveStudent = activeStudentCount > 0
        ? Math.round(totalSolved / activeStudentCount)
        : 0;

      const longestStreakUser = users.reduce((max, u) =>
        u.longestStreak > max.longestStreak ? u : max
      );
      const currentStreakUser = users.reduce((max, u) =>
        u.currentStreak > max.currentStreak ? u : max
      );
      const totalSolvedUser = users.reduce((max, u) =>
        u.totalSolved > max.totalSolved ? u : max
      );

      const createRecordHolder = (user) => ({
        value: 0,
        userId: user.uid,
        displayName: user.displayName,
        leetcodeUsername: user.leetcodeProfilePublic ? user.username : null,
        avatar: user.avatar,
        isPublic: user.leetcodeProfilePublic
      });

      const longestStreakRecord = createRecordHolder(longestStreakUser);
      longestStreakRecord.value = longestStreakUser.longestStreak;

      const currentStreakLeader = createRecordHolder(currentStreakUser);
      currentStreakLeader.value = currentStreakUser.currentStreak;

      const individualTotalSolvedRecord = createRecordHolder(totalSolvedUser);
      individualTotalSolvedRecord.value = totalSolvedUser.totalSolved;

      universityStandings.push({
        rank: 0,
        universityName,
        universityLogo: UNIVERSITY_LOGOS[universityName] || '',
        totalSolved,
        totalSolvedLast30,
        activeStudentCount,
        avgSolvedPerActiveStudent,
        longestStreakRecord,
        currentStreakLeader,
        individualTotalSolvedRecord
      });
    }

    const sortMetrics = ['totalSolved', 'totalSolvedLast30', 'avgPerStudent', 'activeStudents'];

    for (const metric of sortMetrics) {
      const sorted = buildSortedUniversityStandings(universityStandings, metric);

      await db.collection('universityStandingsCache').doc(`main-${metric}`).set({
        universities: sorted,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        totalUniversities: sorted.length
      });
    }

    console.log('✅ University standings cache rebuilt');
    console.log(`   Created 4 cache documents (1 per metric)`);
  } catch (error) {
    console.error('❌ Error rebuilding university cache:', error.message);
    throw error;
  }
}

async function runAll() {
  try {
    console.log('🚀 Starting cache rebuild...\n');
    await syncLeaderboard();
    console.log();
    await rebuildUniversityCache();
    console.log('\n✅ All caches rebuilt successfully!');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Cache rebuild failed:', error);
    process.exit(1);
  }
}

runAll();
