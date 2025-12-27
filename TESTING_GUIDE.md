# Leaderboard Testing Guide

## Prerequisites
- Firebase emulators installed
- Node.js installed
- Two terminal windows

## Step-by-Step Testing Instructions

### Terminal 1: Start Firebase Emulators

```bash
# Navigate to firebase-functions directory
cd firebase-functions

# Start emulators (Firestore + Functions)
firebase emulators:start --only firestore,functions --project demo-leetboard
```

**Wait for this message:**
```
✔  All emulators ready! It is now safe to connect your app.
│ i  View Emulator UI at http://127.0.0.1:4000/
```

Keep this terminal running.

---

### Terminal 2: Seed Test Data

```bash
# Navigate to functions directory
cd firebase-functions/functions

# Seed 125 test users
node seed-test-data.js
```

**Expected output:**
```
🌱 Seeding test data...
✅ Added 125 users
✅ Added 125 leaderboard entries
✅ Test data seeded successfully!
```

### Rebuild Leaderboard Cache

```bash
# Still in firebase-functions/functions directory
node test-rebuild-cache.js
```

**Expected output:**
```
🔄 Calling rebuildLeaderboardCache...
Response status: 200
✅ Cache rebuilt successfully!
   Total users: 125
```

### Verify Cache (Optional)

```bash
node verify-cache.js
```

**Expected output:**
```
📊 Checking currentStreak:
  ✅ main-currentStreak: 125 users
  ✅ public-currentStreak: 113 users

[... same for other 3 metrics ...]
```

### Start Frontend Dev Server

```bash
# Navigate to frontend directory
cd ../../frontend

# Start dev server
npm run dev
```

**Expected output:**
```
  VITE v... ready in ... ms

  ➜  Local:   http://localhost:5173/
```

---

## Testing Workflow (User Perspective)

### 1. Open Browser
Navigate to: `http://localhost:5173/leaderboard`

### 2. Initial Load
- ✅ Page loads without errors
- ✅ Shows "verified LeetCode students only" subtitle
- ✅ Default sort: "Current streak"
- ✅ Loading spinner appears briefly
- ✅ Leaderboard displays with 50 users on page 1

### 3. Test Sorting
Click "Sort by" dropdown and select each option:
- ✅ **Current streak** - Users sorted by current streak (descending)
- ✅ **Total solved** - Users sorted by total problems solved (descending)
- ✅ **Solved this month** - Users sorted by problems solved in last 30 days (descending)
- ✅ **Longest streak** - Users sorted by longest streak (descending)

Each sort change should:
- Show brief loading state
- Re-render leaderboard instantly
- Reset to page 1

### 4. Test University Filter
Click "Filter" dropdown and select:
- ✅ **University of Alberta** - Shows only UAlberta users, ranks recalculated
- ✅ **University of Calgary** - Shows only UCalgary users
- ✅ **University of Waterloo** - Shows only UWaterloo users
- ✅ **University of Toronto** - Shows only UofT users
- ✅ **University of British Columbia** - Shows only UBC users
- ✅ **All universities** - Shows all users again

When filtering:
- ✅ University column disappears (more space for data)
- ✅ Ranks are recalculated for filtered set
- ✅ Pagination adjusts to filtered user count

### 5. Test Search
Type in search bar:
- ✅ Type "Test User 1" - Autocomplete shows matching users (max 10)
- ✅ Shows rank number next to each result
- ✅ Shows "Private profile" for users without public LeetCode
- ✅ Click on a result:
  - Jumps to that user's page
  - Scrolls to highlight the user's row
  - Search dropdown closes

### 6. Test Pagination
- ✅ Page shows "50 users per page"
- ✅ Page number buttons (1, 2, 3, 4, 5 or adjusted window)
- ✅ Click "Next" - Goes to page 2
- ✅ Click "Previous" - Goes back to page 1
- ✅ Click specific page number - Jumps to that page
- ✅ Buttons disable appropriately (Previous on page 1, Next on last page)

