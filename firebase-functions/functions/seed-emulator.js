/**
 * Seed script for Firebase Emulator with 50+ test users
 */

const admin = require('firebase-admin');

// Initialize with emulator settings
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099';

admin.initializeApp({
  projectId: 'leetboard-misbahan'
});

const db = admin.firestore();
const auth = admin.auth();

const UNIVERSITIES = [
  'University of Alberta',
  'University of Calgary',
  'University of Waterloo',
  'University of Toronto',
  'University of British Columbia',
];

const UNIVERSITY_LOGOS = {
  'University of Alberta': '/university-logos/ualberta.png',
  'University of Calgary': '/university-logos/ucalgary.jpeg',
  'University of Waterloo': '/university-logos/uwaterloo.webp',
  'University of Toronto': '/university-logos/utoronto.png',
  'University of British Columbia': '/university-logos/ubc.png',
};

const FIRST_NAMES = [
  'Misbah', 'Alex', 'Sarah', 'David', 'Emma', 'Michael', 'Olivia', 'James',
  'Sophia', 'William', 'Ava', 'Benjamin', 'Isabella', 'Lucas', 'Mia',
  'Henry', 'Charlotte', 'Alexander', 'Amelia', 'Daniel', 'Harper', 'Matthew',
  'Evelyn', 'Jackson', 'Abigail', 'Sebastian', 'Emily', 'Jack', 'Elizabeth',
  'Aiden', 'Sofia', 'Owen', 'Avery', 'Samuel', 'Ella', 'Joseph', 'Scarlett',
  'Carter', 'Grace', 'Wyatt', 'Chloe', 'John', 'Victoria', 'Luke', 'Riley',
  'Jayden', 'Aria', 'Dylan', 'Lily', 'Grayson', 'Hannah', 'Levi', 'Zoe'
];

const LAST_NAMES = [
  'Ahmed', 'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller',
  'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson',
  'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee',
  'Thompson', 'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis',
  'Robinson', 'Walker', 'Young', 'Allen', 'King', 'Wright', 'Scott', 'Torres',
  'Nguyen', 'Hill', 'Flores', 'Green', 'Adams', 'Nelson', 'Baker', 'Hall',
  'Rivera', 'Campbell', 'Mitchell', 'Carter', 'Roberts'
];

const PROGRAMS = [
  'Computer/Software Engineering',
  'Computer Science',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Data Science',
  'Information Technology'
];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateUID() {
  return `test-${Math.random().toString(36).substr(2, 9)}`;
}

function generateLeetCodeUsername(firstName, lastName) {
  const variants = [
    `${firstName.toLowerCase()}${lastName.toLowerCase()}`,
    `${firstName.toLowerCase()}_${lastName.toLowerCase()}`,
    `${firstName.toLowerCase()}${randomInt(10, 99)}`,
    `${firstName[0].toLowerCase()}${lastName.toLowerCase()}`,
    `${lastName.toLowerCase()}${firstName[0].toLowerCase()}`,
  ];
  return randomChoice(variants);
}

