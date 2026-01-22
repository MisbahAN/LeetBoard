# LeetBoard (trigger vercel deployment)

A university-only competitive programming leaderboard that helps students benchmark their LeetCode progress against classmates and rival universities. Track streaks, compete fairly, and discover top performers at your school.

---

<div align="center">
  <img src="docs/images/leetboard.png" alt="LeetBoard Screens" width="850" />
</div>

---

## Overview

LeetBoard brings competitive programming to universities with verified student-only rankings, submission heatmaps, and university-wide standings. Sign in with Google, verify your university email, link your LeetCode profile, and start competing.

**Live at:** https://leetboard.vercel.app

<div align="center">
  <img src="docs/images/landing page.png" alt="Landing Page" width="800" />
</div>

---

## Features

### 🎯 Personal Dashboard

View your competitive programming stats in one place: total problems solved, difficulty breakdown (easy/medium/hard), current and longest streaks, a GitHub-style submission heatmap, recent submissions, and earned badges. Manually refresh your data anytime (with a 60-second cooldown to prevent abuse).

<div align="center">
  <img src="docs/images/dashboard.png" alt="Dashboard" width="650" />
</div>

---

### 🏆 Global Leaderboard

Compete against every verified student on the platform. Sort by current streak, total problems solved, solved this month, or longest streak. Filter by university to see how you rank within your school. Search by name or username to find friends. Your LeetCode username visibility is controlled in settings—keep it private or show it publicly.

<div align="center">
  <img src="docs/images/leaderboard.png" alt="Leaderboard" width="650" />
</div>

---

### 🏫 University Standings

See how your university ranks against others. View aggregate statistics: total problems solved, monthly activity, average per student, and active student count. Check university records for longest streak champion, current streak leader, and the student who solved the most problems. Compare your school's performance across Canada.

<div align="center">
  <img src="docs/images/university standing.png" alt="University Standings" width="650" />
</div>

---

### 🔒 Verified Student-Only

LeetBoard is exclusive to students at 12 Canadian universities. Verify your university email (e.g., student@ualberta.ca) with a one-time code sent to your inbox. Your email is locked after verification to keep the community authentic.

---

### 📊 Real-Time Sync

LeetBoard automatically syncs your LeetCode data hourly for active users. Need fresher stats? Manually refresh anytime with a 60-second cooldown. Last synced timestamp always visible on your dashboard.

---

### 🎓 Supported Universities

University of Alberta, University of Calgary, University of Waterloo, University of Toronto, University of British Columbia, Simon Fraser University, York University, University of Ottawa, Ontario Tech University, Toronto Metropolitan University, McGill University, McMaster University. More coming soon.

<div align="center">
  <img src="docs/images/how it works.png" alt="How It Works" width="650" />
</div>

---

### 🚀 Coming Soon: Private Rooms

Create invite-only study groups to compete with friends. Room owners manage members, share invite codes, and everyone sees a scoped leaderboard just for the room with heatmaps and 7-day activity snapshots.

<div align="center">
  <img src="docs/images/rooms-preview.png" alt="Private Rooms Preview" width="650" />
</div>

---

## How It Works

### **4 Simple Steps to Get Started**

**1. Sign In with Google**
Click "Continue with Google" and approve access. We store your Google email, name, and profile picture securely.

**2. Verify Your University Email**
Enter your university email (e.g., misbahan@ualberta.ca). We'll send a verification link to your inbox. Click it to confirm you're a student. Your email is then locked—we never ask you to change it.

**3. Verify Your LeetCode Profile**
Enter your LeetCode username. We generate a verification code. Add it to your LeetCode profile's "About Me" section. Click verify. We check your profile, confirm the code, and link your LeetCode account. You can remove the code after verification.

**4. Start Competing**
Your dashboard is now live. See your stats, heatmap, and streaks. Check the global leaderboard to see where you rank. Compete with your university. That's it!

**Data is always kept fresh:** We automatically sync your LeetCode stats every hour. Want an immediate update? Manually refresh anytime (60-second cooldown applies).

---

## Tech Stack

### **Frontend**

- **Framework:** React 18 + TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS + shadcn/ui components
- **UI Primitives:** Radix UI (dialogs, dropdowns, tabs, etc.)
- **Routing:** React Router v6
- **Data Fetching:** TanStack React Query
- **Icons:** Lucide React, React Icons
- **Forms:** React Hook Form + Zod validation
- **Charts:** Recharts (for heatmap visualization)
- **Hosting:** Vercel (CDN + auto-deploy from git)

