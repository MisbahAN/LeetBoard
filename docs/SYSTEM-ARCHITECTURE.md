# LeetBoard System Architecture - Complete Guide

## Overview

LeetBoard is a university-only competitive programming leaderboard. Users log in via Google, verify their university email, link their LeetCode profile, and compete on global/university-specific leaderboards. The system syncs data hourly and provides manual refresh capability.

---

## Core Components

### 1. **Frontend (React + Vite on Vercel)**
- **Location**: Vercel CDN (deployed from `/frontend` directory)
- **Purpose**: User-facing interface
- **What it does**:
  - Renders login page, onboarding flow, dashboard, leaderboards, settings
  - Makes HTTPS calls to Firebase Cloud Functions
  - Reads cached data directly from Firestore (leaderboardCache, universityStandingsCache)
  - Manages local state: auth, user profile, UI state
- **Technologies**: React 18, TypeScript, Tailwind CSS, Firebase SDK (Auth + Firestore)
- **Entry point**: `src/main.tsx` → `src/App.tsx` → React Router for page navigation

### 2. **Firebase Cloud Functions (TypeScript on Google Cloud)**
- **Location**: Google Cloud (deployed from `/firebase-functions/functions/src/index.ts`)
- **Purpose**: Backend business logic, API gateway, data processing
- **What it does**:
  - Handles authentication: email verification, LeetCode code generation
  - Syncs user data from Render LeetCode API → Firestore
  - Computes aggregates: streaks, solved counts, rankings
  - Rebuilds leaderboard cache documents
  - Manages visibility settings
  - Triggers email sending
- **Invocation methods**:
  - **HTTP Callable**: Frontend calls directly (`httpsCallable()`)
  - **Pub/Sub Scheduled**: Hourly refresh (Cloud Scheduler)
  - **Firestore Triggers**: Real-time updates when user profile changes

### 3. **Firestore Database (NoSQL, Google Cloud)**
- **Location**: Google Cloud, nam5 region
- **Purpose**: Central data storage
- **What it stores**:
  - **users**: Auth, email verification, profile info, visibility settings
  - **userProfiles**: Cached LeetCode profile snapshot
  - **userCalendars**: Heatmap data (submission calendar, streaks)
  - **userBadges**: Earned badges
  - **leaderboards**: User stats with rankings
  - **leaderboardCache**: Pre-sorted leaderboard snapshots (8 documents, 4 metrics × 2 visibility levels)
  - **universityStandingsCache**: Pre-computed university rankings
  - **rooms**: Private competition groups
  - **roomMembers**: Room membership tracking
  - **emailVerifications**: Verification tokens (Cloud Functions only)
  - **leetcodeVerifications**: LeetCode verification codes (Cloud Functions only)
  - **mail**: Email queue for Firebase Trigger Email extension
- **Security**: Firestore Security Rules enforce access control (users can only read/write their own data, certain fields protected)

### 4. **Render LeetCode API (Hosted on Render)**
- **Location**: `https://leetboard-ccvm.onrender.com`
- **Purpose**: Private LeetCode data scraper/API
- **What it does**:
  - Accepts LeetCode username + API key
  - Fetches real LeetCode profile data (problems solved, streaks, badges, heatmap)
  - Returns JSON with user stats
- **Endpoints**:
  - `/:username` - Basic profile
  - `/:username/profile` - Full stats
  - `/:username/calendar?year=YYYY` - Heatmap data
  - `/:username/badges` - Badge list
  - `/:username/acSubmission` - Recent submissions
- **Authentication**: Requires header `x-api-key: <SECRET>`
- **Why external?**: LeetCode blocks direct API access; this service acts as a proxy

### 5. **Firebase Extensions (Trigger Email)**
- **Type**: Official Firebase extension (firestore-send-email)
- **Purpose**: SMTP email delivery
- **What it does**:
  - Watches Firestore `mail` collection
  - When Cloud Functions write to `mail` collection, extension automatically sends email
  - Tracks delivery status (PENDING → PROCESSING → SUCCESS/ERROR)
- **Used for**:
  - University email verification (magic link)
  - Future: password resets, notifications
