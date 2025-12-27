/**
 * Script to seed test data for leaderboard testing
 * Run with: node scripts/seed-test-data.js
 *
 * Make sure Firebase emulators are running first!
 */

const admin = require('firebase-admin');

// Initialize Firebase Admin for emulator
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
admin.initializeApp({ projectId: 'demo-leetboard' });

const db = admin.firestore();

// Sample universities
const universities = [
  'University of Alberta',
  'University of Calgary',
  'University of Waterloo',
  'University of Toronto',
  'University of British Columbia'
];

// Generate test users
function generateTestUsers(count) {
  const users = [];

  for (let i = 1; i <= count; i++) {
    const university = universities[Math.floor(Math.random() * universities.length)];
    const totalSolved = Math.floor(Math.random() * 500) + 50;
    const solvedLast30 = Math.floor(Math.random() * 50);
    const currentStreak = Math.floor(Math.random() * 30);
    const longestStreak = Math.floor(Math.random() * 60) + currentStreak;

    users.push({
      uid: `user-${i}`,
      displayName: `Test User ${i}`,
      avatar: i % 3 === 0 ? `https://i.pravatar.cc/150?u=${i}` : null,
      university,
      totalSolved,
      solvedLast30,
      currentStreak,
      longestStreak,
      leetcodeProfilePublic: i % 5 !== 0, // 80% public profiles
      username: i % 5 !== 0 ? `testuser${i}` : null,
      publicProfile: i % 10 !== 0 // 90% show on landing page
    });
  }

  return users;
}

async function seedData() {
  console.log('🌱 Seeding test data...\n');

  try {
    // Generate 125 test users
    const testUsers = generateTestUsers(125);

    // Add users collection
    console.log('Adding users to users collection...');
    const batch = db.batch();
    testUsers.forEach(user => {
      const userRef = db.collection('users').doc(user.uid);
      batch.set(userRef, {
        displayName: user.displayName,
        avatar: user.avatar,
        university: user.university,
        leetcodeVerified: true,
        leetcodeUsername: user.username,
        leetcodeProfilePublic: user.leetcodeProfilePublic,
        publicProfile: user.publicProfile,
        email: `${user.uid}@example.com`
      });
    });
    await batch.commit();
    console.log(`✅ Added ${testUsers.length} users\n`);

    // Add leaderboards collection
    console.log('Adding stats to leaderboards collection...');
    const batch2 = db.batch();
    testUsers.forEach(user => {
      const leaderboardRef = db.collection('leaderboards').doc(user.uid);
      batch2.set(leaderboardRef, {
        displayName: user.displayName,
        avatar: user.avatar,
        university: user.university,
        totalSolved: user.totalSolved,
        solvedLast30: user.solvedLast30,
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
        leetcodeProfilePublic: user.leetcodeProfilePublic,
        username: user.username,
        publicProfile: user.publicProfile
      });
    });
    await batch2.commit();
    console.log(`✅ Added ${testUsers.length} leaderboard entries\n`);

    console.log('✅ Test data seeded successfully!');
    console.log('\n📊 Summary:');
    console.log(`   Total users: ${testUsers.length}`);
    console.log(`   Public profiles: ${testUsers.filter(u => u.leetcodeProfilePublic).length}`);
    console.log(`   Private profiles: ${testUsers.filter(u => !u.leetcodeProfilePublic).length}`);
    console.log(`   Universities: ${universities.length}`);
    console.log('\n💡 Next step: Call rebuildLeaderboardCache function to generate cache\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding data:', error);
    process.exit(1);
  }
}

seedData();