### **Backend**

- **Cloud Platform:** Google Cloud (Firebase)
- **Functions:** Cloud Functions (TypeScript)
- **Database:** Firestore (NoSQL, real-time)
- **Authentication:** Firebase Auth + Google OAuth 2.0
- **Scheduled Tasks:** Cloud Scheduler (hourly sync)
- **Email Service:** Firebase Trigger Email extension (SMTP)

### **External APIs**

- **LeetCode Data:** Custom Render-hosted API (`leetboard-ccvm.onrender.com`)
  - Requires API key for authentication
  - Fetches: user profiles, submission calendars, badges, solved counts
  - Source of truth for all competitive programming data
- **Google OAuth 2.0:** User authentication
- **Firebase Emulators:** Local development (Auth, Firestore, Functions)

### **Deployment**

- **Frontend:** Vercel (automatic deploys on git push to main)
- **Backend Functions:** Google Cloud (Firebase console deploy)
- **Database:** Google Cloud Firestore (auto-scaled, multi-region)
- **Email:** Firebase Extensions (SMTP via Sendgrid/Gmail)

### **Development Tools**

- **Language:** TypeScript
- **Linting:** ESLint + Prettier
- **Testing:** Vitest (unit tests)
- **Version Control:** Git + GitHub
- **Environment:** Node.js 24+

---

## System Architecture

How everything connects:

<div align="center">
  <img src="docs/system-architecture.png" alt="System Architecture Diagram" width="700" />
</div>

**4-Tier Architecture:**

1. **Frontend (React)** - User interface, hosted on Vercel, makes HTTPS calls to Cloud Functions
2. **Backend Logic (Cloud Functions)** - Business logic, data processing, API gateway, scheduled tasks
3. **Data Storage (Firestore)** - NoSQL database with real-time syncing, security rules, collections for users, leaderboards, etc.
4. **External Services** - Google OAuth (login), Render LeetCode API (data source), Firebase Extensions (email), Cloud Scheduler (hourly refresh)

**Key Data Flows:**

- User logs in → Google OAuth → Firebase Auth creates user document
- User verifies email → Cloud Function sends verification email via Firebase Extensions
- User links LeetCode → Cloud Function fetches profile from Render API → Firestore updated
- Hourly sync → Cloud Scheduler triggers → Cloud Function syncs all users' data → Firestore updated → leaderboard cache rebuilt
- Frontend reads cached leaderboards directly from Firestore (instant load)

---

## Getting Started

### Prerequisites

- Node.js 24+
- npm or yarn
- Firebase CLI (for backend development)
- A Google account

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend dev server runs on `http://localhost:5173`

**Available Scripts:**

- `npm run dev` - Start dev server with hot reload
- `npm run build` - Production build to `dist/`
- `npm run lint` - Run ESLint
- `npm run preview` - Preview production build locally

### Backend Setup (Firebase)

```bash
cd firebase-functions/functions
npm install
npm run build

# From firebase-functions/ directory:
firebase emulators:start
```

**Emulator Services:**

- **Firestore:** http://localhost:8080
- **Functions:** http://localhost:5001
- **Auth:** http://localhost:9099
- **Emulator UI:** http://localhost:4000

**Deploy to production:**

```bash
firebase deploy --only functions,firestore
```

### Environment Variables

**Frontend** (`.env` in `/frontend`):

```
VITE_FIREBASE_API_KEY=<your-key>
VITE_FIREBASE_AUTH_DOMAIN=<your-domain>
VITE_FIREBASE_PROJECT_ID=leetboard-misbahan
VITE_FIREBASE_STORAGE_BUCKET=<your-bucket>
VITE_FIREBASE_MESSAGING_SENDER_ID=<your-id>
VITE_FIREBASE_APP_ID=<your-app-id>
```

**Backend** (`.env` in `/firebase-functions/functions`):

```
LEETBOARD_API_URL=https://leetboard-ccvm.onrender.com
LEETBOARD_API_KEY=<your-api-key>
```

### First-Time Setup Checklist

