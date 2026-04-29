# LeetBoard Implementation Blueprint

**Last Updated:** December 24, 2024
**Architecture:** Firebase-centric with Cloud Functions

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Project Structure](#project-structure)
3. [Tech Stack](#tech-stack)
4. [Development Workflow](#development-workflow)
5. [Firebase Emulators Explained](#firebase-emulators-explained)
6. [How to Implement Each Issue](#how-to-implement-each-issue)
7. [Common Patterns](#common-patterns)
8. [Team Collaboration Guide](#team-collaboration-guide)

---

## Architecture Overview

### High-Level Flow

```
User Browser
    ↓
Frontend (React + Vite) - Deployed on Vercel
    ↓
Firebase Services:
    ├── Firebase Auth (Google OAuth + Email verification)
    ├── Cloud Functions (TypeScript) - All backend logic
    └── Firestore Database (Read-only from frontend)
    ↓
LeetCode API (Node.js + Express) - Deployed on Render
    ↓
LeetCode.com (External)
```

### Key Architectural Decisions

**1. Frontend NEVER writes to Firestore**

- Frontend can only READ from Firestore
- All writes happen through Cloud Functions
- This prevents data manipulation and ensures security

**2. Frontend NEVER calls LeetCode API directly**

- Cloud Functions call the Render LeetCode API
- LeetCode API requires `x-api-key` header (kept secret in Cloud Functions)
- Frontend calls Cloud Functions, which then call LeetCode API

**3. Cloud Functions handle ALL business logic**

- User onboarding
- Email OTP verification
- LeetCode profile verification
- Data syncing from LeetCode API
- Room creation/management
- Rate limiting

**4. Firestore is a cache, not source of truth**

- LeetCode API (Render) is source of truth for LeetCode data
- Firestore caches this data for fast reads
- Cloud Functions sync data on schedule (hourly) or manual refresh

---

## Project Structure

```
LeetBoard/
├── frontend/                    # React + Vite frontend
│   ├── src/
│   │   ├── components/         # UI components
│   │   ├── pages/              # Route pages
│   │   ├── hooks/              # Custom React hooks
│   │   ├── lib/                # Firebase SDK, utilities
│   │   └── App.tsx             # Main app entry
│   ├── package.json
│   └── vite.config.ts
│
├── firebase-functions/          # Firebase backend
│   ├── firebase.json           # Firebase config
│   ├── firestore.rules         # Security rules
│   ├── firestore.indexes.json  # Database indexes
│   └── functions/
│       ├── src/
│       │   ├── index.ts        # Cloud Functions entry point
│       │   ├── auth/           # Auth-related functions
│       │   ├── leetcode/       # LeetCode sync functions
│       │   ├── rooms/          # Private rooms functions
│       │   └── utils/          # Shared utilities
│       ├── package.json
│       └── tsconfig.json
│
├── leetcode-api/               # LeetCode API wrapper (ALREADY DEPLOYED)
│   └── [deployed on Render at https://leetboard-ccvm.onrender.com/]
│
├── brainstorm.md               # Original product spec
├── firestore-schema.md         # Database schema
└── IMPLEMENTATION-BLUEPRINT.md # This file
```

---

## Tech Stack

### Frontend

- **Framework:** React 18 + TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS + shadcn/ui
- **Routing:** React Router
- **State:** TanStack Query (React Query)
- **Firebase SDK:** `firebase` npm package for auth & Firestore reads

### Backend

- **Platform:** Firebase (Google Cloud)
- **Functions:** Cloud Functions (TypeScript/Node.js)
- **Database:** Firestore (NoSQL)
- **Auth:** Firebase Authentication
- **Email:** Firebase Extensions (for OTP emails)

### External Services

- **Frontend Hosting:** Vercel
- **LeetCode API:** Render (already deployed)
- **Domain:** TBD (will point to Vercel)

---

## Development Workflow

### For Team Members

**1. Setup (One-time)**

```bash
# Clone the repo
git clone https://github.com/MisbahAN/LeetBoard
cd LeetBoard

# Install frontend dependencies
cd frontend
npm install

# Install Firebase CLI globally
npm install -g firebase-tools
firebase login

# Install Cloud Functions dependencies
cd ../firebase-functions/functions
npm install

# Return to root
cd ../..
```

**2. Local Development (Every time you code)**

**Option A: Frontend Only (for UI issues)**

```bash
cd frontend
npm run dev
# Opens http://localhost:5173
```

**Option B: Full Stack (for issues requiring backend)**

Terminal 1 - Start Firebase Emulators:

```bash
cd firebase-functions
firebase emulators:start
# Emulator UI: http://localhost:4000
# Functions: http://localhost:5001
# Firestore: http://localhost:8080
# Auth: http://localhost:9099
```

Terminal 2 - Start Frontend:

```bash
cd frontend
npm run dev
# Vite dev server: http://localhost:5173
```

**3. Testing Your Changes**

- **Frontend changes:** Save file → Vite hot-reloads → Check browser
- **Cloud Function changes:**
  1. Save file in `firebase-functions/functions/src/`
  2. Run `npm run build` in `functions/` folder
  3. Emulators auto-reload → Test in frontend
- **Firestore changes:** Use Emulator UI at http://localhost:4000 to inspect data

**4. Deployment (After testing)**

```bash
# Deploy frontend (from frontend/ folder)
npm run build
# Push to GitHub → Vercel auto-deploys

# Deploy Cloud Functions (from firebase-functions/ folder)
firebase deploy --only functions

# Deploy Firestore rules (from firebase-functions/ folder)
firebase deploy --only firestore:rules
```

---

## Firebase Emulators Explained

### What are Emulators?

Firebase Emulators are **local fake versions** of Firebase services. They let you develop and test without touching production data.

### Why Use Them?

- ✅ Test Cloud Functions without deploying
- ✅ Test auth flows without real Google accounts
- ✅ Test Firestore writes/reads locally
- ✅ No internet required
- ✅ Free (no cloud costs)
- ✅ Fast (instant feedback)

### How to Use Them

**Start Emulators:**

```bash
cd firebase-functions
firebase emulators:start
```

**What runs:**
| Service | Local URL | Purpose |
|---------|-----------|---------|
| Emulator UI | http://localhost:4000 | Visual dashboard |
| Auth | http://localhost:9099 | Fake user logins |
| Firestore | http://localhost:8080 | Fake database (emulator) |
| Functions | http://localhost:5001 | Your Cloud Functions |
| Frontend (Vite) | http://localhost:5173 | React dev server |

**Frontend Configuration:**

In your frontend code, detect if running locally:

```typescript
// src/lib/firebase.ts
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app);

// Connect to emulators if in development
if (import.meta.env.DEV) {
  connectAuthEmulator(auth, "http://localhost:9099");
  connectFirestoreEmulator(db, "localhost", 8080);
  connectFunctionsEmulator(functions, "localhost", 5001);
}
```

**Important:** Emulator data is NOT saved when you stop the emulator. It's all in-memory.

---

## How to Implement Each Issue

### Understanding the Issues

The 35 issues are categorized into:

**Navigation & UI (Frontend Only)**
- #6: Replace navbar CTA label with actionable wording
- #11: Add Home page as primary landing page
- #14: Remove "How it works" from navbar and re-add as standalone page
- #16: Remove Private Rooms from navbar
- #17: Redesign hero explanation cards to non-tacky style
- #20: Redesign supported universities section UI
- #26: Add Private Rooms placeholder section on Home page

**Public Leaderboard (Frontend + Firestore)**
- #22: Implement Home page leaderboard preview
- #30: Implement Public Leaderboard page
- #33: Implement Firestore-backed leaderboard filters
- #34: Implement leaderboard search by name or LeetCode username
- #36: Show top 50 by default with pagination
- #8: Always display current user even if not top 50
- #10: Remove profile clickability on public leaderboard

**Authentication & Onboarding (Cloud Functions + Frontend)**
- #13: Implement Firebase Google OAuth authentication
- #15: Implement onboarding redirect logic
- #18: Implement university email verification via OTP
- #19: Add university email domain string matching
- #21: Store onboarding completion state in Firestore

**LeetCode Verification (Cloud Functions)**
- #23: Implement backend LeetCode profile verification
- #25: Ensure unique LeetCode verification codes
- #28: Display verification status in Firestore

**Dashboard Features (Frontend + Cloud Functions)**
- #29: Implement dashboard refresh button with rate limiting
- #31: Fetch and display LeetCode heatmap data
- #7: Change heatmap color from blue to green
- #9: Update dashboard UI layout and styling
- #12: Display verification badges beside profile
- #27: Ensure avatar displays correctly on profile

**Settings (Frontend + Cloud Functions)**
- #32: Add public profile visibility toggle
- #35: Update settings page UI

**Coming Soon & Polish (Frontend + Misc)**
- #37: Add Rooms page "Coming Soon" placeholder
- #38: Generate Lovable preview for Coming Soon page
- #39: Update "How it works" content copy
- #40: Fix security issues using Claude Code
- #41: Change font to Inter across the app

### General Implementation Pattern

**For Frontend-Only Issues:**

```
1. Find the component in frontend/src/components/ or frontend/src/pages/
2. Edit the component (add/remove UI elements)
3. Test locally with `npm run dev`
4. Commit changes
5. Push to GitHub → Vercel auto-deploys
```

**For Backend-Required Issues:**

```
1. Write Cloud Function in firebase-functions/functions/src/
2. Test with emulators (firebase emulators:start)
3. Update frontend to call the Cloud Function
4. Test the full flow locally
5. Deploy Cloud Function (firebase deploy --only functions)
6. Push frontend to GitHub → Vercel auto-deploys
```

### Issue-by-Issue Implementation Guide

#### **Issue #6: Replace navbar CTA label (Frontend Only)**

**Where to work:** `frontend/src/components/Navbar.tsx`

```tsx
// Before
<Button>LeetBoard</Button>

// After
<Button>Use Now</Button>
```

**Testing:** Run `npm run dev` in frontend, check navbar

---

#### **Issues #11, #14, #16, #17, #20, #26: Landing Page & Navigation (Frontend Only)**

**Where to work:** `frontend/src/pages/Home.tsx`

**Example: Issue #17 - Redesign explanation cards**

```tsx
// Find the three cards section
<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
  {/* Update styling to be minimal, clean */}
  <Card className="bg-[#282828] border-none">
    <CardHeader>
      <CardTitle className="text-lg">verify student access</CardTitle>
    </CardHeader>
    <CardContent>
      <p className="text-gray-400">
        Sign in with Google, then verify your university email with a 6-digit
        code.
      </p>
    </CardContent>
  </Card>
  {/* Repeat for other cards */}
</div>
```

**Testing:** Visual check in browser

---

#### **Issues #22, #30, #33, #34, #36, #8, #10: Public Leaderboard (Frontend + Firestore)**

**Where to work:**

- Frontend: `frontend/src/pages/PublicLeaderboard.tsx`
- Firestore query: Use Firebase SDK

**Example: Issue #30 - Implement Public Leaderboard page**

```tsx
// frontend/src/pages/PublicLeaderboard.tsx
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function PublicLeaderboard() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    async function fetchLeaderboard() {
      const q = query(
        collection(db, "leaderboards"),
        where("publicProfile", "==", true),
        orderBy("currentStreak", "desc"),
        limit(50)
      );

      const snapshot = await getDocs(q);
      setUsers(snapshot.docs.map((doc) => doc.data()));
    }

    fetchLeaderboard();
  }, []);

  return (
    <div>
      <h1>Public Leaderboard</h1>
      <table>
        {users.map((user) => (
          <tr key={user.username}>
            <td>{user.rank}</td>
            <td>{user.displayName}</td>
            <td>{user.university}</td>
            <td>{user.totalSolved}</td>
          </tr>
        ))}
      </table>
    </div>
  );
}
```

**Note:** This assumes Cloud Functions have already populated the `leaderboards` collection.

**Testing:** Check Firestore emulator has data, then view page

---

#### **Issues #13, #15, #18, #19, #21: Authentication & Onboarding (Cloud Functions + Frontend)**

**Where to work:**

- Cloud Functions: `firebase-functions/functions/src/auth/`
- Frontend: `frontend/src/pages/Onboarding.tsx`

**Example: Issue #13 - Implement Firebase Google OAuth**

**Frontend:**

```tsx
// frontend/src/lib/auth.ts
import { signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { auth } from "./firebase";

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}
```

```tsx
// frontend/src/pages/Landing.tsx
import { signInWithGoogle } from "@/lib/auth";

function Landing() {
  const handleSignIn = async () => {
    const user = await signInWithGoogle();
    // Check if onboarding complete (see Issue 16)
  };

  return <Button onClick={handleSignIn}>Continue with Google</Button>;
}
```

**Testing:** Use Auth emulator, check if user appears in Emulator UI

---

**Example: Issue #18 - Implement university email OTP verification**

**Cloud Function:**

```typescript
// firebase-functions/functions/src/auth/sendOTP.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as nodemailer from "nodemailer";

export const sendOTP = functions.https.onCall(async (data, context) => {
  // Verify user is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Must be logged in"
    );
  }

  const { universityEmail } = data;
  const uid = context.auth.uid;

  // Validate email domain
  const allowedDomains = [
    "ualberta.ca",
    "ucalgary.ca",
    "uwaterloo.ca",
    "mail.utoronto.ca",
    "ubc.ca",
  ];

  const domain = universityEmail.split("@")[1];
  if (!allowedDomains.includes(domain)) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Invalid university email"
    );
  }

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Store OTP in Firestore (expires in 10 minutes)
  await admin
    .firestore()
    .collection("otps")
    .doc(uid)
    .set({
      otp,
      universityEmail,
      expiresAt: admin.firestore.Timestamp.fromMillis(
        Date.now() + 10 * 60 * 1000
      ),
      verified: false,
    });

  // Send email (using nodemailer or Firebase Extensions)
  // For simplicity, use Firebase Extensions: Install "Trigger Email" extension
  await admin
    .firestore()
    .collection("mail")
    .add({
      to: universityEmail,
      message: {
        subject: "LeetBoard Email Verification",
        text: `Your verification code is: ${otp}`,
        html: `<p>Your verification code is: <strong>${otp}</strong></p>`,
      },
    });

  return { success: true };
});

export const verifyOTP = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Must be logged in"
    );
  }

  const { otp } = data;
  const uid = context.auth.uid;

  // Get stored OTP
  const otpDoc = await admin.firestore().collection("otps").doc(uid).get();
  if (!otpDoc.exists) {
    throw new functions.https.HttpsError("not-found", "No OTP found");
  }

  const otpData = otpDoc.data()!;

  // Check expiration
  if (otpData.expiresAt.toMillis() < Date.now()) {
    throw new functions.https.HttpsError("deadline-exceeded", "OTP expired");
  }

  // Verify OTP
  if (otpData.otp !== otp) {
    throw new functions.https.HttpsError("invalid-argument", "Invalid OTP");
  }

  // Update user document
  await admin
    .firestore()
    .collection("users")
    .doc(uid)
    .update({
      universityEmail: otpData.universityEmail,
      emailVerified: true,
      university: otpData.universityEmail.split("@")[1],
    });

  // Mark OTP as verified
  await admin
    .firestore()
    .collection("otps")
    .doc(uid)
    .update({ verified: true });

  return { success: true };
});
```

**Frontend:**

```tsx
// frontend/src/pages/Onboarding.tsx
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";

function OnboardingEmailStep() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  const sendOTPFunc = httpsCallable(functions, "sendOTP");
  const verifyOTPFunc = httpsCallable(functions, "verifyOTP");

  const handleSendOTP = async () => {
    await sendOTPFunc({ universityEmail: email });
    setOtpSent(true);
  };

  const handleVerifyOTP = async () => {
    const result = await verifyOTPFunc({ otp });
    if (result.data.success) {
      // Move to next onboarding step
    }
  };

  return (
    <div>
      {!otpSent ? (
        <>
          <input value={email} onChange={(e) => setEmail(e.target.value)} />
          <button onClick={handleSendOTP}>Send Code</button>
        </>
      ) : (
        <>
          <input value={otp} onChange={(e) => setOtp(e.target.value)} />
          <button onClick={handleVerifyOTP}>Verify Code</button>
        </>
      )}
    </div>
  );
}
```

**Testing:**

1. Start emulators
2. Call `sendOTP` from frontend
3. Check Firestore emulator for OTP document
4. Check `mail` collection for email (if using Firebase Extensions)
5. Enter OTP and verify

---

#### **Issues #23, #25, #28: LeetCode Verification (Cloud Functions)**

**Where to work:** `firebase-functions/functions/src/leetcode/verifyProfile.ts`

**Example: Issue #23 - Implement backend LeetCode verification**

```typescript
// firebase-functions/functions/src/leetcode/verifyProfile.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import axios from "axios";

export const generateVerificationCode = functions.https.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Must be logged in"
      );
    }

    const { leetcodeUsername } = data;
    const uid = context.auth.uid;

    // Generate unique verification code
    const code = `LEETBOARD-${uid.substring(0, 6).toUpperCase()}`;

    // Store in Firestore
    await admin.firestore().collection("users").doc(uid).update({
      leetcodeUsername,
      leetcodeVerificationCode: code,
      leetcodeVerified: false,
    });

    return { code };
  }
);

export const verifyLeetCodeProfile = functions.https.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Must be logged in"
      );
    }

    const uid = context.auth.uid;

    // Get user document
    const userDoc = await admin.firestore().collection("users").doc(uid).get();
    const userData = userDoc.data()!;

    const { leetcodeUsername, leetcodeVerificationCode } = userData;

    // Call LeetCode API on Render
    const apiUrl =
      functions.config().leetboard.api_url ||
      "https://leetboard-ccvm.onrender.com";
    const apiKey = functions.config().leetboard.api_key;

    const response = await axios.get(`${apiUrl}/${leetcodeUsername}/profile`, {
      headers: { "x-api-key": apiKey },
    });

    const profile = response.data;

    // Check if verification code is in "about" field
    if (profile.about && profile.about.includes(leetcodeVerificationCode)) {
      // Verification successful
      await admin.firestore().collection("users").doc(uid).update({
        leetcodeVerified: true,
      });

      // Trigger initial data sync
      await syncUserData({ uid, leetcodeUsername });

      return { success: true };
    } else {
      return {
        success: false,
        error: "Verification code not found in LeetCode profile",
      };
    }
  }
);

async function syncUserData(params: { uid: string; leetcodeUsername: string }) {
  // This function syncs all LeetCode data (see Issue 23-24)
  // Will be implemented in next section
}
```

**Frontend:**

```tsx
// frontend/src/components/LeetCodeVerification.tsx
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";

function LeetCodeVerification() {
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  const generateCode = httpsCallable(functions, "generateVerificationCode");
  const verifyProfile = httpsCallable(functions, "verifyLeetCodeProfile");

  const handleGenerate = async () => {
    const result = await generateCode({ leetcodeUsername: username });
    setCode(result.data.code);
  };

  const handleVerify = async () => {
    setVerifying(true);
    const result = await verifyProfile({});
    setVerifying(false);

    if (result.data.success) {
      // Redirect to dashboard
    } else {
      alert(result.data.error);
    }
  };

  return (
    <div>
      <input value={username} onChange={(e) => setUsername(e.target.value)} />
      <button onClick={handleGenerate}>Generate Code</button>

      {code && (
        <>
          <div>
            Your code: <strong>{code}</strong>
          </div>
          <p>Paste this in your LeetCode "About Me" section</p>
          <button onClick={handleVerify} disabled={verifying}>
            {verifying ? "Verifying..." : "Verify"}
          </button>
        </>
      )}
    </div>
  );
}
```

**Testing:**

1. Generate code
2. Manually add code to a test LeetCode profile's "About Me"
3. Click Verify
4. Check if `leetcodeVerified` becomes `true` in Firestore

---

#### **Issues #29, #31, #7, #9, #12, #27: Dashboard Features (Cloud Functions + Frontend)**

**Example: Issue #29 - Dashboard refresh with rate limiting**

**Cloud Function:**

```typescript
// firebase-functions/functions/src/leetcode/syncUserData.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import axios from "axios";

export const refreshUserData = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Must be logged in"
    );
  }

  const uid = context.auth.uid;

  // Check rate limiting (5 refreshes per hour)
  const refreshMetaDoc = await admin
    .firestore()
    .collection("refreshMeta")
    .doc(uid)
    .get();

  if (refreshMetaDoc.exists) {
    const meta = refreshMetaDoc.data()!;
    const now = Date.now();
    const hourAgo = now - 60 * 60 * 1000;

    const recentRefreshes =
      meta.refreshHistory?.filter((ts: number) => ts > hourAgo) || [];

    if (recentRefreshes.length >= 5) {
      const oldestRefresh = Math.min(...recentRefreshes);
      const cooldownEnds = oldestRefresh + 60 * 60 * 1000;
      const secondsLeft = Math.ceil((cooldownEnds - now) / 1000);

      throw new functions.https.HttpsError(
        "resource-exhausted",
        `Rate limit exceeded. Try again in ${secondsLeft} seconds.`
      );
    }
  }

  // Get user data
  const userDoc = await admin.firestore().collection("users").doc(uid).get();
  const userData = userDoc.data()!;

  if (!userData.leetcodeVerified) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "LeetCode not verified"
    );
  }

  const { leetcodeUsername } = userData;

  // Call LeetCode API
  const apiUrl =
    functions.config().leetboard.api_url ||
    "https://leetboard-ccvm.onrender.com";
  const apiKey = functions.config().leetboard.api_key;

  const [profileRes, calendarRes, badgesRes] = await Promise.all([
    axios.get(`${apiUrl}/${leetcodeUsername}/profile`, {
      headers: { "x-api-key": apiKey },
    }),
    axios.get(
      `${apiUrl}/${leetcodeUsername}/calendar?year=${new Date().getFullYear()}`,
      {
        headers: { "x-api-key": apiKey },
      }
    ),
    axios.get(`${apiUrl}/${leetcodeUsername}/badges`, {
      headers: { "x-api-key": apiKey },
    }),
  ]);

  const now = admin.firestore.Timestamp.now();

  // Write to Firestore
  await Promise.all([
    // Update userProfiles
    admin
      .firestore()
      .collection("userProfiles")
      .doc(uid)
      .set({
        username: leetcodeUsername,
        ...profileRes.data,
        lastSyncedAt: now,
      }),

    // Update userCalendars
    admin
      .firestore()
      .collection("userCalendars")
      .doc(`${uid}_${new Date().getFullYear()}`)
      .set({
        username: leetcodeUsername,
        year: new Date().getFullYear(),
        ...calendarRes.data,
        submissionCalendar: JSON.parse(calendarRes.data.submissionCalendar),
        lastSyncedAt: now,
      }),

    // Update userBadges
    admin
      .firestore()
      .collection("userBadges")
      .doc(uid)
      .set({
        username: leetcodeUsername,
        ...badgesRes.data,
        lastSyncedAt: now,
      }),

    // Update leaderboards collection
    admin
      .firestore()
      .collection("leaderboards")
      .doc(uid)
      .set({
        username: leetcodeUsername,
        displayName: userData.fullName,
        avatar: profileRes.data.avatar,
        totalSolved: profileRes.data.totalSolved,
        currentStreak: calendarRes.data.streak,
        university: userData.university,
        publicProfile: userData.publicProfile || false,
        lastUpdatedAt: now,
      }),

    // Update refresh metadata
    admin
      .firestore()
      .collection("refreshMeta")
      .doc(uid)
      .set(
        {
          username: leetcodeUsername,
          lastManualRefreshAt: now,
          refreshHistory: admin.firestore.FieldValue.arrayUnion(Date.now()),
        },
        { merge: true }
      ),
  ]);

  return { success: true, lastSyncedAt: now.toMillis() };
});
```

**Frontend:**

```tsx
// frontend/src/pages/Dashboard.tsx
import { httpsCallable } from "firebase/functions";
import { doc, onSnapshot } from "firebase/firestore";
import { db, functions } from "@/lib/firebase";

function Dashboard() {
  const [profile, setProfile] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const refresh = httpsCallable(functions, "refreshUserData");

  // Listen to Firestore in real-time
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const unsubscribe = onSnapshot(doc(db, "userProfiles", uid), (snapshot) => {
      if (snapshot.exists()) {
        setProfile(snapshot.data());
      }
    });

    return () => unsubscribe();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh({});
    } catch (error: any) {
      if (error.code === "functions/resource-exhausted") {
        alert(error.message);
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div>
      <button onClick={handleRefresh} disabled={refreshing}>
        {refreshing ? "Refreshing..." : "Refresh Now"}
      </button>

      {profile && (
        <div>
          <h1>{profile.name}</h1>
          <p>Total Solved: {profile.totalSolved}</p>
          <p>
            Last synced:{" "}
            {new Date(profile.lastSyncedAt.toMillis()).toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
}
```

**Testing:**

1. Click refresh button
2. Check Firestore for updated data
3. Try refreshing 6 times in a row - should get rate limit error
4. Wait 1 hour or clear `refreshMeta` in emulator

---

#### **Issues #32, #35: Settings (Frontend + Cloud Functions)**

**Cloud Function:**

```typescript
// firebase-functions/functions/src/settings/updateProfile.ts
export const updateUserSettings = functions.https.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Must be logged in"
      );
    }

    const uid = context.auth.uid;
    const { publicProfile } = data;

    await admin
      .firestore()
      .collection("users")
      .doc(uid)
      .update({
        publicProfile: publicProfile === true,
      });

    // Also update leaderboards collection
    await admin
      .firestore()
      .collection("leaderboards")
      .doc(uid)
      .update({
        publicProfile: publicProfile === true,
      });

    return { success: true };
  }
);
```

**Frontend:**

```tsx
// frontend/src/pages/Settings.tsx
function Settings() {
  const [publicProfile, setPublicProfile] = useState(false);

  const updateSettings = httpsCallable(functions, "updateUserSettings");

  const handleToggle = async (checked: boolean) => {
    setPublicProfile(checked);
    await updateSettings({ publicProfile: checked });
  };

  return (
    <div>
      <label>
        <Switch checked={publicProfile} onCheckedChange={handleToggle} />
        Show me on public leaderboard
      </label>
    </div>
  );
}
```

---

## Common Patterns

### Pattern 1: Calling Cloud Functions from Frontend

```typescript
// Import
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";

// Define callable function
const myFunction = httpsCallable(functions, "myFunctionName");

// Call it
const result = await myFunction({ param1: "value" });
console.log(result.data);
```

### Pattern 2: Reading Firestore in Frontend

```typescript
// One-time read
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

const docRef = doc(db, "users", uid);
const snapshot = await getDoc(docRef);
const data = snapshot.data();

// Real-time listener
import { onSnapshot } from "firebase/firestore";

const unsubscribe = onSnapshot(doc(db, "users", uid), (snapshot) => {
  console.log(snapshot.data());
});

// Clean up listener
return () => unsubscribe();
```

### Pattern 3: Writing Cloud Function

```typescript
// firebase-functions/functions/src/index.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

export const myFunction = functions.https.onCall(async (data, context) => {
  // Check auth
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Must be logged in"
    );
  }

  // Get parameters
  const { param1 } = data;

  // Do stuff
  const result = await admin
    .firestore()
    .collection("users")
    .doc(context.auth.uid)
    .get();

  // Return data
  return { success: true, data: result.data() };
});
```

### Pattern 4: Calling LeetCode API from Cloud Function

```typescript
import axios from "axios";

const apiUrl =
  functions.config().leetboard.api_url || "https://leetboard-ccvm.onrender.com";
const apiKey = functions.config().leetboard.api_key;

const response = await axios.get(`${apiUrl}/${username}/profile`, {
  headers: { "x-api-key": apiKey },
});

const data = response.data;
```

### Pattern 5: Locked Overlay for Gated Content

When you need to show preview content that requires verification (LeetCode linking, premium features, etc.), use the `LockedOverlay` component:

**Component Location:** `frontend/src/components/dashboard/LockedOverlay.tsx`

```tsx
// Import the component
import LockedOverlay from "@/components/dashboard/LockedOverlay";

// Wrap your content with conditional overlay
<div className="relative bg-card rounded-xl border border-border p-5">
  {!isVerified && (
    <LockedOverlay
      message="Link your LeetCode account to unlock"
      buttonText="Go to Settings"
      buttonOnClick={() => navigate("/settings")}
    />
  )}

  {/* Your content that should be blurred when locked */}
  <h2>Protected Content</h2>
  <p>Stats: {isVerified ? actualData : placeholderData}</p>
</div>
```

**Features:**
- Blur effect on background content (`backdrop-blur-sm`)
- Lock icon with customizable message
- Call-to-action button with customizable text and handler
- Accessibility support (ARIA attributes)
- Responsive design

**Use Cases:**
- Dashboard sections requiring LeetCode verification
- Premium features requiring subscription
- Content requiring specific permissions
- Onboarding flows with locked future steps

---

## Team Collaboration Guide

### For Python Developers Using AI Assistants

**You know Python, not JavaScript/TypeScript. That's okay!**

JavaScript/TypeScript is very similar to Python. Here's a quick translation:

| Python              | JavaScript/TypeScript                                 |
| ------------------- | ----------------------------------------------------- |
| `def function():`   | `function function() {` or `const function = () => {` |
| `if condition:`     | `if (condition) {`                                    |
| `for item in list:` | `for (const item of list) {`                          |
| `dictionary = {}`   | `const obj = {}`                                      |
| `list = []`         | `const arr = []`                                      |
| `print()`           | `console.log()`                                       |
| `try: except:`      | `try { } catch (error) { }`                           |
| `await func()`      | `await func()` (same!)                                |
| `async def func():` | `async function func() {`                             |

### Using AI Coding Assistants (Cursor, Copilot, etc.)

**Best practices:**

1. **Show the assistant this document** - Paste relevant sections into your prompt

2. **Be specific** - Instead of "fix the navbar", say:

   > "In frontend/src/components/Navbar.tsx, change the button text from 'LeetBoard' to 'Use Now' (Issue #1)"

3. **Ask for explanations** - If you don't understand generated code:

   > "Explain what `httpsCallable` does in this code"

4. **Test incrementally** - Don't implement 5 issues at once. Do one, test, commit, then next.

5. **Use emulators** - Always test with Firebase emulators before deploying

### Git Workflow

```bash
# Create a branch for your issue
git checkout -b issue-1-navbar-cta

# Make changes, test locally

# Commit
git add .
git commit -m "Fix issue #1: Replace navbar CTA label with 'Use Now'"

# Push
git push origin issue-1-navbar-cta

# Create Pull Request on GitHub
```

### Getting Help

**If stuck:**

1. Check this document first
2. Check Firebase docs: https://firebase.google.com/docs
3. Ask in team chat with specific error messages
4. Use AI assistant with context from this document

---

## Appendix: Setting Up Environment Variables

### Firebase Functions Config

**For local development:**

Create `firebase-functions/functions/.env`:

```
LEETBOARD_API_URL=https://leetboard-ccvm.onrender.com
LEETBOARD_API_KEY=your-api-key-here
```

**For production:**

```bash
cd firebase-functions
firebase functions:config:set leetboard.api_url="https://leetboard-ccvm.onrender.com"
firebase functions:config:set leetboard.api_key="your-api-key-here"
firebase deploy --only functions
```

### Frontend Firebase Config

Create `frontend/.env`:

```
VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=your-app-id
```

Then in `frontend/src/lib/firebase.ts`:

```typescript
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
```

---

## Quick Reference: File Locations

| What you're building    | Where to write code                  |
| ----------------------- | ------------------------------------ |
| UI components           | `frontend/src/components/`           |
| Pages                   | `frontend/src/pages/`                |
| Cloud Functions         | `firebase-functions/functions/src/`  |
| Firestore rules         | `firebase-functions/firestore.rules` |
| Frontend Firebase setup | `frontend/src/lib/firebase.ts`       |
| Styles                  | `frontend/src/index.css` (Tailwind)  |

---

**Remember:**

- Frontend reads Firestore, never writes
- Cloud Functions handle all writes and business logic
- Always test with emulators before deploying
- Ask questions if stuck!

---

## Implementation Order Recommendation

**Phase 1: Foundation (Do these first)**

1. #13 - Firebase Google OAuth authentication
2. #15 - Onboarding redirect logic
3. #18 - University email verification via OTP
4. #19 - University email domain matching
5. #21 - Store onboarding completion state

**Phase 2: LeetCode Integration**

6. #23 - Backend LeetCode profile verification
7. #25 - Unique LeetCode verification codes
8. #28 - Display verification status
9. #29 - Dashboard refresh with rate limiting
10. #31 - Fetch and display heatmap data

**Phase 3: UI Polish & Features**

11. #6 - Replace navbar CTA
12. #11 - Add Home page
13. #14 - "How it works" standalone page
14. #16 - Remove Private Rooms from navbar
15. #17 - Redesign hero cards
16. #20 - Redesign universities section
17. #7 - Change heatmap color to green
18. #9 - Update dashboard UI
19. #12 - Display verification badges
20. #27 - Ensure avatar displays correctly

**Phase 4: Leaderboards**

21. #22 - Home page leaderboard preview
22. #30 - Public Leaderboard page
23. #33 - Leaderboard filters
24. #34 - Leaderboard search
25. #36 - Top 50 with pagination
26. #8 - Always show current user
27. #10 - Remove profile clickability

**Phase 5: Settings & Misc**

28. #32 - Public profile visibility toggle
29. #35 - Update settings page UI
30. #26 - Private Rooms placeholder on Home
31. #37 - Rooms "Coming Soon" page
32. #38 - Lovable preview for Coming Soon
33. #39 - Update "How it works" copy

**Phase 6: Final Polish**

34. #40 - Fix security issues
35. #41 - Change font to Inter

**Why this order?**
- Phase 1 sets up the authentication foundation
- Phase 2 enables core LeetCode functionality
- Phase 3 makes the app usable
- Phase 4 adds competitive features
- Phase 5 adds settings and placeholders
- Phase 6 secures and polishes everything
