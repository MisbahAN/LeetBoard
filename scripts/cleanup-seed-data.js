const { getAdmin, getFirestore } = require('./firebaseAdmin');

const admin = getAdmin();
const db = getFirestore();

async function cleanupSeededUsers() {
  console.log('🗑️  Cleaning up seeded users...');

  // Delete users
  console.log('Deleting users collection...');
  const usersSnapshot = await db.collection('users')
    .where('uid', '>=', 'generated_user_')
    .where('uid', '<', 'generated_user_\uf8ff')
    .get();

  console.log(`Found ${usersSnapshot.size} seeded users to delete`);

  const userBatch = db.batch();
  usersSnapshot.docs.forEach(doc => {
    userBatch.delete(doc.ref);
  });
  await userBatch.commit();
  console.log('✅ Deleted users');

  // Delete leaderboards
  console.log('Deleting leaderboards collection...');
  const leaderboardsSnapshot = await db.collection('leaderboards').get();

  const leaderboardBatch = db.batch();
  let deletedCount = 0;

  for (const doc of leaderboardsSnapshot.docs) {
    const data = doc.data();
    // Delete if UID starts with 'generated_user_'
    if (data.uid && data.uid.startsWith('generated_user_')) {
      leaderboardBatch.delete(doc.ref);
      deletedCount++;
    }
  }

  await leaderboardBatch.commit();
  console.log(`✅ Deleted ${deletedCount} leaderboard entries`);

  console.log('\n✨ Cleanup complete!');
  process.exit(0);
}

cleanupSeededUsers().catch(error => {
  console.error('Error cleaning up:', error);
  process.exit(1);
});
