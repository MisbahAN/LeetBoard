# LeetCode Profile Verification Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement backend LeetCode profile verification flow that generates unique verification codes and verifies ownership by checking the user's LeetCode "About Me" section.

**Architecture:** Cloud Functions handle the verification flow: (1) generate unique verification code and store in Firestore users doc, (2) user manually adds code to LeetCode profile, (3) verify by fetching profile from Render API and checking if code exists in "about" field, (4) trigger initial data sync on success.

**Tech Stack:** Firebase Cloud Functions v2, TypeScript, Firebase Admin SDK, Render LeetCode API

---

## Task 1: Create verification code generation function

**Files:**
- Modify: `firebase-functions/functions/src/index.ts` (add new function at end)

**Step 1: Write the failing test**

First, we'll add the function and test it manually through emulator. Create a placeholder test case in comments:

```typescript
// Test case for generateVerificationCode:
// 1. Call with authenticated user who has no leetcodeUsername
//    Expected: HttpsError "failed-precondition"
// 2. Call with authenticated user who already has leetcodeVerified=true
//    Expected: Success, return existing code
// 3. Call with valid authenticated user, new username
//    Expected: Success, generate code, store in Firestore
```

**Step 2: Implement the verification code generation function**

Add this function to `firebase-functions/functions/src/index.ts`:

```typescript
interface GenerateCodeRequest {
  leetcodeUsername?: string;
}

export const generateVerificationCode = onCall<GenerateCodeRequest>(
  {region: "us-central1", timeoutSeconds: 30},
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const payload = request.data ?? {};
    const leetcodeUsername = String(payload.leetcodeUsername ?? "").trim();

    if (!leetcodeUsername) {
      throw new HttpsError("invalid-argument", "LeetCode username is required.");
    }

    if (leetcodeUsername.length > 40) {
      throw new HttpsError("invalid-argument", "Username is too long.");
    }

    // Check if username is already taken by another user
    const existingUserQuery = await db
      .collection("users")
      .where("leetcodeUsername", "==", leetcodeUsername)
      .where("leetcodeVerified", "==", true)
      .limit(1)
      .get();

    if (!existingUserQuery.empty) {
      const existingDoc = existingUserQuery.docs[0];
      if (existingDoc.id !== authUid) {
        throw new HttpsError(
          "already-exists",
          "This LeetCode username is already verified by another user."
        );
      }
    }

    // Generate unique verification code using uid prefix
    const code = `LEETBOARD-${authUid.substring(0, 8).toUpperCase()}`;

    // Update user document
    const userDocRef = db.collection("users").doc(authUid);
    await userDocRef.set(
      {
        leetcodeUsername,
        leetcodeVerificationCode: code,
        leetcodeVerified: false,
        updatedAt: admin.firestore.Timestamp.now(),
      },
      {merge: true}
    );

    logger.info("Verification code generated", {
      uid: authUid,
      username: leetcodeUsername,
    });

    return {
      code,
      username: leetcodeUsername,
      instructions: "Add this code to your LeetCode profile's 'About Me' section.",
    };
  }
);
```

**Step 3: Build and test with emulator**

```bash
cd firebase-functions/functions
npm run build
```

Expected: Build succeeds with no errors

**Step 4: Test the function manually**

Start emulators:
```bash
cd firebase-functions
firebase emulators:start
```

From frontend or via curl, call the function with:
- Authenticated user
- Payload: `{leetcodeUsername: "testuser"}`

Expected: Returns `{code: "LEETBOARD-ABC12345", username: "testuser", ...}`

Check Firestore emulator UI to verify user doc has:
- `leetcodeUsername: "testuser"`
- `leetcodeVerificationCode: "LEETBOARD-..."`
- `leetcodeVerified: false`