- **SMTP Provider**: Firebase-configured (Gmail-based or custom SMTP)

### 6. **Google OAuth 2.0**
- **Purpose**: User authentication
- **What it does**:
  - Handles login via Google account
  - Returns ID token to Firebase Auth
  - Firebase Auth creates `users` Firestore document
- **Data captured**: Google email, display name, profile photo

---

## Data Flows

### **Flow 1: User Authentication & Onboarding**

```
1. User clicks "Continue with Google" on frontend
   ↓
2. Frontend calls Firebase Auth's signInWithGoogle()
   ↓
3. Google OAuth redirects, user approves access
   ↓
4. Firebase Auth creates user session + `users` document in Firestore
   ↓
5. Frontend redirects to /onboarding
   ↓
6. User enters university email (e.g., misbahan@ualberta.ca)
   ↓
7. Frontend calls Cloud Function: sendUniversityEmailVerification()
   ↓
8. Cloud Function:
   - Creates document in `emailVerifications` collection
   - Generates random token (64-char hex)
   - Writes to `mail` collection with magic link
   ↓
9. Firebase Trigger Email extension picks up `mail` document
   ↓
10. Extension sends email with magic link:
    https://leetboard.vercel.app/verify-email?token=<token>
   ↓
11. User clicks link in email
   ↓
12. Frontend extracts token from URL
    ↓
13. Frontend calls Cloud Function: verifyEmailToken(token)
    ↓
14. Cloud Function:
    - Looks up token in `emailVerifications`
    - Extracts university from email domain (e.g., "ualberta.ca" → "University of Alberta")
    - Updates `users` document: emailVerified=true, university=<name>
    ↓
15. Frontend shows "Email Verified!" and progresses to Profile Info step
    ↓
16. User enters: first name, last name, degree, program, graduation year
    ↓
17. Frontend calls Cloud Function: saveProfileInfo()
    ↓
18. Cloud Function updates `users` with profile data, sets onboardingComplete=false (not yet)
    ↓
19. Frontend shows LeetCode verification step
    ↓
20. User enters LeetCode username
    ↓
21. Frontend calls Cloud Function: generateLeetCodeVerificationCode()
    ↓
22. Cloud Function:
    - Generates random code (format: "LC-XXXX-XXXX")
    - Stores in `leetcodeVerifications` collection
    - Updates `users.leetcodeUsername`
    ↓
23. Frontend displays code, tells user to add to LeetCode "About Me"
    ↓
24. User manually adds code to their LeetCode profile, clicks "Verify"
    ↓
25. Frontend calls Cloud Function: verifyLeetCodeProfile()
    ↓
26. Cloud Function:
    - Calls Render LeetCode API with the username
    - Checks if code is in LeetCode profile's "About" section
    - If found: updates `users.leetcodeVerified=true`, `users.onboardingComplete=true`
    - Creates initial entry in `leaderboards` collection with user stats
    ↓
27. Frontend detects onboardingComplete=true, redirects to /dashboard
    ↓
**Onboarding complete!**
```

---

### **Flow 2: Dashboard Data Fetch**

```
1. User navigates to /dashboard
   ↓
2. Frontend calls Cloud Function: getDashboardData(year=2025)
   ↓
3. Cloud Function:
   - Reads `users` document for current user
   - Reads from Render LeetCode API using stored username
   - Returns profile stats, calendar data, badges
   - Does NOT write to Firestore (dashboard data cached in memory, not persisted)
   ↓
4. Frontend receives data, renders:
   - User avatar + name + university
   - Solved counts (easy/medium/hard)
   - Current + longest streaks
   - Submission heatmap for selected year
   - Recent submissions (linked to LeetCode)
   - Earned badges
   ↓
5. User can select different year from dropdown
   ↓
6. Frontend calls getDashboardData(year=<selected>) again
   ↓
7. Cloud Function fetches heatmap for that year from Render API
   ↓
**Dashboard rendered**
```

---

### **Flow 3: Manual Refresh (60-second Cooldown)**

