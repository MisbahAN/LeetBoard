const { getAdmin, getFirestore } = require('./firebaseAdmin');

const admin = getAdmin();
const db = getFirestore();

// Universities
const UNIVERSITIES = [
  'University of Alberta',
  'University of Calgary',
  'University of Waterloo',
  'University of Toronto',
  'University of British Columbia',
  'Simon Fraser University',
  'York University',
  'University of Ottawa',
  'Ontario Tech University',
  'Toronto Metropolitan University',
  'McGill University',
  'McMaster University',
];

const PROGRAMS = [
  'Computer Science',
  'Software Engineering',
  'Computer Engineering',
  'Data Science',
  'Information Systems',
  'Mathematics',
];

const DEGREE_LEVELS = ['bachelors', 'masters', 'phd'];

// Generate random first and last names
const FIRST_NAMES = [
  'Alex', 'Jordan', 'Taylor', 'Morgan', 'Casey', 'Riley', 'Avery', 'Quinn',
  'Jamie', 'Blake', 'Drew', 'Sage', 'Rowan', 'Dakota', 'Skylar', 'Parker',
  'Reese', 'Cameron', 'Kendall', 'Logan', 'Peyton', 'Kai', 'River', 'Hayden',
  'Phoenix', 'Emerson', 'Elliot', 'Finley', 'Sawyer', 'Ellis', 'Remy', 'Marlowe',
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
  'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson',
  'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Thompson', 'White',
  'Harris', 'Clark', 'Lewis', 'Robinson', 'Walker', 'Young', 'Allen', 'King', 'Wright',
];

// Generate LeetCode usernames
function generateUsername(firstName, lastName, index) {
  const patterns = [
    `${firstName.toLowerCase()}${lastName.toLowerCase()}${index}`,
    `${firstName.toLowerCase()}_${lastName.toLowerCase()}`,
    `${firstName.toLowerCase()}${index}`,
    `leetcode_${firstName.toLowerCase()}${index}`,
    `${firstName.toLowerCase()}.${lastName.toLowerCase()}`,
  ];
  return patterns[index % patterns.length];
}

// Generate random avatar URL
function generateAvatar(username) {
  const styles = ['avataaars', 'bottts', 'pixel-art', 'lorelei', 'identicon'];
  const style = styles[Math.floor(Math.random() * styles.length)];
  return `https://api.dicebear.com/7.x/${style}/svg?seed=${username}`;
}

// Generate stats that put misbahan around 65th rank
// We want about 64 users better than misbahan in at least one category
function generateStats(index) {
  // For variety, create different profiles
  const profiles = [
    // Elite users (12 users) - rank 1-12
    { totalSolved: [700, 900], currentStreak: [80, 150], solvedLast30: [40, 60], longestStreak: [100, 200] },
    // Very strong users (24 users) - rank 13-36
    { totalSolved: [500, 700], currentStreak: [50, 80], solvedLast30: [30, 45], longestStreak: [60, 100] },
    // Strong users (35 users) - rank 37-71 (just above and around misbahan)
    { totalSolved: [350, 500], currentStreak: [25, 50], solvedLast30: [20, 35], longestStreak: [40, 70] },
    // Around misbahan's level (8 users) - rank 72-79
    { totalSolved: [300, 350], currentStreak: [15, 25], solvedLast30: [15, 25], longestStreak: [30, 45] },
    // Below misbahan (21 users) - rank 80-100
    { totalSolved: [100, 300], currentStreak: [5, 20], solvedLast30: [5, 20], longestStreak: [10, 35] },
  ];

  let profile;
  if (index < 12) {
    profile = profiles[0];
  } else if (index < 36) {
    profile = profiles[1];
  } else if (index < 71) {
    profile = profiles[2];
  } else if (index < 79) {
    profile = profiles[3];
  } else {
    profile = profiles[4];
  }

  const randomInRange = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  return {
    totalSolved: randomInRange(profile.totalSolved[0], profile.totalSolved[1]),
    currentStreak: randomInRange(profile.currentStreak[0], profile.currentStreak[1]),
    solvedLast30: randomInRange(profile.solvedLast30[0], profile.solvedLast30[1]),
    longestStreak: randomInRange(profile.longestStreak[0], profile.longestStreak[1]),
  };
}

