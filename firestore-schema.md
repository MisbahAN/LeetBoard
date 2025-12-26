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
- onboarding flow (email verification, profile info collection)
- access control
- room membership
- leaderboard identity display

### Derived from

- Firebase Auth (Google OAuth)
- user-provided onboarding data (university email, profile info)
- LeetCode verification step (temporary code placed in profile)

### Stored data (conceptual)

**Authentication & Identity:**
- `uid` - Firebase Auth user ID
- `email` - Google account email (from OAuth)
- `displayName` - Google display name
- `photoURL` - Google profile photo URL
- `createdAt` - Account creation timestamp
- `updatedAt` - Last update timestamp

**University Email Verification:**
- `universityEmail` - Verified university email (e.g., "misbahan@ualberta.ca")
- `emailVerified` - Boolean, is university email verified?
- `emailVerificationRequestCount` - Rate limiting counter (resets hourly)
- `emailVerificationLastRequest` - Timestamp of last verification request

**Onboarding Profile Data:**
- `firstName` - User's first name
- `lastName` - User's last name
- `fullName` - Concatenated first + last name
- `degreeLevel` - "Bachelor's" | "Master's" | "PhD" | "Other"
- `program` - e.g., "Computer Science"
- `graduationYear` - Number (e.g., 2026)
- `onboardingComplete` - Boolean, set to true after step 2 completion

**LeetCode Verification:**
- `leetcodeUsername` - Linked LeetCode username
- `leetcodeVerified` - Boolean, is LeetCode verified?

**Settings:**
- `publicProfile` - Boolean, show on public leaderboard? (default: false)
- `leetcodeProfilePublic` - Boolean, show LeetCode data publicly? (default: false)

**No LeetCode stats live in this collection.**

**Security notes for visibility fields:**
- `publicProfile` and `leetcodeProfilePublic` are protected fields
- Only Cloud Functions can write these during onboarding and settings updates
- Frontend cannot bypass these via direct Firestore writes
- Defaults to false (privacy-first) - users must explicitly opt-in
- Controls access to leaderboard display and public LeetCode data sharing

---

## 2. `userProfiles` collection

### Purpose

Cached snapshot of `/:username` and `/:username/profile`.

This is the **primary dashboard cache**.

### Used by

- dashboard header
- avatar display
- solved counts
- difficulty breakdown
- recent submissions
- profile preview in leaderboards and rooms

### Derived from

- `/:username`
- `/:username/profile`

### Stored data (conceptual)

- `username`
- `name`
- `avatar`
- `ranking`
- `reputation`
- `country`
- `school`
- `company`
- `about`
- `totalSolved`
- `easySolved`
- `mediumSolved`
- `hardSolved`
- `totalQuestions`
- `submissionStats` (arrays)
- `recentSubmissions` (array)
- `lastSyncedAt`

This document is **fully overwritten on refresh**.

---

## 3. `userCalendars` collection

### Purpose

Heatmap, streaks, and activity visualization.

Separated intentionally to avoid bloating profile reads.

### Used by

- GitHub-style submission heatmap
- streak display
- longest streak calculations
- room comparisons

### Derived from

- `/:username/calendar?year=YYYY`

### Stored data (conceptual)

- `username`
- `year`
- `activeYears`
- `streak`
- `totalActiveDays`
- `dccBadges`
- `submissionCalendar` (stored as a parsed map, not a JSON string)
- `lastSyncedAt`

One document **per user per year**.

---

## 4. `userBadges` collection

### Purpose

Badge display and streak milestone tracking.

### Used by

- dashboard badge section
- profile cards
- future achievements UI

### Derived from

- `/:username/badges`

### Stored data (conceptual)

- `username`
- `badges` (array)
- `upcomingBadges` (array)
- `activeBadge`
- `badgesCount`
- `lastSyncedAt`

---

## 5. `leaderboards` collection

### Purpose

Fast, sortable reads without recomputation.

Firestore cannot efficiently compute aggregates; leaderboard values must be materialized.

### Used by

- global leaderboard
- private room leaderboards
- sorting and filtering

### Derived from

- `/:username/profile`
- `/:username/calendar`

### Stored data (conceptual)

- `username`
- `displayName`
- `avatar`
- `totalSolved`
- `solvedLast30`
- `currentStreak`
- `longestStreak`
- `graduationYear`
- `program`
- `lastUpdatedAt`

Updated by Cloud Functions on a schedule.

---

## 6. `rooms` collection

### Purpose

Private competition spaces.

### Used by

- invite links
- member management
- scoped leaderboards

### Stored data (conceptual)

- `roomId`
- `name`
- `description`
- `ownerUid`
- `inviteCode`
- `createdAt`
- `updatedAt`

---

## 7. `roomMembers` subcollection

### Purpose

Membership tracking and per-room stat isolation.

### Used by

- room leaderboards
- permission checks
- member removal

### Stored data (conceptual)

- `uid`
- `username`
- `joinedAt`
- `cachedStats` (optional in MVP)

---

## 8. `refreshMeta` collection

### Purpose

Protect the Render API and prevent abuse.

### Used by

- manual refresh cooldown enforcement
- UI sync status display
- rate limiting logic

### Derived from

- refresh actions (manual or scheduled)

### Stored data (conceptual)

- `username`
- `lastAutoRefreshAt`
- `lastManualRefreshAt`
- `manualCooldownUntil`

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

### Stored data (conceptual)

- `uid` - Firebase Auth user ID who requested verification
- `email` - University email being verified (full address, e.g., "misbahan@ualberta.ca")
- `token` - Secure random token (64 character hex string from crypto.randomBytes(32))
- `createdAt` - Timestamp when verification was requested
- `expiresAt` - Timestamp when token expires (createdAt + 15 minutes)
- `verified` - Boolean, has this verification been completed?
- `verifiedAt` - Timestamp when verification was completed (optional, only if verified)

**Security notes:**
- Tokens are one-way random (not reversible to email or uid)
- Tokens expire after 15 minutes
- Tokens are reusable until expiry (not invalidated after first use)
- Client cannot read or write this collection (Firestore rules deny all client access)
- Used for rate limiting: max 5 verification requests per user per hour

**Indexes required:**
- Composite: `(token ASC, verified ASC)` - for token lookup during verification
- Composite: `(uid ASC, createdAt DESC)` - for rate limiting queries
- Single: `expiresAt ASC` - for cleanup of expired tokens

---

## 10. `mail` collection

### Purpose

Trigger the Firebase Trigger Email extension to send transactional emails.

This collection is **written by Cloud Functions** and **read by the Trigger Email extension**.

### Used by

- Firebase Trigger Email extension (official)
- `sendUniversityEmailVerification` Cloud Function

### Derived from

- Email sending requests from Cloud Functions

### Stored data (conceptual)

**Document structure written by Cloud Functions:**
- `to` - Recipient email address (e.g., "misbahan@ualberta.ca")
- `message.subject` - Email subject line
- `message.html` - HTML email body
- `message.text` - Plain text email body (fallback)

**Fields added by Trigger Email extension:**
- `delivery.state` - "PENDING" | "PROCESSING" | "SUCCESS" | "ERROR"
- `delivery.attempts` - Number of send attempts
- `delivery.startTime` - When sending started
- `delivery.endTime` - When sending completed
- `delivery.error` - Error message if delivery failed
- `delivery.info` - Additional delivery information

**Security notes:**
- Client cannot read or write this collection (Firestore rules deny all client access)
- Only Cloud Functions write new documents
- Extension processes and updates documents with delivery status
- Documents can be automatically deleted after successful delivery (extension config)