### 7. Test Row Interactions
For **public LeetCode profiles** (most users):
- ✅ Cursor changes to pointer on hover
- ✅ Row background changes on hover
- ✅ Display name turns primary color on hover
- ✅ ExternalLink icon appears on hover
- ✅ Click row - Opens LeetCode profile in new tab

For **private profiles** (~20% of users):
- ✅ Shows "Private profile" instead of @username
- ✅ No cursor pointer
- ✅ No hover effects
- ✅ No ExternalLink icon
- ✅ Click does nothing

### 8. Test Rank Display
- ✅ Rank #1 - Gold trophy icon
- ✅ Rank #2 - Silver trophy icon
- ✅ Rank #3 - Bronze trophy icon
- ✅ Ranks #4+ - Plain numbers

### 9. Test University Logos
When "All universities" filter is active:
- ✅ University column shows logo (24px × 24px) + name
- ✅ Logos are visible and properly sized
- ✅ Hidden on mobile (md: breakpoint)

### 10. Test Responsive Design
Resize browser window:
- ✅ **Desktop (>768px)**: All columns visible
- ✅ **Tablet (640-768px)**: "Solved This Month" and "Longest" columns hidden
- ✅ **Mobile (<640px)**: University, Month, and Longest columns hidden

### 11. Test Current User Pinned Row (Optional)
If you're logged in and outside top 50:
- ✅ On page 1, see separator after top 50
- ✅ Separator shows "X users between ranks"
- ✅ Your user row appears below separator
- ✅ Your row has yellow background (bg-primary/10)

### 12. Test Error States (Optional)
Stop the emulator and reload page:
- ✅ Shows error message: "Failed to load leaderboard. Please try again later."
- ✅ No crash or blank page

---

## Expected Data Patterns

### Test Users:
- **Total users**: 125
- **Universities**: 5 (distributed randomly)
- **Public LeetCode profiles**: ~100 (80%)
- **Private profiles**: ~25 (20%)

### Metrics Ranges:
- **Total Solved**: 50-550 problems
- **Solved Last 30**: 0-49 problems
- **Current Streak**: 0-29 days
- **Longest Streak**: Current streak to 88 days

### Tie-Breaking:
- Users with same metric value get same rank
- Next rank skips appropriately (e.g., two #5s → next is #7)

---

## Cleanup (After Testing)

### Stop all processes:
1. **Terminal 1**: Press `Ctrl+C` to stop emulators
2. **Terminal 2**: Press `Ctrl+C` to stop frontend dev server

### Clear emulator data (optional):
```bash
cd firebase-functions
firebase emulators:start --only firestore,functions --project demo-leetboard --import=./emulator-data --export-on-exit=./emulator-data
```

---

## Troubleshooting

### Emulator won't start:
```bash
# Kill any existing emulator processes
lsof -ti:8080 | xargs kill -9  # Firestore
lsof -ti:5001 | xargs kill -9  # Functions
lsof -ti:4000 | xargs kill -9  # Emulator UI
```

### Cache not building:
- Check emulators are running
- Verify you seeded test data first
- Check console for errors

### Frontend shows "Failed to load":
- Verify emulators are running
- Verify cache was rebuilt successfully
- Check browser console for connection errors
- Ensure you're in DEV mode (emulator connection only works in dev)

### Search not working:
- Type at least 2 characters
- Search is case-insensitive
- Searches both displayName and leetcodeUsername

---

## Success Criteria Checklist

- [ ] Emulators start without errors
- [ ] Test data seeds successfully (125 users)
- [ ] Cache rebuilds successfully (8 documents)
- [ ] Frontend loads leaderboard
- [ ] All 4 sort options work
- [ ] University filter works
- [ ] Search autocomplete works
- [ ] Pagination works
- [ ] Click on public profiles opens LeetCode
- [ ] Private profiles show correctly
- [ ] Trophy icons show for top 3
- [ ] University logos display
- [ ] Responsive design works
- [ ] No console errors

---

## Ready for Production Testing?

When you're ready, let me know and I'll prepare the production configuration!
