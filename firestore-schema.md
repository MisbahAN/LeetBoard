# Firestore Schema Design - Purpose First, No Guessing

This document defines **exactly what Firestore is used for in LeetBoard**, mapped one-to-one to the **real deployed API payloads**.
It is intentionally descriptive, not prescriptive; no schema exists without a clear product purpose.

**Important principle**

Firestore is **not** the source of truth for LeetCode data.
Your Render-hosted LeetCode API is the source of truth.
Firestore exists solely to **cache, aggregate, rank, and secure access** to that data.

---

## 1. `users` collection

### Purpose

Authentication, onboarding, identity, university email verification, and LeetCode ownership verification.

This collection exists independently of LeetCode data.

### Used by

- Firebase Authentication
- Onboarding flow (email verification, profile info collection)
- Access control
- Room membership
- Leaderboard identity display
- Settings page

### Derived from

- Firebase Auth (Google OAuth)
- User-provided onboarding data (university email, profile info)
- LeetCode verification step (temporary code placed in profile)

### Stored data (actual schema)

**Authentication & Identity:**
- `uid` - Firebase Auth user ID (string)
- `email` - Google account email from OAuth (string)
- `displayName` - Google display name (string)
- `photoURL` - Google profile photo URL (string)
- `createdAt` - Account creation timestamp (Firestore Timestamp)
- `updatedAt` - Last update timestamp (Firestore Timestamp)

**University Email Verification:**
- `universityEmail` - Verified university email (string, e.g., "misbahan@ualberta.ca")
- `university` - University name extracted from email domain during verification (string, e.g., "University of Alberta")
- `emailVerified` - Boolean, is university email verified? (boolean)
- `emailVerificationRequestCount` - Rate limiting counter, resets hourly (number, optional)
- `emailVerificationLastRequest` - Timestamp of last verification request (Firestore Timestamp, optional)

**Onboarding Profile Data:**
- `firstName` - User's first name (string)
- `lastName` - User's last name (string)
- `fullName` - Concatenated first + last name (string, computed)
- `degreeLevel` - One of: "bachelors" | "masters" | "phd" | "other" (string)
- `program` - e.g., "Computer Science" (string)
- `graduationYear` - Number (e.g., 2026) (number)
- `onboardingComplete` - Boolean, set to true after profile step completion (boolean)

**LeetCode Verification:**
- `leetcodeUsername` - Linked LeetCode username (string)
- `leetcodeVerified` - Boolean, is LeetCode verified? (boolean)
- `leetcodeAvatar` - LeetCode profile avatar URL (string, nullable, synced from API)

**Visibility Settings:**
- `publicProfile` - Boolean, show on public leaderboard? (boolean, default: false)
- `leetcodeProfilePublic` - Boolean, show LeetCode data publicly? (boolean, default: false)

**No LeetCode stats live in this collection.**

**Security notes for protected fields:**
- `emailVerified`, `publicProfile`, and `leetcodeProfilePublic` are protected fields
- Only Cloud Functions can write these fields (enforced by Firestore Rules)
- Frontend cannot bypass these via direct Firestore writes
- `publicProfile` and `leetcodeProfilePublic` default to false (privacy-first)
- Users must explicitly opt-in via onboarding or Settings page
- Controls access to leaderboard display and public LeetCode data sharing

**Validation rules:**
- `degreeLevel`: Must be one of ["bachelors", "masters", "phd", "other"]
- `graduationYear`: Must be between current year and current year + 10
- `firstName`, `lastName`, `program`: Non-empty strings, trimmed
- `university`: Extracted from SUPPORTED_UNIVERSITIES mapping, falls back to domain if not found

---

## 2. `userProfiles` collection

### Purpose

Cached snapshot of `/:username` and `/:username/profile` from Render API.

This is the **primary dashboard cache**.

### Used by

- Dashboard header
- Avatar display
- Solved counts
- Difficulty breakdown
- Recent submissions
- Profile preview in leaderboards and rooms

### Derived from

- Render API endpoints: `/:username` and `/:username/profile`
- Updated by `ingestLeetCodeProfile` Cloud Function

### Stored data (actual schema)

