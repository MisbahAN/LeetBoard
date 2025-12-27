/**
 * Script to verify leaderboard cache documents
 * Run with: node verify-cache.js
 */

const admin = require('firebase-admin');

// Initialize Firebase Admin for emulator
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
admin.initializeApp({ projectId: 'demo-leetboard' });

const db = admin.firestore();

const sortMetrics = ['currentStreak', 'totalSolved', 'solvedLast30', 'longestStreak'];

async function verifyCache() {
  console.log('🔍 Verifying leaderboard cache documents...\n');

  try {
    for (const metric of sortMetrics) {
      console.log(`\n📊 Checking ${metric}:`);

      // Check main cache
      const mainDoc = await db.collection('leaderboardCache').doc(`main-${metric}`).get();
      if (mainDoc.exists) {
        const data = mainDoc.data();
        console.log(`  ✅ main-${metric}: ${data.totalUsers} users`);
        console.log(`     Top 3: ${data.users.slice(0, 3).map(u => `#${u.rank} ${u.displayName} (${u[metric]})`).join(', ')}`);
      } else {
        console.log(`  ❌ main-${metric}: NOT FOUND`);
      }

      // Check public cache
      const publicDoc = await db.collection('leaderboardCache').doc(`public-${metric}`).get();
      if (publicDoc.exists) {
        const data = publicDoc.data();
        console.log(`  ✅ public-${metric}: ${data.totalUsers} users`);
      } else {
        console.log(`  ❌ public-${metric}: NOT FOUND`);
      }
    }

    console.log('\n✅ Cache verification complete!\n');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error verifying cache:', error);
    process.exit(1);
  }
}

verifyCache();
