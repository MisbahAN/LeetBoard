# LeetCode Profile Verification - Design Document

**Date:** December 25, 2025
**Status:** Approved
**Author:** Claude (with Misbah)

---

## Overview

This document defines the complete design for LeetCode profile verification in LeetBoard. Users will verify ownership of their LeetCode account by placing a unique verification code in their LeetCode profile Summary field, which the backend validates via the LeetCode API.

---

## Goals

1. Verify user ownership of LeetCode account before syncing data
2. Generate unique, random verification codes (not predictable)
3. Provide clear UX with helpful error messages
4. Sync all LeetCode data immediately after successful verification
5. Maintain clean Firestore schema with dedicated verification collection
6. Implement rate limiting to prevent abuse
7. Keep LeetCode API independent (minimal/no changes)

---

## Architecture & Data Flow

### High-Level Flow

```
1. User completes email verification in onboarding
2. User enters LeetCode username
3. System generates unique random 8-character code
4. User clicks link to https://leetcode.com/profile/
5. User adds code to Summary field and saves
6. User returns and clicks "Verify"
7. Backend fetches LeetCode profile via API
8. Backend checks if code exists in profile.about (case-insensitive)
9. If found: Fetch all data (profile + calendar + badges)
10. Store in Firestore collections
11. Mark user as verified
12. Delete verification code from Firestore
13. Redirect user to fully populated dashboard
```

### Key Architectural Decisions

- **Dedicated collection:** `leetcodeVerifications` for clean schema separation
- **Single-use codes:** Deleted immediately after successful verification
- **Full data sync:** All LeetCode data fetched during verification (not lazy loaded)
- **Case-insensitive matching:** Better UX, user doesn't need exact capitalization
- **Rate limiting:** 5 code generations/day, 10 verification attempts/hour
- **Specific errors:** Help users troubleshoot (username not found, code not in profile, etc.)

---

## Firestore Schema

### New Collection: `leetcodeVerifications`

**Purpose:** Store verification codes and track verification state

```typescript
leetcodeVerifications/{verificationCode}
  - uid: string                    // Firebase Auth user ID
  - leetcodeUsername: string       // Username being verified
  - code: string                   // Same as document ID (convenience)
  - createdAt: Timestamp           // When code was generated
  - verified: boolean              // Always false (deleted after success)
```

**Indexes:**
- Composite: `(uid ASC, createdAt DESC)` for rate limiting queries
- Single: `code` (auto-created as document ID)

**Lifecycle:**
- Created when user clicks "Generate Code"
- Deleted immediately after successful verification
- Stale codes (abandoned verification) remain but don't affect system

### Updates to `users` Collection

```typescript
users/{uid}
  // Existing fields...
  - leetcodeUsername: string                    // LeetCode username
  - leetcodeVerified: boolean                   // Verification status
  - leetcodeVerificationAttempts: number        // Rate limiting counter
  - leetcodeLastVerificationAttempt: Timestamp  // For hourly rate limit
```

### Data Written After Verification

After successful verification, the following collections are populated:

1. **`userProfiles/{uid}`** - Profile data from `/:username/profile`
2. **`userCalendars/{uid}_{year}`** - Calendar/streak data from `/:username/calendar?year=YYYY`
3. **`userBadges/{uid}`** - Badge data from `/:username/badges`
4. **`leaderboards/{uid}`** - Aggregated data for leaderboard queries

---

## Cloud Functions

### Function 1: `generateLeetCodeVerificationCode`

**Trigger:** `https.onCall` (authenticated)

**Purpose:** Generate unique random verification code for LeetCode username

**Input:**
```typescript
{
  leetcodeUsername: string  // LeetCode username to verify
}
```

**Logic:**
1. Check authentication (reject if not logged in)
2. Validate username format (alphanumeric, hyphens, underscores only)
3. Rate limit check: Query `leetcodeVerifications` for user's codes in last 24h
4. If >= 5 codes today, throw error with cooldown time
5. Generate random 8-character alphanumeric code (uppercase)
6. Check uniqueness in `leetcodeVerifications` collection
7. If collision (rare), regenerate until unique
8. Create document: `leetcodeVerifications/{code}`
9. Update `users/{uid}`: Set `leetcodeUsername`, `leetcodeVerified: false`
10. Return code and instructions URL

**Response:**
```typescript
{
  success: true,
  code: "X7K9M2P4",
  username: "john_doe",
  instructionsUrl: "https://leetcode.com/profile/"
}
```