- `username` - LeetCode username (string)
- `name` - Display name from LeetCode (string, nullable)
- `avatar` - Profile avatar URL (string, nullable)
- `ranking` - Global ranking (number, nullable)
- `reputation` - Reputation score (number, nullable)
- `country` - Country code or name (string, nullable)
- `school` - School name from LeetCode profile (string, nullable)
- `company` - Company name from LeetCode profile (string, nullable)
- `about` - Bio/about text (string, nullable)
- `totalSolved` - Total problems solved (number)
- `easySolved` - Easy problems solved (number)
- `mediumSolved` - Medium problems solved (number)
- `hardSolved` - Hard problems solved (number)
- `totalQuestions` - Total questions available (number)
- `submissionStats` - Submission statistics arrays (array)
- `recentSubmissions` - Recent submission records (array)
- `lastSyncedAt` - Last sync timestamp (Firestore Timestamp)

This document is **fully overwritten on refresh** by Cloud Functions.

---

## 3. `userCalendars` collection

### Purpose

Heatmap, streaks, and activity visualization.

Separated intentionally to avoid bloating profile reads.

### Used by

- GitHub-style submission heatmap
- Streak display
- Longest streak calculations
- Room comparisons

### Derived from

- Render API endpoint: `/:username/calendar?year=YYYY`
- Updated by `ingestLeetCodeProfile` Cloud Function

### Stored data (actual schema)

- `username` - LeetCode username (string)
- `year` - Calendar year (number)
- `activeYears` - List of years with activity (array of numbers)
- `streak` - Current streak days (number)
- `totalActiveDays` - Total days with submissions (number)
- `dccBadges` - Daily Coding Challenge badges (array)
- `submissionCalendar` - Map of unix timestamps to submission counts (Map<string, number>, parsed from API)
- `lastSyncedAt` - Last sync timestamp (Firestore Timestamp)

**Document key format:** `{username}_{year}` (e.g., "misbahan_2025")

One document **per user per year**.

---

## 4. `userBadges` collection

### Purpose

Badge display and streak milestone tracking.

### Used by

- Dashboard badge section
- Profile cards
- Future achievements UI

### Derived from

- Render API endpoint: `/:username/badges`
- Updated by `ingestLeetCodeProfile` Cloud Function

### Stored data (actual schema)

- `username` - LeetCode username (string)
- `badges` - Array of earned badges (array of objects)
- `upcomingBadges` - Array of upcoming badges (array of objects)
- `activeBadge` - Currently active badge (object, nullable)
- `badgesCount` - Total badge count (number)
- `lastSyncedAt` - Last sync timestamp (Firestore Timestamp)

---

## 5. `leaderboards` collection

### Purpose

Fast, sortable reads without recomputation.

Firestore cannot efficiently compute aggregates; leaderboard values must be materialized.

### Used by

- Global leaderboard
- Private room leaderboards
- Sorting and filtering

### Derived from

- Render API endpoints: `/:username/profile` and `/:username/calendar`
- User profile data from `users` collection
- Updated by `ingestLeetCodeProfile` Cloud Function on manual refresh

### Stored data (actual schema)

- `uid` - Firebase Auth user ID (string)
- `username` - LeetCode username (string, document key)
- `displayName` - Display name for leaderboard (string)
- `avatar` - Profile avatar URL (string, nullable)
- `totalSolved` - Total problems solved (number)
- `solvedLast30` - Problems solved in current calendar month (number, computed)
- `currentStreak` - Current streak days (number, computed)
- `longestStreak` - Longest streak days (number, computed)
- `graduationYear` - Graduation year from user profile (number, nullable)
- `program` - Program from user profile (string, nullable)
- `degreeLevel` - Degree level from user profile (string: "bachelors" | "masters" | "phd" | "other", nullable)
- `university` - University name from user profile (string, nullable)
- `publicProfile` - Is profile public? (boolean, synced from users collection)
- `leetcodeProfilePublic` - Show LeetCode username publicly? (boolean, synced from users collection)
- `lastUpdatedAt` - Last update timestamp (Firestore Timestamp)

**Document key:** LeetCode username (lowercase)

**Computed fields:**
- `solvedLast30`: Calculated from submission calendar, counts submissions in current calendar month (not rolling 30 days)
- `currentStreak`: Calculated from submission calendar, consecutive days ending today or yesterday
- `longestStreak`: Calculated from submission calendar, longest consecutive streak ever

**Visibility:**
- Only profiles with `publicProfile: true` are displayed on public leaderboards
- Only profiles with `leetcodeProfilePublic: true` show LeetCode username publicly
- `updateUserSettings` Cloud Function syncs visibility changes to this collection
- Cache is automatically rebuilt when visibility settings change to reflect updates immediately

---

## 6. `leaderboardCache` collection

### Purpose

