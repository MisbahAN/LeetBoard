# Production Deployment Checklist

## Prerequisites

### 1. Set Firebase API Secret
The scheduled function needs the LeetBoard API key:

```bash
cd firebase-functions
firebase functions:secrets:set LEETBOARD_API_KEY
# Enter your API key when prompted
```

### 2. Verify Firebase Project
```bash
firebase projects:list
firebase use production  # or your production project alias
```

---

## Deployment Steps

### Step 1: Deploy Cloud Functions

```bash
cd firebase-functions

# Deploy both leaderboard functions
firebase deploy --only functions:rebuildLeaderboardCache,functions:refreshLeaderboardData

# Expected output:
# ✔  functions[rebuildLeaderboardCache(us-central1)] Successful...
# ✔  functions[refreshLeaderboardData(us-central1)] Successful...
```

### Step 2: Deploy Firestore Security Rules

```bash
# Still in firebase-functions directory
firebase deploy --only firestore:rules

# Expected output:
# ✔  firestore: released rules...
```

### Step 3: Initial Cache Build

After deployment, manually trigger the cache rebuild (one-time setup):

**Option A: Firebase Console**
1. Go to Firebase Console → Functions
2. Find `rebuildLeaderboardCache`
3. Click "Test function"
4. Leave data empty: `{}`
5. Click "Test the function"

**Option B: gcloud CLI**
```bash
gcloud functions call rebuildLeaderboardCache \
  --region=us-central1 \
  --data '{}'
```

**Option C: curl**
```bash
# Get your project ID first
PROJECT_ID=$(firebase use)

curl -X POST \
  "https://us-central1-${PROJECT_ID}.cloudfunctions.net/rebuildLeaderboardCache" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### Step 4: Verify Cache Creation

Check Firestore console:
1. Go to Firebase Console → Firestore Database
2. Look for `leaderboardCache` collection
3. Should see 8 documents:
   - `main-currentStreak`
   - `main-totalSolved`
   - `main-solvedLast30`
   - `main-longestStreak`
   - `public-currentStreak`
   - `public-totalSolved`
   - `public-solvedLast30`
   - `public-longestStreak`

### Step 5: Verify Scheduled Function

Check Cloud Scheduler:
1. Go to Google Cloud Console → Cloud Scheduler
2. Should see `firebase-schedule-refreshLeaderboardData-us-central1`
3. Schedule: `0 * * * *` (hourly)
4. Status: Enabled

**Optional: Test the scheduler manually**
```bash
gcloud scheduler jobs run firebase-schedule-refreshLeaderboardData-us-central1 \
  --location=us-central1
```

### Step 6: Deploy Frontend

```bash
cd frontend

# Build for production
npm run build

# Deploy to Firebase Hosting
firebase deploy --only hosting

# Expected output:
# ✔  hosting: Deploy complete!
# ✔  Deploy complete!
```

### Step 7: Test Production Leaderboard

1. Visit your production URL: `https://your-project.web.app/leaderboard`
2. Verify:
   - ✅ Page loads without errors
   - ✅ Shows real user data (not test data)
   - ✅ Sorting works (4 options)
   - ✅ University filter works
   - ✅ Search works
   - ✅ Pagination works
   - ✅ Clicking public profiles opens LeetCode
   - ✅ Private profiles show "Private profile"
   - ✅ No console errors

---

## Monitoring

### Check Function Logs

```bash
# View rebuildLeaderboardCache logs
firebase functions:log --only rebuildLeaderboardCache

# View refreshLeaderboardData logs
firebase functions:log --only refreshLeaderboardData
```

### Check Cloud Scheduler Execution

Go to Cloud Scheduler in Google Cloud Console:
- Should run every hour
- Check execution history for any failures
- First run should be at the top of the next hour

### Monitor Firestore Usage

Firebase Console → Firestore Database → Usage:
- Watch for unusual read/write patterns
- Cache should minimize reads (1 read per sort change)
- Writes should be 8 docs/hour (from scheduled function)

---

## Rollback Plan

If something goes wrong:

### Rollback Functions
```bash
cd firebase-functions
firebase deploy --only functions:rebuildLeaderboardCache,functions:refreshLeaderboardData
# Deploy from previous commit
```

### Disable Scheduled Function
```bash
gcloud scheduler jobs pause firebase-schedule-refreshLeaderboardData-us-central1 \
  --location=us-central1
```

### Rollback Frontend
```bash
cd frontend
git checkout <previous-commit>
npm run build
firebase deploy --only hosting
```

---

## Post-Deployment Validation

### 1. Verify Cache Updates Hourly
- Note the current hour
- Wait for next hour
- Check Firestore `leaderboardCache` documents
- Verify `lastUpdated` timestamp changed

### 2. Verify User Data is Fresh
- Check a user's LeetCode profile
- Solve a new problem
- Wait for next hourly refresh
- Verify leaderboard reflects the change

### 3. Verify All Universities Work
Test filter for each university:
- University of Alberta
- University of Calgary
- University of Waterloo
- University of Toronto
- University of British Columbia

### 4. Check Performance
- Leaderboard should load in < 2 seconds
- Sort changes should be instant
- Filter changes should be instant
- Search should have < 100ms latency

---

## Troubleshooting

### "Leaderboard data not available"
- Cache documents missing
- Run `rebuildLeaderboardCache` manually (Step 3)
- Check Firestore rules allow authenticated reads

### Scheduled function not running
- Check Cloud Scheduler is enabled
- Verify `LEETBOARD_API_KEY` secret is set
- Check function logs for errors

### Stale data (not updating hourly)
- Check Cloud Scheduler execution history
- Verify function has correct timeout (540s)
- Check API rate limiting

### High Firestore costs
- Should be ~1 read per user per page load
- Cache should minimize queries
- If reads are high, check for infinite loops in frontend

---

## Success Criteria

- [ ] All functions deployed successfully
- [ ] Firestore rules deployed
- [ ] Cache documents created (8 total)
- [ ] Scheduled function running hourly
- [ ] Frontend deployed to hosting
- [ ] Leaderboard loads in production
- [ ] All features work (sort, filter, search, pagination)
- [ ] No console errors
- [ ] No Firestore permission errors
- [ ] Data updates hourly
- [ ] Performance is acceptable (< 2s load)

---

## Notes

- **First hourly update**: Will happen at the top of the next hour after deployment
- **API Key**: Keep `LEETBOARD_API_KEY` secret secure, never commit to git
- **Costs**: Monitor Firebase usage, especially Firestore reads and function invocations
- **Scaling**: Current setup handles 125+ users. For 1000+ users, may need to optimize batch sizes

When everything is verified working, mark this deployment as complete! 🚀