**Errors:**
- `unauthenticated`: Must be logged in
- `invalid-argument`: Invalid username format
- `resource-exhausted`: Rate limit exceeded (5 codes per day)

---

### Function 2: `verifyLeetCodeProfile`

**Trigger:** `https.onCall` (authenticated)

**Purpose:** Verify code in LeetCode profile and sync all data

**Input:**
```typescript
{
  // No parameters - uses stored username from users/{uid}
}
```

**Logic:**
1. Check authentication
2. Get user document: `users/{uid}`
3. Rate limit check: Max 10 attempts per hour
4. If rate limited, throw error with minutes remaining
5. Fetch stored `leetcodeUsername` and verification code
6. Call LeetCode API: `GET /{username}/profile` (with x-api-key header)
7. **If API fails:** Throw specific error based on status
   - 404: "LeetCode username not found. Please check spelling."
   - 500: "Unable to reach LeetCode. Please try again later."
8. Extract `profile.about` field
9. Check if verification code exists in `about` (case-insensitive)
10. **If NOT found:**
    - Increment `leetcodeVerificationAttempts`
    - Update `leetcodeLastVerificationAttempt`
    - Throw: "Code not found in your Summary. Make sure you saved your changes."
11. **If found (SUCCESS):**
    - Fetch in parallel: `/{username}/profile`, `/{username}/calendar?year={current}`, `/{username}/badges`
    - Write to Firestore:
      - `userProfiles/{uid}`
      - `userCalendars/{uid}_{year}`
      - `userBadges/{uid}`
      - `leaderboards/{uid}` (aggregated data)
    - Update `users/{uid}`: Set `leetcodeVerified: true`
    - Delete `leetcodeVerifications/{code}` document
    - Return success with sync timestamp

**Response on Success:**
```typescript
{
  success: true,
  message: "LeetCode profile verified successfully!",
  lastSyncedAt: Timestamp
}
```

**Errors:**
```typescript
// Username not found
{ success: false, error: "LeetCode username not found. Please check spelling." }

// Code not in profile
{ success: false, error: "Code not found in your Summary. Make sure you saved your changes on LeetCode." }

// Rate limit
{ success: false, error: "Too many verification attempts. Try again in 45 minutes." }

// API error
{ success: false, error: "Unable to reach LeetCode. Please try again later." }
```

---

## Frontend UX

### Page: `/verify-leetcode`

Can be standalone page or integrated as onboarding step 3.

### Flow States

**State 1: Enter Username**
```
┌───────────────────────────────────────┐
│ Verify Your LeetCode Profile         │
├───────────────────────────────────────┤
│                                       │
│ LeetCode Username                     │
│ ┌───────────────────────────────────┐ │
│ │ john_doe                          │ │
│ └───────────────────────────────────┘ │
│                                       │
│ [Generate Verification Code]          │
│                                       │
└───────────────────────────────────────┘
```

**State 2: Display Code & Instructions**
```
┌───────────────────────────────────────┐
│ Add This Code to Your LeetCode        │
├───────────────────────────────────────┤
│                                       │
│ Your Verification Code:               │
│ ┌───────────────────────────────────┐ │
│ │  LEETBOARD-X7K9M2P4    [Copy]    │ │
│ └───────────────────────────────────┘ │
│                                       │
│ Instructions:                         │
│ 1. Click below to open settings       │
│ 2. Add the code to your Summary       │
│ 3. Save changes                       │
│ 4. Come back and click Verify         │
│                                       │
│ [Open LeetCode Profile Settings →]    │
│    (https://leetcode.com/profile/)    │
│                                       │
│ [Verify My Profile]                   │
│                                       │
└───────────────────────────────────────┘
```

**State 3: Verification in Progress**
```
┌───────────────────────────────────────┐
│ Verifying...                          │
├───────────────────────────────────────┤
│                                       │
│        ⟳  Loading spinner             │
│                                       │
│ Checking your LeetCode profile...     │
│                                       │
└───────────────────────────────────────┘
```

**State 4: Success (then auto-redirect)**
```
┌───────────────────────────────────────┐
│ ✓ Verification Successful!            │
├───────────────────────────────────────┤
│                                       │
│ Your LeetCode profile is verified!    │
│ Redirecting to dashboard...           │
│                                       │
└───────────────────────────────────────┘
```

**State 5: Error (Example)**
```
┌───────────────────────────────────────┐
│ ⚠ Verification Failed                 │
├───────────────────────────────────────┤
│                                       │
│ Code not found in your Summary.       │
│ Make sure you saved your changes      │
│ on LeetCode.                          │
│                                       │
│ [Try Again]  [Generate New Code]      │
│                                       │
└───────────────────────────────────────┘
```