- [ ] Clone the repository
- [ ] Install dependencies (frontend + backend)
- [ ] Set up Firebase project and copy credentials to `.env`
- [ ] Get Render LeetCode API key
- [ ] Run emulators: `firebase emulators:start`
- [ ] Start frontend: `npm run dev`
- [ ] Navigate to http://localhost:5173
- [ ] Test Google sign-in with emulator
- [ ] Test email verification flow

---

## Project Structure

```
leetboard/
├── frontend/                           # React + Vite frontend
│   ├── src/
│   │   ├── pages/                      # Page components (Dashboard, Leaderboard, etc.)
│   │   ├── components/                 # Reusable UI components
│   │   │   ├── layout/                 # AppLayout, Navbar
│   │   │   ├── onboarding/             # Onboarding flow components
│   │   │   ├── landing/                # Landing page sections
│   │   │   ├── dashboard/              # Dashboard-specific components
│   │   │   └── ui/                     # shadcn/ui component library
│   │   ├── contexts/                   # React Context (Auth, etc.)
│   │   ├── hooks/                      # Custom React hooks
│   │   ├── lib/                        # Firebase config, utilities, helpers
│   │   ├── config/                     # Constants (supported universities, etc.)
│   │   └── App.tsx                     # Main app with routing
│   ├── package.json
│   └── vite.config.ts
│
├── firebase-functions/                 # Cloud Functions backend
│   ├── functions/
│   │   ├── src/
│   │   │   └── index.ts                # All Cloud Functions entry point
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── firestore.rules                 # Security rules
│   ├── firestore.indexes.json          # Composite indexes
│   ├── firebase.json                   # Emulator + extension config
│   └── .firebaserc                     # Project alias mapping
│
├── docs/
│   ├── images/                         # Screenshots and diagrams
│   │   ├── system-architecture.png
│   │   ├── dashboard.png
│   │   ├── leaderboard.png
│   │   └── ...
│   ├── SYSTEM-ARCHITECTURE.md          # Detailed architecture guide
│   └── plans/                          # Implementation plans (git history)
│
├── scripts/
│   ├── capture-screenshots.js          # Playwright screenshot automation
│   ├── sync-leaderboard.js             # Sync leaderboard data
│   └── rebuild-university-cache.js     # Rebuild university standings cache
│
├── firestore-schema.md                 # Complete Firestore schema documentation
├── README.md                           # This file
└── .gitignore
```

---

## Architecture Deep Dive

**For detailed system architecture, data flows, and component relationships, see:**
[`docs/SYSTEM-ARCHITECTURE.md`](docs/SYSTEM-ARCHITECTURE.md)

This document covers:

- 4-tier architecture breakdown
- 7 complete data flow diagrams (authentication, dashboard, sync, leaderboard, etc.)
- Firestore collections and their purposes
- Cloud Functions overview
- Deployment architecture
- Single source of truth (Render API)

---

## Firestore Collections

Complete schema documentation in [`firestore-schema.md`](firestore-schema.md).

**Key Collections:**

| Collection                 | Purpose                                 | Accessed By               |
| -------------------------- | --------------------------------------- | ------------------------- |
| `users`                    | Authentication, profiles, verification  | Frontend, Cloud Functions |
| `leaderboardCache`         | Pre-sorted leaderboards (8 docs)        | Frontend (direct reads)   |
| `universityStandingsCache` | Pre-sorted university rankings (4 docs) | Frontend (direct reads)   |
| `userProfiles`             | LeetCode data snapshot                  | Cloud Functions           |
| `userCalendars`            | Heatmap & streak data                   | Cloud Functions           |
| `emailVerifications`       | Verification tokens                     | Cloud Functions only      |
| `leetcodeVerifications`    | LeetCode codes                          | Cloud Functions only      |
| `mail`                     | Email queue                             | Firebase Extension        |

---

## Development Workflow

### Local Development

1. Start Firebase emulators: `cd firebase-functions && firebase emulators:start`
2. Start frontend: `cd frontend && npm run dev`
3. Open http://localhost:5173
4. Test features against local emulator

### Making Changes

1. **Frontend:** Edit files in `frontend/src/`, Vite auto-reloads
2. **Backend Functions:** Edit `firebase-functions/functions/src/index.ts`, run `npm run build`, emulator auto-restarts
3. **Database Rules:** Edit `firebase-functions/firestore.rules`, emulator auto-applies
4. **Firestore Indexes:** Edit `firebase-functions/firestore.indexes.json`, deploy with `firebase deploy --only firestore:indexes`

