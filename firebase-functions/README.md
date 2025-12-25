# 📁 LeetBoard Firebase Backend

This folder contains all Firebase resources used by the LeetBoard platform. It powers authentication, user data storage, private rooms, scheduled sync, and Cloud Functions for interacting with the private LeetCode API.

## 🚀 Project Structure

```
firebase-functions/
│
├── firebase.json                 # Emulator + function config
├── .firebaserc                   # Firebase project alias mapping
├── firestore.rules               # Firestore security rules
├── firestore.indexes.json        # Required composite indexes
│
└── functions/
    ├── package.json              # Functions dependencies
    ├── tsconfig.json             # TypeScript config
    ├── src/
    │   └── index.ts              # Cloud Functions entry point
    └── lib/                      # Auto-generated JS build output
```

This folder is intentionally isolated from the rest of the repo so the backend can be versioned, tested, and deployed independently.

## ⚙️ Setup Instructions

1. **Install Firebase CLI**

   ```bash
   npm install -g firebase-tools
   firebase login
   ```

2. **Install Cloud Functions dependencies**

   ```bash
   cd firebase-functions/functions
   npm install
   ```

3. **Build Cloud Functions**  
   Firebase runs JavaScript, not TypeScript. Build before starting emulators or deploying:

   ```bash
   npm run build
   ```

   This generates the `lib/` folder used by the emulator and deploys.

4. **Start Firebase Emulators (Auth, Firestore, Functions)**  
   From inside `firebase-functions/` run:

   ```bash
   firebase emulators:start
   ```

   | Service            | URL                   |
   | ------------------ | --------------------- |
   | Emulator UI        | http://localhost:4000 |
   | Firestore Emulator | http://localhost:8080 |
   | Functions Emulator | http://localhost:5001 |
   | Auth Emulator      | http://localhost:9099 |

## 🔑 Firebase Project Info

- **Project ID:** `leetboard-misbahan`
- **Region:** `nam5`
- **Auth method:** Email Link Authentication
- **Firestore:** Native mode
- **Functions Language:** TypeScript

## 🔐 Cloud Functions (planned)

1. **syncUserStats**

   - Triggers: manual refresh, hourly scheduler, first login
   - Pulls data from private LeetCode API and writes to `users/{uid}/stats`

2. **verifyLeetCodeProfile**

   - Checks About Me / Signature for a temporary verification code

3. **createPrivateRoom / joinPrivateRoom**

   - Generates invite codes, manages membership and leaderboards

4. **scheduledSync**
   - Cloud Scheduler cron that triggers `syncUserStats` for recent active users

## 🗂️ Firestore Rules

- File: `firebase-functions/firestore.rules`
- Enforces strict access control (users manage only their own profile, leaderboards are public, rooms require membership, writes validated to prevent spoofing). Rules will expand as the schema finalizes.

## 🧪 Emulator Notes

- Functions hot-reload on file changes
- Emulator traffic stays local (no prod writes)
- Emulator UI is perfect for inspecting collections and debugging functions

## 🌐 Integration With LeetBoard Private API

Firebase functions call `https://leetboard-ccvm.onrender.com/<username>` with header `x-api-key: <LEETBOARD_API_KEY>`. Confirmed endpoints:

| Endpoint                     | Purpose                     |
| ---------------------------- | --------------------------- |
| `/:username`                 | Basic profile summary       |
| `/:username/profile`         | Full stats snapshot         |
| `/:username/calendar`        | Year heatmap data           |
| `/:username/acSubmission`    | Recent accepted submissions |
| `/:username/badges`          | Badges overview             |
| `/:username/solved`          | Solved counts               |
| `/:username/contest`         | Contest rating              |
| `/:username/contest/history` | Contest history             |

### Environment configs

- **Local emulators:** set `LEETBOARD_API_BASE_URL=http://localhost:3000` (matches `npm run dev` for the API) and keep the secret in `firebase-functions/functions/.env`.
- **Production functions:** set `LEETBOARD_API_BASE_URL` to the Render URL (e.g., `https://leetboard-ccvm.onrender.com`) plus the real secret via `firebase functions:config:set`.
- This mirrors how Cloud Functions read `functions.config().leetboard.*` in prod while `.env` powers local testing.

## 🧩 Typical Development Flow

1. Work on functions (`firebase-functions/functions/src/index.ts`)
2. Build TypeScript (`npm run build`)
3. Start emulators (`cd firebase-functions && firebase emulators:start`)
4. Test locally (call emulated functions, inspect Firestore writes)
5. Deploy (`firebase deploy --only functions` and/or `--only firestore`)

## 🎯 Why This Matters

This README keeps backend knowledge centralized: structure, emulator usage, build steps, API integration, and upcoming functions-saving time when revisiting the project later.