async function seedUsers() {
  console.log('Starting to seed 100 users...');

  const batch = db.batch();
  const users = [];
  const leaderboards = [];
  const universityCount = {};

  // Initialize university count
  UNIVERSITIES.forEach(uni => {
    universityCount[uni] = 0;
  });

  for (let i = 0; i < 100; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
    const lastName = LAST_NAMES[Math.floor(i / FIRST_NAMES.length) % LAST_NAMES.length];
    const username = generateUsername(firstName, lastName, i);
    // Randomly select a university for better distribution
    const university = UNIVERSITIES[Math.floor(Math.random() * UNIVERSITIES.length)];
    universityCount[university]++;
    const program = PROGRAMS[Math.floor(Math.random() * PROGRAMS.length)];
    const degreeLevel = DEGREE_LEVELS[Math.floor(Math.random() * DEGREE_LEVELS.length)];
    const graduationYear = 2025 + Math.floor(Math.random() * 4);
    const stats = generateStats(i);
    const avatar = generateAvatar(username);

    // Create UID (simulate Firebase Auth UID)
    const uid = `generated_user_${i}_${Date.now()}`;

    // User document
    const userDoc = {
      uid,
      email: `${username}@${university.toLowerCase().replace(/ /g, '')}test.com`,
      displayName: `${firstName} ${lastName}`,
      photoURL: avatar,
      universityEmail: `${username}@${university.toLowerCase().replace(/ /g, '')}test.com`,
      emailVerified: true,
      university,
      leetcodeUsername: username,
      leetcodeVerified: true,
      onboardingComplete: true,
      publicProfile: Math.random() > 0.3, // 70% public
      leetcodeProfilePublic: Math.random() > 0.2, // 80% show LeetCode username
      firstName,
      lastName,
      degreeLevel,
      program,
      graduationYear,
      createdAt: admin.firestore.Timestamp.now(),
    };

    // Leaderboard document
    const leaderboardDoc = {
      uid,
      username,
      displayName: `${firstName} ${lastName}`,
      avatar,
      university,
      degreeLevel,
      totalSolved: stats.totalSolved,
      solvedLast30: stats.solvedLast30,
      currentStreak: stats.currentStreak,
      longestStreak: stats.longestStreak,
      graduationYear,
      program,
      publicProfile: userDoc.publicProfile,
      leetcodeProfilePublic: userDoc.leetcodeProfilePublic,
      lastUpdatedAt: admin.firestore.Timestamp.now(),
    };

    users.push({ uid, ...userDoc });
    leaderboards.push({ username, ...leaderboardDoc });

    // Add to batch
    batch.set(db.collection('users').doc(uid), userDoc);
    batch.set(db.collection('leaderboards').doc(username), leaderboardDoc);

    console.log(`Prepared user ${i + 1}/100: ${username} (${university}, totalSolved: ${stats.totalSolved})`);
  }

  // Commit batch
  console.log('\nCommitting batch write...');
  await batch.commit();
  console.log('✅ Successfully seeded 100 users to Firestore!');

  // Show some stats
  console.log('\n📊 Seed Summary:');
  console.log(`Total users created: 100`);
  console.log(`Universities distribution:`);
  UNIVERSITIES.forEach(uni => {
    console.log(`  - ${uni}: ${universityCount[uni]} users`);
  });
  console.log(`Stats range:`);
  console.log(`  - Total Solved: 100-900`);
  console.log(`  - Current Streak: 5-150`);
  console.log(`  - Solved Last 30: 5-60`);
  console.log(`  - Longest Streak: 10-200`);
  console.log('\n💡 Your "misbahan" account should now rank around 65th');
  console.log('   (64 users have better stats in at least one category)');

  process.exit(0);
}

// Run the seed function
seedUsers().catch(error => {
  console.error('Error seeding users:', error);
  process.exit(1);
});
