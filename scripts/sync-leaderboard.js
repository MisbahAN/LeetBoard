#!/usr/bin/env node

const { getAdmin, getFirestore } = require('./firebaseAdmin');

async function syncLeaderboard() {
  try {
    console.log('🔄 Syncing leaderboard cache...');

    const admin = getAdmin();
    const db = getFirestore();

    // Get the rebuildLeaderboardCache cloud function URL
    const projectId = 'leetboard-misbahan';
    const region = 'us-central1';
    const functionName = 'rebuildLeaderboardCache';

    const url = `https://${region}-${projectId}.cloudfunctions.net/${functionName}`;

    console.log(`📡 Calling cloud function: ${url}`);

    // Use Firebase Admin to authenticate the request
    const { GoogleAuth } = require('google-auth-library');
    const auth = new GoogleAuth();
    const client = await auth.getIdTokenClient(url);

    const response = await client.request({
      url,
      method: 'POST',
      data: {},
    });

    console.log('✅ Leaderboard cache synced successfully!');
    console.log('Response:', response.data);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error syncing leaderboard:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

syncLeaderboard();