Pre-sorted, pre-filtered leaderboard data for instant loading without querying and sorting the full `leaderboards` collection.

This collection stores 8 cache documents (4 sort metrics × 2 visibility levels) that are rebuilt whenever leaderboard data changes.

### Used by

- Leaderboard page (main and public views)
- Fast sorting and filtering
- University-specific leaderboards

### Derived from

- `leaderboards` collection
- Rebuilt by `rebuildLeaderboardCache` Cloud Function

### Stored data (actual schema)

**Document keys:**
- `main-currentStreak` - All users sorted by current streak
- `main-totalSolved` - All users sorted by total solved
- `main-solvedLast30` - All users sorted by solved this month
- `main-longestStreak` - All users sorted by longest streak
- `public-currentStreak` - Public users only sorted by current streak
- `public-totalSolved` - Public users only sorted by total solved
- `public-solvedLast30` - Public users only sorted by solved this month
- `public-longestStreak` - Public users only sorted by longest streak

**Document structure:**
- `users` - Array of leaderboard user objects (array)
- `lastUpdated` - Timestamp when cache was built (Firestore Timestamp)
- `totalUsers` - Total number of users in this cache (number)

**User object structure in array:**
- `uid` - Firebase Auth user ID (string)
- `displayName` - Display name (string)
- `avatar` - Avatar URL (string, nullable)
- `university` - University name (string, nullable)
- `totalSolved` - Total problems solved (number)
- `solvedLast30` - Solved this month (number)
- `currentStreak` - Current streak (number)
- `longestStreak` - Longest streak (number)
- `graduationYear` - Graduation year (number, nullable)
- `program` - Program (string, nullable)
- `degreeLevel` - Degree level (string, nullable)
- `leetcodeUsername` - LeetCode username (string, nullable if leetcodeProfilePublic is false)
- `rank` - Computed rank based on sort metric (number)

**Cache Rebuild Triggers:**
- Hourly scheduled refresh (`refreshLeaderboardData`)
- Visibility setting changes (`updateUserSettings`)
- Manual cache rebuild (`rebuildLeaderboardCache` callable function)

**Performance:**
- Eliminates need to query, sort, and rank 75+ users on every page load
- Frontend reads single document based on selected metric and visibility
- Ranks are pre-computed during cache build

---

## 7. `rooms` collection

### Purpose

Private competition spaces.

### Used by

- Invite links
- Member management
- Scoped leaderboards

### Stored data (actual schema)

- `roomId` - Unique room identifier (string, document key)
- `name` - Room name (string)
- `description` - Room description (string, nullable)
- `ownerUid` - Firebase Auth UID of room creator (string)
- `inviteCode` - Unique invite code for joining (string)
- `createdAt` - Room creation timestamp (Firestore Timestamp)
- `updatedAt` - Last update timestamp (Firestore Timestamp)

**Note:** Room functionality is planned but not yet fully implemented.

---

## 7. `roomMembers` subcollection

### Purpose

Membership tracking and per-room stat isolation.

### Used by

- Room leaderboards
- Permission checks
- Member removal

### Stored data (actual schema)

- `uid` - Firebase Auth user ID (string, document key)
- `username` - LeetCode username (string)
- `joinedAt` - Timestamp when user joined room (Firestore Timestamp)
- `cachedStats` - Optional cached stats for room leaderboard (object, optional)

**Document path:** `rooms/{roomId}/members/{uid}`

**Note:** Room functionality is planned but not yet fully implemented.

---

## 8. `refreshMeta` collection

### Purpose

Protect the Render API and prevent abuse.

### Used by

- Manual refresh cooldown enforcement
- UI sync status display
- Rate limiting logic

### Derived from

- Refresh actions (manual or scheduled)

### Stored data (actual schema)

- `username` - LeetCode username (string, document key)
- `lastAutoRefreshAt` - Last automatic refresh timestamp (Firestore Timestamp, nullable)
- `lastManualRefreshAt` - Last manual refresh timestamp (Firestore Timestamp, nullable)
- `manualCooldownUntil` - Timestamp when manual refresh is allowed again (Firestore Timestamp, nullable)

**Note:** Refresh meta tracking is planned but may not be fully implemented.

---

## 9. `emailVerifications` collection

### Purpose

Track and manage university email verification requests and tokens for magic link email verification.

This collection is **never accessed by the client** - only Cloud Functions read/write.

### Used by

- `sendUniversityEmailVerification` Cloud Function
- `verifyEmailToken` Cloud Function
- Rate limiting logic
- Token validation and expiry checks

