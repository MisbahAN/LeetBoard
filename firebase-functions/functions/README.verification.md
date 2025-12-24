# LeetCode Profile Verification

## Overview

The verification flow ensures users own their claimed LeetCode accounts by placing a unique code in their LeetCode profile's "About Me" section.

## Cloud Functions

### `generateVerificationCode`

**Purpose:** Generate a unique verification code for the user's LeetCode username.

**Authentication:** Required (Firebase Auth)

**Request:**
```json
{
  "leetcodeUsername": "string"
}
```

**Response:**
```json
{
  "code": "LEETBOARD-ABC12345",
  "username": "leetcodeuser",
  "instructions": "Add this code to your LeetCode profile's 'About Me' section."
}
```

**Errors:**
- `unauthenticated`: User not logged in
- `invalid-argument`: Missing or invalid username format
- `not-found`: LeetCode username doesn't exist
- `already-exists`: Username already verified by another user

**Firestore Updates:**
- `users/{uid}`:
  - Sets `leetcodeUsername`
  - Sets `leetcodeVerificationCode`
  - Sets `leetcodeVerified: false`
  - Updates `updatedAt`

### `verifyLeetCodeProfile`

**Purpose:** Verify ownership by checking if verification code exists in LeetCode profile.

**Authentication:** Required (Firebase Auth)

**Request:** Empty object `{}`

**Response (Success):**
```json
{
  "success": true,
  "message": "Your LeetCode profile has been verified successfully!"
}
```

**Response (Failure):**
```json
{
  "success": false,
  "error": "Verification code not found in your LeetCode profile..."
}
```

**Errors:**
- `unauthenticated`: User not logged in
- `failed-precondition`: No verification code generated yet
- `unavailable`: Unable to reach LeetCode API

**Firestore Updates (on success):**
- `users/{uid}`:
  - Sets `leetcodeVerified: true`
  - Sets `verifiedAt`
  - Updates `updatedAt`
- `userProfiles/{username}`: Full profile data
- `userCalendars/{username}_{year}`: Calendar and streak data
- `userBadges/{username}`: Badges data
- `leaderboards/{username}`: Leaderboard entry

## Usage Flow

1. User calls `generateVerificationCode({leetcodeUsername: "myusername"})`
2. Function returns unique code (e.g., "LEETBOARD-ABC12345")
3. User manually adds code to their LeetCode profile's "About Me" section at https://leetcode.com/profile/
4. User calls `verifyLeetCodeProfile({})`
5. Function fetches profile from Render API, checks if code exists in "about" field
6. If found, sets `leetcodeVerified: true` and syncs all LeetCode data
7. User can now access dashboard and appears on leaderboards

## Testing

### Local (Emulator)

```bash
cd firebase-functions
firebase emulators:start
```

Use Firestore Emulator UI at http://localhost:4000 to inspect data.

### Production

Deploy functions:
```bash
firebase deploy --only functions:generateVerificationCode,functions:verifyLeetCodeProfile
```

## Security

- Verification codes are unique per user (based on uid)
- Cannot verify username already claimed by another user
- Frontend cannot write to Firestore (read-only)
- API key for Render API never exposed to frontend