**Step 5: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add generateVerificationCode Cloud Function"
```

---

## Task 2: Create LeetCode profile verification function

**Files:**
- Modify: `firebase-functions/functions/src/index.ts` (add new function after generateVerificationCode)

**Step 1: Write test plan in comments**

```typescript
// Test case for verifyLeetCodeProfile:
// 1. Call without authentication
//    Expected: HttpsError "unauthenticated"
// 2. Call with user who hasn't generated code yet
//    Expected: HttpsError "failed-precondition"
// 3. Call with valid code but code NOT in LeetCode profile
//    Expected: Success=false with error message
// 4. Call with valid code AND code in LeetCode profile
//    Expected: Success=true, leetcodeVerified set to true
```

**Step 2: Implement verification function**

Add this function to `firebase-functions/functions/src/index.ts`:

```typescript
export const verifyLeetCodeProfile = onCall(
  {region: "us-central1", timeoutSeconds: 60},
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Get user document
    const userDocRef = db.collection("users").doc(authUid);
    const userSnap = await userDocRef.get();

    if (!userSnap.exists) {
      throw new HttpsError(
        "failed-precondition",
        "User profile is missing in Firestore."
      );
    }

    const userData = userSnap.data();
    const leetcodeUsername = userData?.leetcodeUsername;
    const verificationCode = userData?.leetcodeVerificationCode;

    if (!leetcodeUsername || !verificationCode) {
      throw new HttpsError(
        "failed-precondition",
        "Generate a verification code first."
      );
    }

    // Check if already verified
    if (userData?.leetcodeVerified === true) {
      logger.info("User already verified", {uid: authUid, username: leetcodeUsername});
      return {
        success: true,
        message: "Your LeetCode profile is already verified.",
        alreadyVerified: true,
      };
    }

    assertApiConfig();

    // Fetch LeetCode profile summary to check "about" field
    logger.info("Fetching LeetCode profile for verification", {
      uid: authUid,
      username: leetcodeUsername,
    });

    let profileSummary: RenderProfileSummary;
    try {
      profileSummary = await fetchFromRender<RenderProfileSummary>(`${leetcodeUsername}`);
    } catch (error) {
      logger.error("Failed to fetch LeetCode profile", {uid: authUid, error});
      throw new HttpsError(
        "unavailable",
        "Unable to fetch your LeetCode profile. Please try again."
      );
    }

    // Check if verification code exists in "about" field
    const aboutText = profileSummary.about ?? "";
    const codeExists = aboutText.includes(verificationCode);

    if (!codeExists) {
      logger.warn("Verification code not found in profile", {
        uid: authUid,
        username: leetcodeUsername,
      });
      return {
        success: false,
        error: `Verification code not found in your LeetCode profile. Make sure "${verificationCode}" is in your About Me section.`,
      };
    }

    // Verification successful - update user document
    await userDocRef.update({
      leetcodeVerified: true,
      verifiedAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    });

    logger.info("LeetCode profile verified successfully", {
      uid: authUid,
      username: leetcodeUsername,
    });

    return {
      success: true,
      message: "Your LeetCode profile has been verified successfully!",
    };
  }
);
```

**Step 3: Build the function**

```bash
cd firebase-functions/functions
npm run build
```

Expected: Build succeeds

**Step 4: Test verification flow**

Using emulator:
1. Call `generateVerificationCode` to get a code
2. Manually add code to a test LeetCode profile's "About Me" section (use real LeetCode account for testing)
3. Call `verifyLeetCodeProfile`
4. Check Firestore to verify `leetcodeVerified` is now `true`

Alternative test without real LeetCode profile:
- Test the failure case by calling `verifyLeetCodeProfile` without adding code to profile
- Expected: Returns `{success: false, error: "Verification code not found..."}`

**Step 5: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add verifyLeetCodeProfile Cloud Function"
```

---

## Task 3: Trigger initial data sync after verification

**Files:**
- Modify: `firebase-functions/functions/src/index.ts` (update verifyLeetCodeProfile function)

**Step 1: Plan the integration**

After successful verification, we need to:
1. Call existing `ingestLeetCodeProfile` function logic
2. Populate all user data collections (userProfiles, userCalendars, userBadges, leaderboards)

**Step 2: Update verifyLeetCodeProfile to trigger sync**

Modify the success block in `verifyLeetCodeProfile` (after setting `leetcodeVerified: true`):