### Derived from

- User-initiated verification requests during onboarding

### Stored data (actual schema)

- `uid` - Firebase Auth user ID who requested verification (string)
- `email` - University email being verified (string, e.g., "misbahan@ualberta.ca")
- `token` - Secure random token (string, 64 character hex from crypto.randomBytes(32))
- `createdAt` - Timestamp when verification was requested (Firestore Timestamp)
- `expiresAt` - Timestamp when token expires (Firestore Timestamp, createdAt + 15 minutes)
- `verified` - Has this verification been completed? (boolean)
- `verifiedAt` - Timestamp when verification was completed (Firestore Timestamp, optional)

**Document key:** Random document ID generated by Firestore

**Security notes:**
- Tokens are one-way random (not reversible to email or uid)
- Tokens expire after 15 minutes
- Tokens are reusable until expiry (not invalidated after first use)
- Client cannot read or write this collection (Firestore rules deny all client access)
- Used for rate limiting: max 5 verification requests per user per hour
- Only Cloud Functions can access this collection

**Indexes required:**
- Composite: `(token ASC, verified ASC)` - for token lookup during verification
- Composite: `(uid ASC, createdAt DESC)` - for rate limiting queries
- Single: `expiresAt ASC` - for cleanup of expired tokens

**Validation:**
- Email must match SUPPORTED_UNIVERSITIES domain list
- Token must be unique across all documents
- Rate limiting prevents spam (5 requests/hour per user)

---

## 10. `mail` collection

### Purpose

Trigger the Firebase Trigger Email extension to send transactional emails.

This collection is **written by Cloud Functions** and **read by the Trigger Email extension**.

### Used by

- Firebase Trigger Email extension (official Firebase extension)
- `sendUniversityEmailVerification` Cloud Function

### Derived from

- Email sending requests from Cloud Functions

### Stored data (actual schema)

**Document structure written by Cloud Functions:**
- `to` - Recipient email address (string, e.g., "misbahan@ualberta.ca")
- `message.subject` - Email subject line (string)
- `message.html` - HTML email body (string)
- `message.text` - Plain text email body (string, fallback)

**Fields added by Trigger Email extension:**
- `delivery.state` - Delivery state (string: "PENDING" | "PROCESSING" | "SUCCESS" | "ERROR")
- `delivery.attempts` - Number of send attempts (number)
- `delivery.startTime` - When sending started (Firestore Timestamp)
- `delivery.endTime` - When sending completed (Firestore Timestamp, optional)
- `delivery.error` - Error message if delivery failed (string, optional)
- `delivery.info` - Additional delivery information (object, optional)

**Document key:** Auto-generated by Firestore

**Security notes:**
- Client cannot read or write this collection (Firestore rules deny all client access)
- Only Cloud Functions write new documents
- Extension processes and updates documents with delivery status
- Documents can be automatically deleted after successful delivery (configured in extension settings)

**Email templates:**
- University email verification: Contains magic link with token
- Format: `https://leetboard.vercel.app/verify-email?token={token}`

---

## 11. `leetcodeVerifications` collection

### Purpose

Track and manage LeetCode profile verification codes.

This collection stores verification codes that users must add to their LeetCode profile to prove ownership.

This collection is **never accessed by the client** - only Cloud Functions read/write.

### Used by

- `generateLeetCodeVerificationCode` Cloud Function
- `verifyLeetCodeProfile` Cloud Function
- Rate limiting logic
- Code uniqueness validation

### Derived from

- User-initiated LeetCode verification requests during onboarding

### Stored data (actual schema)

- `uid` - Firebase Auth user ID who requested verification (string)
- `leetcodeUsername` - LeetCode username being verified (string)
- `code` - Random 8-character verification code (string, format: "LC-XXXX-XXXX")
- `createdAt` - Timestamp when code was generated (Firestore Timestamp)
- `verified` - Has this verification been completed? (boolean)
- `verifiedAt` - Timestamp when verification was completed (Firestore Timestamp, optional)

**Document key:** Verification code itself (e.g., "LC-1A2B-3C4D")

**Security notes:**
- Codes are random 8-character alphanumeric strings
- Codes must be unique across all documents
- Client cannot read or write this collection (Firestore rules deny all client access)
- Used for rate limiting: max 5 code generation requests per user per 24 hours
- Only Cloud Functions can access this collection
- Codes do not expire (user can verify at any time)

