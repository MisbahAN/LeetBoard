# Firestore Schema Design — Purpose First, No Guessing

This document defines **exactly what Firestore is used for in LeetBoard**, mapped one-to-one to the **real deployed API payloads**.  
It is intentionally descriptive, not prescriptive; no schema exists without a clear product purpose.

**Important principle**

Firestore is **not** the source of truth for LeetCode data.  
Your Render-hosted LeetCode API is the source of truth.  
Firestore exists solely to **cache, aggregate, rank, and secure access** to that data.

---

## 1. `users` collection

### Purpose

Authentication, onboarding, identity, and LeetCode ownership verification.

This collection exists independently of LeetCode data.

### Used by

- Firebase Authentication
- onboarding flow
- access control
- room membership
- leaderboard identity display

### Derived from

- Firebase Auth
- user-provided onboarding data
- LeetCode verification step (temporary code placed in profile)

### Stored data (conceptual)

- `uid`
- `email`
- `fullName`
- `program`
- `graduationYear`
- `leetcodeUsername`
- `leetcodeVerified`
- `createdAt`
- `updatedAt`

**No LeetCode stats live in this collection.**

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