```typescript
    // Verification successful - update user document
    await userDocRef.update({
      leetcodeVerified: true,
      verifiedAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    });

    logger.info("LeetCode profile verified successfully", {
      uid: authUid,
      username: leetcodeUsername,
    });

    // Trigger initial data sync
    logger.info("Starting initial LeetCode data sync", {
      uid: authUid,
      username: leetcodeUsername,
    });

    try {
      const currentYear = new Date().getUTCFullYear();

      const [summary, stats, calendar, badges] = await Promise.all([
        fetchFromRender<RenderProfileSummary>(`${leetcodeUsername}`),
        fetchFromRender<RenderProfileStats>(`${leetcodeUsername}/profile`),
        fetchFromRender<RenderCalendarResponse>(
          `${leetcodeUsername}/calendar?year=${currentYear}`
        ),
        fetchFromRender<RenderBadgesResponse>(`${leetcodeUsername}/badges`),
      ]);

      const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
      const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
      const computedCurrentStreak = typeof calendar.streak === "number"
        ? calendar.streak
        : computeCurrentStreak(parsedCalendar);
      const longestStreak = computeLongestStreak(parsedCalendar);
      const now = admin.firestore.Timestamp.now();

      const leaderboardDoc = {
        uid: authUid,
        username: leetcodeUsername,
        displayName: summary.name ?? summary.username ?? leetcodeUsername,
        avatar: summary.avatar ?? null,
        totalSolved: stats.totalSolved ?? 0,
        solvedLast30,
        currentStreak: computedCurrentStreak,
        longestStreak,
        graduationYear: userData?.graduationYear ?? null,
        program: userData?.program ?? null,
        lastUpdatedAt: now,
      };

      const userProfileDoc = {
        uid: authUid,
        username: leetcodeUsername,
        name: summary.name ?? null,
        avatar: summary.avatar ?? null,
        ranking: stats.ranking ?? summary.ranking ?? null,
        reputation: stats.reputation ?? summary.reputation ?? null,
        country: summary.country ?? null,
        company: summary.company ?? null,
        school: summary.school ?? null,
        about: summary.about ?? null,
        links: {
          gitHub: summary.gitHub ?? null,
          twitter: summary.twitter ?? null,
          linkedIN: summary.linkedIN ?? null,
          website: summary.website ?? [],
        },
        totalSolved: stats.totalSolved ?? 0,
        easySolved: stats.easySolved ?? 0,
        mediumSolved: stats.mediumSolved ?? 0,
        hardSolved: stats.hardSolved ?? 0,
        totalQuestions: stats.totalQuestions ?? 0,
        submissionStats: stats.totalSubmissions ?? [],
        recentSubmissions: stats.recentSubmissions ?? [],
        lastSyncedAt: now,
        source: "render",
      };

      const userCalendarDoc = {
        uid: authUid,
        username: leetcodeUsername,
        year: currentYear,
        activeYears: calendar.activeYears ?? [],
        streak: computedCurrentStreak,
        totalActiveDays: calendar.totalActiveDays ?? 0,
        dccBadges: calendar.dccBadges ?? [],
        submissionCalendar: parsedCalendar,
        lastSyncedAt: now,
      };

      const badgesDoc = {
        uid: authUid,
        username: leetcodeUsername,
        badgesCount: badges.badgesCount ?? 0,
        badges: badges.badges ?? [],
        upcomingBadges: badges.upcomingBadges ?? [],
        activeBadge: badges.activeBadge ?? null,
        lastSyncedAt: now,
      };

      const batch = db.batch();
      batch.set(db.collection("userProfiles").doc(leetcodeUsername), userProfileDoc);
      batch.set(
        db.collection("userCalendars").doc(`${leetcodeUsername}_${currentYear}`),
        userCalendarDoc
      );
      batch.set(db.collection("userBadges").doc(leetcodeUsername), badgesDoc);
      batch.set(db.collection("leaderboards").doc(leetcodeUsername), leaderboardDoc);

      await batch.commit();

      logger.info("Initial data sync completed", {
        uid: authUid,
        username: leetcodeUsername,
      });
    } catch (syncError) {
      logger.error("Initial data sync failed", {
        uid: authUid,
        username: leetcodeUsername,
        error: syncError,
      });
      // Don't throw - verification was successful even if sync fails
      // User can manually refresh later
    }

    return {
      success: true,
      message: "Your LeetCode profile has been verified successfully!",
    };
```

**Step 3: Build the updated function**

```bash
cd firebase-functions/functions
npm run build
```

Expected: Build succeeds

**Step 4: Test complete verification flow**

Using emulator with a real LeetCode profile:
1. Call `generateVerificationCode` with username
2. Add code to LeetCode "About Me"
3. Call `verifyLeetCodeProfile`
4. Check Firestore emulator UI for:
   - `users/{uid}`: `leetcodeVerified: true`
   - `userProfiles/{username}`: populated with profile data
   - `userCalendars/{username}_{year}`: populated with calendar data
   - `userBadges/{username}`: populated with badges
   - `leaderboards/{username}`: populated with leaderboard data

Expected: All collections populated successfully

**Step 5: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: trigger initial data sync after LeetCode verification"
```

---

## Task 4: Add error handling and edge cases

**Files:**
- Modify: `firebase-functions/functions/src/index.ts`

**Step 1: Add validation for username format**

In `generateVerificationCode`, add username validation after length check:

```typescript
    // Validate username format (alphanumeric, underscore, hyphen only)
    const usernameRegex = /^[a-zA-Z0-9_-]+$/;
    if (!usernameRegex.test(leetcodeUsername)) {
      throw new HttpsError(
        "invalid-argument",
        "Username can only contain letters, numbers, underscores, and hyphens."
      );
    }
```

**Step 2: Add check for LeetCode profile existence in generateVerificationCode**

After username validation in `generateVerificationCode`, add:

```typescript
    // Verify username exists on LeetCode before generating code
    assertApiConfig();

    try {
      await fetchFromRender<RenderProfileSummary>(`${leetcodeUsername}`);
    } catch (error) {
      logger.warn("LeetCode username not found", {username: leetcodeUsername});
      throw new HttpsError(
        "not-found",
        `LeetCode username "${leetcodeUsername}" does not exist.`
      );
    }