### Testing

```bash
# Frontend linting
cd frontend && npm run lint

# Frontend build check
cd frontend && npm run build

# Backend build check
cd firebase-functions/functions && npm run build

# Run tests (if available)
npm run test
```

### Deployment

**Frontend:**

```bash
cd frontend
git push origin main  # Vercel auto-deploys
```

**Backend:**

```bash
cd firebase-functions
firebase deploy --only functions,firestore
```

---

## API Endpoints (Cloud Functions)

All functions are **HTTP Callable** (called from frontend via Firebase SDK):

### Authentication & Onboarding

- `sendUniversityEmailVerification(email)` - Send OTP to university email
- `verifyEmailToken(token)` - Verify email with token from link
- `saveProfileInfo(firstName, lastName, degreeLevel, program, graduationYear)` - Save profile
- `generateLeetCodeVerificationCode(leetcodeUsername)` - Generate code for LeetCode verification
- `verifyLeetCodeProfile()` - Verify LeetCode profile ownership

### Dashboard & Data

- `getDashboardData(year)` - Fetch user dashboard stats for a year
- `ingestLeetCodeProfile(username, year)` - Manual refresh (60-second cooldown)

### Leaderboards

- `refreshLeaderboardData()` - Hourly scheduled sync (auto-called)
- `rebuildLeaderboardCache()` - Rebuild 8 cache documents (called by scheduler)

### User Settings

- `updateUserSettings(leetcodeProfilePublic)` - Toggle LeetCode visibility
- `updateProfileInfo(firstName, lastName, degreeLevel, program, graduationYear)` - Update profile

### Administrative

- `rebuildUniversityStandingsCache()` - Rebuild university standings (called by scheduler)

---

## Contributing

We welcome contributions! Here's how:

1. **Fork** the repository
2. **Create a branch** for your feature: `git checkout -b feature/my-feature`
3. **Make changes** and test locally
4. **Commit** with clear messages: `git commit -m "feat: add X feature"`
5. **Push** to your fork and **create a Pull Request**

### Code Style

- **Frontend:** ESLint + Prettier (run `npm run lint`)
- **Backend:** TypeScript strict mode (run `npm run build`)
- **Comments:** Keep code self-documenting; explain "why", not "what"

### Branch Naming

- `feature/X` - New feature
- `fix/X` - Bug fix
- `docs/X` - Documentation
- `refactor/X` - Code cleanup

---

## Troubleshooting

### Firestore Emulator Not Starting

```bash
# Clear emulator cache
rm -rf ~/.cache/firebase/emulators

# Try again
firebase emulators:start
```

### Google OAuth Not Working Locally

- Ensure emulator is running
- Check `firebase.json` has emulator config
- Verify environment variables in frontend `.env`

### LeetCode API Key Invalid

- Confirm API key is set in backend `.env`
- Check the key has access to Render API
- Verify network connectivity to `leetboard-ccvm.onrender.com`

### Firestore Rules Blocking Access

- Check `firestore.rules` for typos
- Verify user is authenticated
- Inspect Firestore rules in Emulator UI (http://localhost:4000)

### Screenshots Not Captured

```bash
npx playwright install
node scripts/capture-screenshots.js
```

---

## License

LeetBoard is open source. See `LICENSE` for details.

---

## Contact & Support

- **Report Bugs:** Open an issue on GitHub
- **Feature Requests:** Discuss in issues or PRs
- **Questions:** Check documentation or ask in PR comments

---

## Acknowledgments

Built by **Misbah Ahmed Nauman**, **Muhammad Zain Asad**, and **Raahim Khan** as a passion project to make competitive programming more engaging and fair at Canadian universities.

### Team

**Misbah Ahmed Nauman**

- [GitHub](https://github.com/misbahAN)
- [LinkedIn](https://www.linkedin.com/in/misbahan)
- [Portfolio](https://www.misbahan.com/)

**Muhammad Zain Asad**

- [GitHub](https://github.com/MuhammadZain2005)
- [LinkedIn](https://www.linkedin.com/in/mzainasad/)
- [Portfolio](https://www.muhzain.me/)

**Raahim Khan**

- [GitHub](https://github.com/Raahim24)
- [LinkedIn](https://www.linkedin.com/in/raahimk24/)
- [Portfolio](https://www.raahimk.me/)