**Indexes required:**
- Composite: `(uid ASC, createdAt DESC)` - for rate limiting queries
- Composite: `(uid ASC, leetcodeUsername ASC, verified ASC)` - for finding user's active verification
- Single: `code ASC` - for code uniqueness checks (document key serves this purpose)

**Validation:**
- Code format: "LC-" followed by 4 alphanumeric chars, hyphen, 4 more alphanumeric chars
- Code must be unique (checked before creation)
- Rate limiting prevents spam (5 codes/24 hours per user)
- User can only have one unverified code per username at a time

**Workflow:**
1. User requests code via `generateLeetCodeVerificationCode`
2. Function generates unique code, stores in this collection
3. Function updates `users` document with `leetcodeUsername` and `leetcodeVerified: false`
4. User adds code to LeetCode profile "About" section
5. User clicks verify, triggers `verifyLeetCodeProfile`
6. Function fetches LeetCode profile, checks for code in "about" field
7. If code found, marks verification as verified, updates `users.leetcodeVerified: true`

---

## 12. `leetcodeVerificationAttempts` collection

### Purpose

Track and rate-limit LeetCode profile verification attempts to prevent abuse.

This collection is **never accessed by the client** - only Cloud Functions read/write.

### Used by

- `verifyLeetCodeProfile` Cloud Function
- Rate limiting logic
- Attempt tracking

### Derived from

- User-initiated LeetCode profile verification requests during onboarding

### Stored data (actual schema)

- `uid` - Firebase Auth user ID who attempted verification (string)
- `username` - LeetCode username being verified (string)
- `attemptedAt` - Timestamp when verification attempt was made (Firestore Timestamp)

**Document key:** Auto-generated by Firestore

**Security notes:**
- Client cannot read or write this collection (Firestore rules deny all client access)
- Only Cloud Functions write new documents
- Used for rate limiting: max 10 verification attempts per user per 24 hours
- Only Cloud Functions can access this collection
- Automatic cleanup of old attempts not implemented (documents accumulate over time)

**Purpose:**
- Prevents brute force attacks on LeetCode verification
- Tracks recent verification attempts to enforce rate limits
- Simple and efficient querying: `uid + attemptedAt > oneHourAgo`

---

## 13. `universityStandingsCache` collection

### Purpose

Pre-computed university standings and records for instant loading without aggregating from leaderboards collection.

This collection stores 4 cache documents (one per sort metric) that are rebuilt whenever leaderboard data changes.

### Used by

- University Standings page
- Fast sorting by aggregate metrics
- Record champion lookups

### Derived from

- `leaderboards` collection
- Rebuilt by `rebuildUniversityStandingsCache` Cloud Function

### Stored data (actual schema)

**Document keys:**
- `main-totalSolved` - Universities sorted by total problems solved
- `main-totalSolvedLast30` - Universities sorted by solved this month
- `main-avgPerStudent` - Universities sorted by average per active student
- `main-activeStudents` - Universities sorted by active student count

**Document structure:**
- `universities` - Array of university standing objects (array)
- `lastUpdated` - Timestamp when cache was built (Firestore Timestamp)
- `totalUniversities` - Total number of universities in this cache (number)

**University object structure in array:**
- `rank` - Computed rank based on sort metric (number)
- `universityName` - University name (string)
- `universityLogo` - Logo path (string)
- `totalSolved` - Total problems solved by all students (number)
- `totalSolvedLast30` - Total solved this month by all students (number)
- `activeStudentCount` - Number of students with activity (number)
- `avgSolvedPerActiveStudent` - Average problems per student (number)
- `longestStreakRecord` - Record holder object (object)
- `currentStreakLeader` - Record holder object (object)
- `individualTotalSolvedRecord` - Record holder object (object)

**Record holder object structure:**
- `value` - Record value (number)
- `userId` - Firebase Auth user ID (string)
- `displayName` - Display name (string)
- `leetcodeUsername` - LeetCode username if public (string, nullable)
- `avatar` - Avatar URL (string, nullable)
- `isPublic` - Is profile public? (boolean)

**Cache Rebuild Triggers:**
- Hourly scheduled refresh (via leaderboard rebuild)
- Manual cache rebuild (`rebuildUniversityStandingsCache` callable function)
- Leaderboard cache rebuild (automatic)

**Performance:**
- Eliminates need to aggregate from leaderboards on every page load
- Ranks are pre-computed during cache build
- Frontend reads single document based on selected metric

---

## Firestore Rules Summary

