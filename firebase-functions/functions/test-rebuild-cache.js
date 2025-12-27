/**
 * Script to test rebuildLeaderboardCache function
 * Run with: node test-rebuild-cache.js
 */

const http = require('http');

const FUNCTION_URL = 'http://127.0.0.1:5001/demo-leetboard/us-central1/rebuildLeaderboardCache';

console.log('🔄 Calling rebuildLeaderboardCache...\n');

// Make POST request to Cloud Function
const postData = JSON.stringify({ data: {} });

const options = {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(FUNCTION_URL, options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('Response status:', res.statusCode);
    console.log('Response body:', data);

    try {
      const result = JSON.parse(data);
      if (result.result) {
        console.log('\n✅ Cache rebuilt successfully!');
        console.log('   Total users:', result.result.totalUsers);
      } else if (result.error) {
        console.error('\n❌ Error:', result.error.message);
      }
    } catch (err) {
      console.error('\n❌ Failed to parse response:', err.message);
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Request failed:', error.message);
});

req.write(postData);
req.end();
