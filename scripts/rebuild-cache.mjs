import { initializeApp } from 'firebase/app';
import { getFunctions, httpsCallable } from 'firebase/functions';

const firebaseConfig = {
  apiKey: "AIzaSyABX0XGtsKV3Z9rJDaL2f6ccq8SAdNwLgI",
  authDomain: "leetboard-misbahan.firebaseapp.com",
  projectId: "leetboard-misbahan",
  storageBucket: "leetboard-misbahan.firebasestorage.app",
  messagingSenderId: "1068814432068",
  appId: "1:1068814432068:web:a60e3e8ba5e4e9e8e8e8e8"
};

const app = initializeApp(firebaseConfig);
const functions = getFunctions(app, 'us-central1');

async function rebuildCache() {
  try {
    console.log('Calling rebuildLeaderboardCache (which triggers university cache)...');
    const rebuildFn = httpsCallable(functions, 'rebuildLeaderboardCache');
    const result = await rebuildFn();
    console.log('Success!', result.data);
  } catch (error) {
    console.error('Error:', error.message);
    if (error.code) console.error('Code:', error.code);
    if (error.details) console.error('Details:', error.details);
    process.exit(1);
  }
}

rebuildCache();