async function seedEmulator() {
  try {
    console.log('🌱 Starting emulator seed with 60+ users...\n');

    // 1. Create your real user first
    console.log('👤 Creating your user...');
    const yourUID = 'YTC4bbCGGCOdOGNuVzRwsyeof9h2';

    try {
      await auth.createUser({
        uid: yourUID,
        email: 'misbahahmed2005@gmail.com',
        displayName: 'Misbah Ahmed',
        emailVerified: true
      });
      console.log('  ✅ Created auth user:', yourUID);
    } catch (error) {
      if (error.code === 'auth/uid-already-exists') {
        console.log('  ℹ️  User already exists');
      } else {
        throw error;
      }
    }

    await db.collection('users').doc(yourUID).set({
      uid: yourUID,
      email: 'misbahahmed2005@gmail.com',
      displayName: 'Misbah Ahmed',
      firstName: 'Misbah',
      lastName: 'Ahmed',
      fullName: 'Misbah Ahmed Nauman',
      photoURL: 'https://lh3.googleusercontent.com/a/ACg8ocJsrRj8ZpDCEDks6AXmdeTHS6GbK7scMadrafhznjVxL9HduCz3=s96-c',
      university: 'University of Alberta',
      universityEmail: 'misbahah@ualberta.ca',
      program: 'Computer/Software Engineering',
      degreeLevel: 'bachelors',
      graduationYear: 2027,
      leetcodeUsername: 'misbahan',
      leetcodeVerified: true,
      leetcodeProfilePublic: false,
      publicProfile: true,
      emailVerified: true,
      onboardingComplete: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Note: Real streak data comes from LeetBoard API, this is just seed data
    await db.collection('leaderboards').doc('misbahan').set({
      uid: yourUID,
      displayName: 'misbahan',
      avatar: null,
      university: 'University of Alberta',
      graduationYear: 2027,
      program: 'Computer/Software Engineering',
      username: 'misbahan',
      totalSolved: 305,
      solvedLast30: 43,
      currentStreak: 49,  // Seed value - real value comes from API refresh
      longestStreak: 49,
      leetcodeProfilePublic: false,
      publicProfile: true,
      lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log('  ✅ Created your profile with correct streak data\n');

    // 2. Generate 60 test users
    console.log('👥 Generating 60 test users...');
    const users = [];

    for (let i = 0; i < 60; i++) {
      const firstName = randomChoice(FIRST_NAMES);
      const lastName = randomChoice(LAST_NAMES);
      const university = randomChoice(UNIVERSITIES);
      const leetcodeUsername = generateLeetCodeUsername(firstName, lastName);
      const uid = generateUID();

      const totalSolved = randomInt(50, 800);
      const solvedLast30 = randomInt(0, Math.min(50, totalSolved));
      const currentStreak = randomInt(0, 100);
      const longestStreak = Math.max(currentStreak, randomInt(currentStreak, 150));
      const publicProfile = Math.random() > 0.3; // 70% public
      const leetcodeProfilePublic = Math.random() > 0.5; // 50% public LeetCode

      users.push({
        uid,
        firstName,
        lastName,
        displayName: `${firstName} ${lastName}`,
        email: `${leetcodeUsername}@test.com`,
        university,
        leetcodeUsername,
        totalSolved,
        solvedLast30,
        currentStreak,
        longestStreak,
        publicProfile,
        leetcodeProfilePublic,
        graduationYear: randomInt(2025, 2029),
        program: randomChoice(PROGRAMS),
      });
    }

    // Create auth users in batches
    for (const user of users) {
      try {
        await auth.createUser({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          emailVerified: true
        });
      } catch (error) {
        if (error.code !== 'auth/uid-already-exists') {
          console.error(`Failed to create auth user ${user.email}:`, error.message);
        }
      }
    }

    // Create Firestore documents in batches
    const batch = db.batch();
    let batchCount = 0;
    const MAX_BATCH = 500;

    for (const user of users) {
      // User profile
      const userRef = db.collection('users').doc(user.uid);
      batch.set(userRef, {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`,
        photoURL: null,
        university: user.university,
        universityEmail: `${user.leetcodeUsername}@${user.university.toLowerCase().replace(/\s+/g, '')}.ca`,
        program: user.program,
        degreeLevel: 'bachelors',
        graduationYear: user.graduationYear,
        leetcodeUsername: user.leetcodeUsername,
        leetcodeVerified: true,
        leetcodeProfilePublic: user.leetcodeProfilePublic,
        publicProfile: user.publicProfile,
        emailVerified: true,
        onboardingComplete: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Leaderboard entry
      const leaderboardRef = db.collection('leaderboards').doc(user.leetcodeUsername);
      batch.set(leaderboardRef, {
        uid: user.uid,
        displayName: user.leetcodeUsername,
        avatar: null,
        university: user.university,
        graduationYear: user.graduationYear,
        program: user.program,
        username: user.leetcodeUsername,
        totalSolved: user.totalSolved,
        solvedLast30: user.solvedLast30,
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
        leetcodeProfilePublic: user.leetcodeProfilePublic,
        publicProfile: user.publicProfile,
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      batchCount += 2;

      if (batchCount >= MAX_BATCH) {
        await batch.commit();
        batchCount = 0;
      }
    }

    if (batchCount > 0) {
      await batch.commit();
    }

    console.log(`  ✅ Created ${users.length} test users\n`);

    // 3. Build leaderboard cache
    console.log('📊 Building leaderboard cache...');

    const allUsers = [
      {
        uid: yourUID,
        displayName: 'misbahan',
        avatar: null,
        university: 'University of Alberta',
        totalSolved: 305,
        solvedLast30: 43,
        currentStreak: 49,
        longestStreak: 49,
        leetcodeProfilePublic: false,
        username: 'misbahan',
        publicProfile: true,
      },
      ...users.map(u => ({
        uid: u.uid,
        displayName: u.leetcodeUsername,
        avatar: null,
        university: u.university,
        totalSolved: u.totalSolved,
        solvedLast30: u.solvedLast30,
        currentStreak: u.currentStreak,
        longestStreak: u.longestStreak,
        leetcodeProfilePublic: u.leetcodeProfilePublic,
        username: u.leetcodeUsername,
        publicProfile: u.publicProfile,
      }))
    ];

    function buildSortedLeaderboard(users, metric) {
      const sorted = users.sort((a, b) => {
        const metricDiff = (b[metric] || 0) - (a[metric] || 0);
        if (metricDiff !== 0) return metricDiff;
        return (a.displayName || '').localeCompare(b.displayName || '');
      });

      let currentRank = 1;
      return sorted.map((user, i) => {
        if (i > 0 && user[metric] !== sorted[i - 1][metric]) {
          currentRank = i + 1;
        }

        return {
          rank: currentRank,
          uid: user.uid,
          displayName: user.displayName,
          avatar: user.avatar,
          university: user.university,
          universityLogo: UNIVERSITY_LOGOS[user.university] || null,
          totalSolved: user.totalSolved,
          solvedLast30: user.solvedLast30,
          currentStreak: user.currentStreak,
          longestStreak: user.longestStreak,
          leetcodeUsername: user.leetcodeProfilePublic ? user.username : null,
        };
      });
    }

    const sortMetrics = ['currentStreak', 'totalSolved', 'solvedLast30', 'longestStreak'];

    for (const metric of sortMetrics) {
      const mainUsers = buildSortedLeaderboard([...allUsers], metric);
      await db.collection('leaderboardCache').doc(`main-${metric}`).set({
        users: mainUsers,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        totalUsers: mainUsers.length
      });

      const publicUsersData = allUsers.filter(u => u.publicProfile === true);
      const publicUsers = buildSortedLeaderboard([...publicUsersData], metric);
      await db.collection('leaderboardCache').doc(`public-${metric}`).set({
        users: publicUsers,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        totalUsers: publicUsers.length
      });
    }

    console.log('  ✅ Created 8 cache documents\n');

    console.log('✅ Emulator seed complete!\n');
    console.log('📝 Summary:');
    console.log(`  - Total users: ${allUsers.length} (1 real + 60 test)`);
    console.log('  - Your stats:');
    console.log('    • Total Solved: 305');
    console.log('    • Solved Last 30: 43');
    console.log('    • Current Streak: 1 🔥');
    console.log('    • Longest Streak: 49 🔥');
    console.log('  - Universities: 5');
    console.log('  - Public profiles: ~70%');
    console.log('  - Public LeetCode: ~50%\n');

  } catch (error) {
    console.error('❌ Error seeding emulator:', error);
    process.exit(1);
  }

  process.exit(0);
}

seedEmulator();