### Frontend Implementation Notes

- Use `httpsCallable(functions, 'generateLeetCodeVerificationCode')`
- Use `httpsCallable(functions, 'verifyLeetCodeProfile')`
- Display loading states during API calls
- Show copy button for verification code
- Open LeetCode settings in new tab (`target="_blank"`)
- On success, redirect to `/dashboard`
- Handle all error codes with specific UI messages

---

## Security

### Firestore Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Deny all client access to verification codes
    match /leetcodeVerifications/{code} {
      allow read, write: if false;
    }

    // Users can read their own verification status
    match /users/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if false; // Only Cloud Functions can write
    }
  }
}
```

### API Key Protection

- LeetCode API key stored in Firebase Functions config
- Never exposed to frontend
- All LeetCode API calls proxied through Cloud Functions

### Rate Limiting

**Code Generation:**
- Max 5 codes per 24 hours per user
- Tracked via `leetcodeVerifications` collection query
- Error shows time until next allowed generation

**Verification Attempts:**
- Max 10 attempts per hour per user
- Tracked in `users/{uid}.leetcodeVerificationAttempts`
- Counter resets after 1 hour
- Error shows minutes remaining until cooldown ends

---

## Edge Cases

### 1. User Abandons Verification
**Scenario:** User generates code but never completes verification

**Handling:** Stale code remains in `leetcodeVerifications` collection. No cleanup needed unless storage becomes issue (can add TTL later if needed).

### 2. User Wants to Change Username After Verification
**Scenario:** User already verified but wants to link different LeetCode account

**Handling:**
- Allow re-verification (subject to rate limits)
- Generate new code, set `leetcodeVerified: false`
- User must verify new username
- Old data is overwritten after successful verification

### 3. LeetCode API is Down
**Scenario:** External API returns 500/503

**Handling:** Return specific error: "Unable to reach LeetCode. Please try again later."

### 4. Username Has Special Characters
**Scenario:** User enters invalid username format

**Handling:** Validate before API call (alphanumeric, hyphens, underscores only). Return error if invalid.

### 5. Multiple Codes in LeetCode Profile
**Scenario:** User has multiple verification codes in Summary

**Handling:** As long as one matches (case-insensitive), verification succeeds.

### 6. User Deletes Code After Verification
**Scenario:** User removes code from LeetCode after successful verification

**Handling:** Doesn't matter - code already deleted from Firestore, user stays verified.

### 7. Concurrent Verification Attempts
**Scenario:** User clicks "Verify" multiple times rapidly

**Handling:** Rate limiting prevents spam. Only one can succeed (first to complete wins).

---

## Testing Checklist

### Happy Path
- [ ] Generate code successfully
- [ ] Code is unique and random
- [ ] Copy code to clipboard works
- [ ] Link opens https://leetcode.com/profile/ in new tab
- [ ] Verification succeeds when code in profile
- [ ] All Firestore collections populated after verification
- [ ] Redirect to dashboard after success
- [ ] Dashboard shows full data immediately

### Error Cases
- [ ] Rate limit on code generation (6th code in 24h)
- [ ] Rate limit on verification (11th attempt in 1h)
- [ ] Username not found (404 from LeetCode API)
- [ ] Code not in profile (verification fails)
- [ ] LeetCode API down (500/503 error)
- [ ] Invalid username format

### Edge Cases
- [ ] Case-insensitive code matching works
- [ ] Re-verification after changing username
- [ ] Concurrent verification attempts handled
- [ ] Stale codes don't affect new verifications

---

## Success Criteria

- [x] User can generate unique random verification code
- [x] Code is stored in dedicated `leetcodeVerifications` collection
- [x] User receives clear instructions with link to https://leetcode.com/profile/
- [x] Backend verifies code via LeetCode API (case-insensitive)
- [x] All LeetCode data synced immediately after verification
- [x] `leetcodeVerified` set to true in Firestore
- [x] Verification code deleted after success
- [x] Dashboard displays full data right after verification
- [x] Rate limiting prevents abuse
- [x] Specific error messages help users troubleshoot

---

## Next Steps

After design approval:
1. Write detailed implementation plan following superpowers:writing-plans
2. Execute plan using superpowers:executing-plans
3. Test with Firebase emulators
4. Deploy Cloud Functions
5. Test on production with real LeetCode account