```
1. User clicks "Refresh" button on dashboard
   ↓
2. Frontend checks localStorage for 'dashboardCooldown'
   ↓
3. If cooldown active (within 60 seconds): button disabled, show countdown timer
   ↓
4. If no cooldown: button enabled
   ↓
5. User clicks refresh
   ↓
6. Frontend calls Cloud Function: ingestLeetCodeProfile(username, year)
   ↓
7. Cloud Function:
   - Calls Render LeetCode API (fresh fetch)
   - Updates `userProfiles` collection
   - Updates `userCalendars` collection
   - Updates `leaderboards` collection (stats + computed fields)
   - Returns updated data to frontend
   ↓
8. Frontend:
   - Sets localStorage['dashboardCooldown'] = now + 60000ms
   - Displays countdown timer
   - Updates dashboard UI with new data
   ↓
9. After 60 seconds: cooldown expires, button re-enabled
   ↓
**Refresh complete, leaderboards automatically updated**
```

---

### **Flow 4: Hourly Automatic Sync (Scheduled)**

```
1. Cloud Scheduler triggers at every hour (00:00, 01:00, etc. UTC)
   ↓
2. Cloud Function: refreshLeaderboardData() executes
   ↓
3. Cloud Function:
   - Reads ALL users from `users` collection (filtered: emailVerified=true AND leetcodeVerified=true)
   - For each user:
     * Calls Render API to fetch latest stats
     * Computes aggregates:
       - solvedLast30: count of submissions in current calendar month
       - currentStreak: consecutive days of submissions ending today/yesterday
       - longestStreak: longest consecutive streak ever
     * Updates `leaderboards` collection
   - After all users updated:
     * Calls rebuildLeaderboardCache()
     * Calls rebuildUniversityStandingsCache()
   ↓
4. Cloud Function: rebuildLeaderboardCache()
   ↓
   Creates 8 cache documents (4 sort metrics × 2 visibility levels):
   - main-currentStreak (all users, sorted by current streak)
   - main-totalSolved (all users, sorted by total solved)
   - main-solvedLast30 (all users, sorted by solved this month)
   - main-longestStreak (all users, sorted by longest streak)
   - public-currentStreak (only users with leetcodeProfilePublic=true, sorted)
   - public-totalSolved
   - public-solvedLast30
   - public-longestStreak

   Each document stores:
   - `users[]`: Pre-sorted array of user objects with rank pre-computed
   - `lastUpdated`: timestamp
   - `totalUsers`: count
   ↓
5. Cloud Function: rebuildUniversityStandingsCache()
   ↓
   Creates 4 cache documents (4 sort metrics):
   - main-totalSolved
   - main-totalSolvedLast30
   - main-avgPerStudent
   - main-activeStudents

   Each document stores:
   - `universities[]`: Pre-sorted array of university objects with:
     * Aggregate stats (total problems, active student count, averages)
     * Records: longest streak champion, current streak leader, top problem solver
     * Pre-computed rank
   - `lastUpdated`: timestamp
   - `totalUniversities`: count
   ↓
6. Frontend leaderboards/standings pages now read from cache (instant load)
   ↓
**Hourly sync complete, all data fresh**
```

---

### **Flow 5: Leaderboard Display**

```
1. User navigates to /leaderboard
   ↓
2. Frontend checks user.onboardingComplete:
   - If false: redirect to /onboarding
   - If true: proceed
   ↓
3. Frontend calls Firestore (direct read, no Cloud Function):
   db.getDoc("leaderboardCache/main-currentStreak")
   ↓
4. Firestore returns pre-sorted array of 100+ users with ranks, stats, avatars
   ↓
5. Frontend renders leaderboard table:
   - Columns: Rank, User, University, Program, Current Streak
   - Sort tabs: "Current Streak" | "Total Solved" | "Solved This Month" | "Longest Streak"
   - Click tab → fetch different cache doc, re-render
   ↓
6. User can filter by university:
   - Frontend applies client-side filter to users array
   - Re-ranks based on filtered subset
   - Updates displayed ranks
   ↓
7. User can search by name/username:
   - Frontend filters array
   - Shows "X results found"
   ↓
8. User clicks on a row:
   - If leetcodeProfilePublic=true: shows LeetCode username, links to profile
   - If false: shows "Private Profile"
   ↓
**Leaderboard displayed**
```

