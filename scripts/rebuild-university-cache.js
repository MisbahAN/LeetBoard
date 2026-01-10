const { getAdmin } = require('./firebaseAdmin');

async function rebuildCache() {
  try {
    const admin = getAdmin();
    const db = admin.firestore();

    console.log('Reading leaderboards collection...');
    const leaderboardsSnapshot = await db.collection('leaderboards').get();
    console.log(`Found ${leaderboardsSnapshot.size} users in leaderboards`);

    if (leaderboardsSnapshot.empty) {
      console.log('No users found in leaderboards - nothing to aggregate');
      return;
    }

    // Group users by university
    const universityMap = new Map();

    for (const doc of leaderboardsSnapshot.docs) {
      const data = doc.data();
      const university = data.university;

      if (!university) continue;

      if (!universityMap.has(university)) {
        universityMap.set(university, { users: [] });
      }

      // Get user document for avatar fallback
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

    console.log(`Found ${universityMap.size} universities`);

    // Calculate aggregates for each university
    const universityStandings = [];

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
        universityLogo: getUniversityLogo(universityName),
        totalSolved,
        totalSolvedLast30,
        activeStudentCount,
        avgSolvedPerActiveStudent,
        longestStreakRecord,
        currentStreakLeader,
        individualTotalSolvedRecord
      });
    }

    // Build and write cache documents
    const sortMetrics = ['totalSolved', 'totalSolvedLast30', 'avgPerStudent', 'activeStudents'];

    for (const metric of sortMetrics) {
      const sorted = buildSortedStandings(universityStandings, metric);

      await db.collection('universityStandingsCache').doc(`main-${metric}`).set({
        universities: sorted,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        totalUniversities: sorted.length
      });

      console.log(`Created cache document: main-${metric}`);
    }

    console.log('Success! University standings cache rebuilt.');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

function getUniversityLogo(universityName) {
  const SUPPORTED_UNIVERSITIES = [
    { name: "University of Alberta", logo: "/university-logos/ualberta.png" },
    { name: "University of Calgary", logo: "/university-logos/ucalgary.jpeg" },
    { name: "University of Waterloo", logo: "/university-logos/uwaterloo.webp" },
    { name: "University of Toronto", logo: "/university-logos/utoronto.png" },
    { name: "University of British Columbia", logo: "/university-logos/ubc.png" },
    { name: "Simon Fraser University", logo: "/university-logos/sfu.png" },
    { name: "York University", logo: "/university-logos/yorku.png" },
    { name: "University of Ottawa", logo: "/university-logos/uottawa.svg" },
    { name: "Ontario Tech University", logo: "/university-logos/ontariotechu.png" },
    { name: "Toronto Metropolitan University", logo: "/university-logos/tmu.png" },
    { name: "McGill University", logo: "/university-logos/mcgill.svg" },
    { name: "McMaster University", logo: "/university-logos/mcmaster.svg" }
  ];

  const uni = SUPPORTED_UNIVERSITIES.find(u => u.name === universityName);
  return uni ? uni.logo : "";
}

function buildSortedStandings(standings, metric) {
  // Map metric names to actual property names
  const metricMap = {
    'totalSolved': 'totalSolved',
    'totalSolvedLast30': 'totalSolvedLast30',
    'avgPerStudent': 'avgSolvedPerActiveStudent',
    'activeStudents': 'activeStudentCount'
  };

  const actualMetric = metricMap[metric] || metric;

  // Sort descending by metric
  const sorted = [...standings].sort((a, b) => {
    const aValue = a[actualMetric];
    const bValue = b[actualMetric];

    if (bValue !== aValue) {
      return bValue - aValue;
    }

    // Tie-breaker: alphabetical by university name
    return a.universityName.localeCompare(b.universityName);
  });

  // Assign ranks (handle ties)
  let currentRank = 1;
  return sorted.map((standing, index) => {
    if (index > 0 && standing[actualMetric] !== sorted[index - 1][actualMetric]) {
      currentRank = index + 1;
    }
    return {...standing, rank: currentRank};
  });
}

rebuildCache();