```

**Step 3: Build and test**

```bash
cd firebase-functions/functions
npm run build
```

Test cases:
1. Call `generateVerificationCode` with invalid username format (e.g., "user@123")
   - Expected: HttpsError "invalid-argument"
2. Call `generateVerificationCode` with non-existent username
   - Expected: HttpsError "not-found"
3. Call `generateVerificationCode` with valid existing username
   - Expected: Success

**Step 4: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add validation and error handling for verification"
```

---

## Task 5: Update exports and documentation

**Files:**
- Create: `firebase-functions/functions/README.verification.md`

**Step 1: Create documentation file**

```bash
cd firebase-functions/functions
touch README.verification.md
```

**Step 2: Write documentation**

Create `firebase-functions/functions/README.verification.md`:

```markdown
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
```

**Step 3: Verify all functions are exported**

Check `firebase-functions/functions/src/index.ts` has these exports:
- `export const generateVerificationCode = onCall(...)`
- `export const verifyLeetCodeProfile = onCall(...)`
- `export const ingestLeetCodeProfile = onCall(...)` (already exists)

**Step 4: Build final version**

```bash
cd firebase-functions/functions
npm run build
```

Expected: Clean build with no errors

**Step 5: Commit documentation**

```bash
git add firebase-functions/functions/README.verification.md
git commit -m "docs: add LeetCode verification flow documentation"
```

---

## Task 6: Final testing and validation

**Files:**
- N/A (testing only)

**Step 1: Start emulators and test complete flow**

```bash
cd firebase-functions
firebase emulators:start
```

**Step 2: Execute full verification flow test**

Using a real LeetCode account or Postman to call functions:

1. **Generate Code:**
   - Call `generateVerificationCode` with valid username
   - Verify Firestore has `leetcodeVerificationCode` in users doc
   - Note the returned code

2. **Add Code to LeetCode:**
   - Go to https://leetcode.com/{username}/
   - Edit profile → Add code to "About Me"
   - Save profile

3. **Verify Profile:**
   - Call `verifyLeetCodeProfile`
   - Should return `{success: true, ...}`
   - Check Firestore for:
     - `users/{uid}.leetcodeVerified === true`
     - `userProfiles/{username}` populated
     - `userCalendars/{username}_{year}` populated
     - `userBadges/{username}` populated
     - `leaderboards/{username}` populated

4. **Test Error Cases:**
   - Call `verifyLeetCodeProfile` again → should return already verified message
   - Try generating code for username owned by other user → should fail
   - Try generating code for non-existent username → should fail

**Step 3: Check logs**

In emulator UI, check Functions logs for:
- Info logs for successful operations
- Error logs properly formatted
- No unexpected errors

**Step 4: Validate data structure**

In Firestore emulator, verify:
- All timestamps are Firestore Timestamp objects
- Numbers are numbers (not strings)
- Arrays are properly formatted
- No undefined/null fields where not expected

**Step 5: Clean up test data**

In emulator UI, delete test documents created during testing (emulator data is ephemeral anyway).

---

## Deployment Checklist

Before deploying to production:

- [ ] All functions build successfully (`npm run build`)
- [ ] Environment variables set:
  - `LEETBOARD_API_BASE_URL` (or uses default)
  - `LEETBOARD_API_KEY`
- [ ] Firestore security rules allow:
  - Users to read their own user doc
  - Users to read userProfiles, userCalendars, userBadges, leaderboards
  - Only Cloud Functions can write to all collections
- [ ] Functions tested in emulator with real LeetCode account
- [ ] Documentation complete and accurate
- [ ] All code committed to git

## Deployment Commands

```bash
# Deploy only the new verification functions
cd firebase-functions
firebase deploy --only functions:generateVerificationCode,functions:verifyLeetCodeProfile

# Or deploy all functions
firebase deploy --only functions
```

---

## Next Steps

After this implementation is complete and deployed:

1. **Frontend Integration** - Create UI components to call these functions
2. **Onboarding Flow** - Integrate verification into user onboarding
3. **Rate Limiting** - Add rate limiting to prevent abuse
4. **Email Notifications** - Send email when verification succeeds
5. **Re-verification** - Allow users to change their LeetCode username

---

## Related Issues

- #25: Ensure unique LeetCode verification codes (✓ implemented via uid-based code)
- #28: Display verification status in Firestore (✓ implemented via leetcodeVerified field)
- #29: Dashboard refresh with rate limiting (uses same data sync logic)