### Protected Collections (Cloud Functions only)
- `emailVerifications` - No client access
- `mail` - No client access
- `leetcodeVerifications` - No client access
- `leetcodeVerificationAttempts` - No client access

### User-Accessible Collections
- `users/{userId}` - Read/write: authenticated user matching userId
  - **Protected fields** (Cloud Functions only): `emailVerified`, `publicProfile`, `leetcodeProfilePublic`
  - Users cannot modify protected fields directly
  - Updates that attempt to change protected fields are blocked unless from Cloud Functions

### Default Deny
- All other collections deny client access by default
- Future collections (rooms, leaderboards) will have specific rules when implemented

---

## Data Flow Summary

### Onboarding Flow
1. **Google Sign-in** → Creates `users` document with basic auth data
2. **Email Verification** → `emailVerifications` document created → magic link sent via `mail` → user clicks link → `verifyEmailToken` extracts university name from domain and updates `users.emailVerified` and `users.university`
3. **Profile Info** → `saveProfileInfo` updates `users` with name, degree, program, graduation year, and visibility settings
4. **LeetCode Verification** → `generateLeetCodeVerificationCode` creates `leetcodeVerifications` document → user adds code to LeetCode → `verifyLeetCodeProfile` checks code → updates `users.leetcodeVerified` and creates initial `leaderboards` entry

### Dashboard Data Flow
1. User navigates to dashboard
2. Frontend calls `getDashboardData` Cloud Function
3. Function fetches data from Render API (profile, calendar, badges)
4. Function computes aggregates (solvedLast30 from current calendar month, currentStreak, longestStreak)
5. Function returns cached data directly to frontend (no Firestore write for dashboard-only data)
6. Leaderboard data is updated separately during LeetCode verification or manual refresh

### Leaderboard Data Flow
1. Hourly scheduled function `refreshLeaderboardData` runs automatically
2. Function fetches all verified users from `users` collection
3. For each user, fetches data from Render API
4. Computes aggregates and updates `leaderboards` collection
5. Function also updates `users.leetcodeAvatar` field for avatar consistency
6. After all updates, rebuilds `leaderboardCache` collection for fast reads

### Settings Updates
1. **Profile Updates** → `updateProfileInfo` Cloud Function updates `users` document with name, degree, program, graduation year
2. **Visibility Toggles** → `updateUserSettings` Cloud Function updates `users` document and syncs `publicProfile`/`leetcodeProfilePublic` to `leaderboards` collection, then rebuilds cache immediately

---

## Cloud Functions Reference

### Authentication & Onboarding
- `sendUniversityEmailVerification` - Creates verification token, sends email
- `verifyEmailToken` - Validates token, marks email as verified, extracts and saves university name from domain
- `saveProfileInfo` - Saves profile data, marks onboarding complete
- `generateLeetCodeVerificationCode` - Generates unique verification code
- `verifyLeetCodeProfile` - Verifies LeetCode ownership via profile code, creates initial leaderboard entry

### Dashboard & Data
- `getDashboardData` - Fetches LeetCode data from Render API, computes aggregates, returns to frontend

### Leaderboard
- `refreshLeaderboardData` - Scheduled hourly function that updates all verified users' leaderboard data
- `rebuildLeaderboardCache` - Callable function that rebuilds the 8 cache documents from leaderboards collection
- `onUserProfileUpdate` - Firestore trigger that updates leaderboard when user profile changes

### User Settings
- `updateUserSettings` - Updates visibility settings (publicProfile, leetcodeProfilePublic), syncs to leaderboards, rebuilds cache
- `updateProfileInfo` - Updates profile information (name, degree, program, graduation year)

---

## Important Notes

1. **Privacy-First Design**: All visibility settings default to `false`, requiring explicit user opt-in.
2. **Protected Fields**: Critical fields like `emailVerified`, `publicProfile`, and `leetcodeProfilePublic` can only be modified by Cloud Functions.
3. **Single Source of Truth**: Render API is the source of truth for LeetCode data; Firestore is just a cache.
4. **Rate Limiting**: Email verifications (5/hour), LeetCode code generation (50/24 hours), LeetCode verification attempts (10/hour), manual data refresh (5/hour) to prevent abuse.
5. **Security**: Sensitive collections (`emailVerifications`, `mail`, `leetcodeVerifications`) are completely inaccessible to clients.
6. **Computed Aggregates**: Leaderboard stats like `solvedLast30`, `currentStreak`, `longestStreak` are computed by Cloud Functions and materialized for performance.