---

### **Flow 6: University Standings Display**

```
1. User navigates to /university-standings
   ↓
2. Frontend checks user.onboardingComplete:
   - If false: redirect to /onboarding
   - If true: proceed
   ↓
3. Frontend calls Firestore (direct read):
   db.getDoc("universityStandingsCache/main-totalSolved")
   ↓
4. Firestore returns pre-sorted array of 12 universities with:
   - Rank, university name, logo
   - Aggregate stats: total problems, active students, average per student
   - Records: longest streak champion (name + avatar), current streak leader, top problem solver
   ↓
5. Frontend renders standings cards in grid:
   - Each card shows university name + logo + top metric
   - Sort tabs: "Total Solved" | "Solved This Month" | "Avg Per Student" | "Active Students"
   - Click tab → fetch different cache doc, re-render
   ↓
6. User can expand a card to see:
   - All 4 metrics
   - University records (who has the longest streak, etc.)
   ↓
7. User can search universities (client-side filter):
   - Filters by name
   - Re-renders matching universities
   ↓
**University standings displayed**
```

---

### **Flow 7: Visibility Settings**

```
1. User navigates to /settings
   ↓
2. Frontend reads current settings from `users` document:
   - leetcodeProfilePublic: boolean (show LeetCode username on leaderboards?)
   ↓
3. User toggles the switch
   ↓
4. Frontend calls Cloud Function: updateUserSettings(leetcodeProfilePublic=true/false)
   ↓
5. Cloud Function:
   - Updates `users.leetcodeProfilePublic`
   - Finds user in `leaderboards` collection
   - Syncs visibility flag to leaderboards document
   - Immediately calls rebuildLeaderboardCache() (to reflect change in cache)
   ↓
6. Next time anyone loads /leaderboard, they see updated visibility
   ↓
**Settings saved**
```

---

## System Architecture Diagram Elements

When building your Excalidraw diagram, include these **boxes/components**:

### **Tier 1: User Interface**
- **Frontend (React)**
  - Hosted on Vercel
  - Connects to: Firebase Cloud Functions, Firestore (reads only), Google OAuth

### **Tier 2: Backend Logic**
- **Firebase Cloud Functions**
  - HTTP Callable functions (called from frontend)
  - Pub/Sub Scheduled functions (hourly refresh)
  - Firestore Trigger functions (real-time updates)
  - Connects to: Firestore (read/write), Render LeetCode API, Firebase Extensions

### **Tier 3: Data Storage**
- **Firestore**
  - Collections: users, userProfiles, userCalendars, leaderboards, leaderboardCache, etc.
  - Connects to: Frontend (reads), Cloud Functions (writes), Firebase Extensions (reads)

### **Tier 4: External Services**
- **Google OAuth**
  - Auth provider
  - Connects to: Frontend (login), Firebase Auth

- **Render LeetCode API**
  - Data source (truth)
  - Connects to: Cloud Functions (API calls with key)

- **Firebase Extensions (Trigger Email)**
  - SMTP provider
  - Watches: `mail` collection, sends emails

### **Data Flows (Arrows)** to Draw:

1. **Frontend → Cloud Functions**: "HTTP (httpsCallable)"
2. **Cloud Functions → Firestore**: "Read/Write (admin SDK)"
3. **Cloud Functions → Render API**: "HTTPS with API Key"
4. **Cloud Functions → Firebase Extensions**: "Write to `mail`"
5. **Frontend → Firestore**: "Read cache documents (SDK)"
6. **Frontend → Google OAuth**: "Login token"
7. **Firebase Extensions → Email**: "SMTP (outbound)"
8. **Render API → Cloud Functions**: "JSON user data"
9. **Firestore → Firebase Extensions**: "Watch collection"

---

## Key Concepts for the Diagram

### **What makes data "fresh"?**
1. User manually refreshes dashboard → Cloud Function immediately fetches from Render API → Firestore updated
2. Cloud Scheduler runs hourly → Cloud Function fetches for all users → Firestore updated
3. Frontend reads from Firestore cache (always current, max 1 hour stale)

### **What is cached vs real-time?**
- **Real-time**: User profile, visibility settings (Firestore)
- **Cached**: Leaderboard stats, university standings (rebuilt hourly or on refresh)
- **Dashboard**: Fetched on-demand, NOT persisted (in-memory only)

### **What is protected?**
- Cloud Functions only can modify: `emailVerified`, `leetcodeVerified`, `onboardingComplete`, visibility flags
- Frontend cannot spoof these
- `mail`, `emailVerifications`, `leetcodeVerifications` collections: no frontend access

### **Single Source of Truth**
- **Render LeetCode API** = source of truth for LeetCode stats
- **Firestore** = cache layer + auth/identity
- When syncing: Render API → Firestore, never the opposite

---

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    User's Browser                           │
│                  (Frontend React App)                       │
└────┬────────────────────────────────────────────────────┬───┘
     │                                                    │
     ▼                                                    ▼
┌──────────────────┐                           ┌──────────────────┐
│   Vercel CDN     │                           │  Google OAuth    │
│ (Static HTML+JS) │                           │                  │
└────────┬─────────┘                           └──────────────────┘
         │
         │ HTTPS calls
         ▼
┌──────────────────────────────────┐
│ Firebase Cloud Functions         │
│ (Google Cloud, USA region)       │
│                                  │
│ - sendUniversityEmailVerification│
│ - verifyEmailToken               │
│ - generateLeetCodeVerificationCode
│ - verifyLeetCodeProfile          │
│ - getDashboardData               │
│ - ingestLeetCodeProfile (refresh)│
│ - refreshLeaderboardData (hourly)│
│ - rebuildLeaderboardCache        │
│ - rebuildUniversityStandingsCache│
│ - updateUserSettings             │
│ - updateProfileInfo              │
└───┬──────────────────┬───────────┬─────────────┐
    │                  │           │             │
    ▼                  ▼           ▼             ▼
┌──────────┐  ┌──────────────┐ ┌─────────────┐ ┌──────────┐
│ Firestore│  │ Render API   │ │  Firebase   │ │ Cloud    │
│(NoSQL DB)│  │(LeetCode Data)│ │ Extensions │ │Scheduler │
│          │  │ (Private)    │ │ (Email)    │ │ (hourly) │
└──────────┘  └──────────────┘ └─────────────┘ └──────────┘
```

---

## Collections & Their Purpose (Quick Reference)

| Collection | Purpose | Who writes | Who reads |
|-----------|---------|-----------|----------|
| `users` | Auth, profile, verification | Cloud Functions | Frontend, Cloud Functions |
| `userProfiles` | LeetCode snapshot | Cloud Functions | Cloud Functions, Frontend (indirect) |
| `userCalendars` | Heatmap data | Cloud Functions | Cloud Functions |
| `leaderboards` | User stats with rank data | Cloud Functions | Cloud Functions (reads for cache) |
| `leaderboardCache` | Pre-sorted leaderboards (8 docs) | Cloud Functions | Frontend (direct reads) |
| `universityStandingsCache` | Pre-sorted university stats (4 docs) | Cloud Functions | Frontend (direct reads) |
| `emailVerifications` | Verification tokens | Cloud Functions | Cloud Functions only |
| `leetcodeVerifications` | LeetCode codes | Cloud Functions | Cloud Functions only |
| `mail` | Email queue | Cloud Functions | Firebase Extension |
| `rooms` | Private groups | Cloud Functions | Cloud Functions |
| `roomMembers` | Room membership | Cloud Functions | Cloud Functions |

---

## Now You Can Build the Diagram!

Use this architecture guide to create boxes/circles for each component and draw arrows showing data flow direction and labels. The key is showing:

1. **Tier separation** (UI → Logic → Data → External)
2. **Data flow direction** (arrows with labels)
3. **Component relationships** (what talks to what)
4. **External dependencies** (Google, Render, Email)

Good luck! Let me know if you need clarification on any part! 🚀
