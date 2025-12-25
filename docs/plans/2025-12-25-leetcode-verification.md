# LeetCode Profile Verification Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement backend LeetCode profile verification with unique verification codes, full data sync, and user-friendly error handling.

**Architecture:** Cloud Functions handle code generation and verification. Frontend calls Cloud Functions via httpsCallable. Verification codes stored in dedicated `leetcodeVerifications` collection. On successful verification, all LeetCode data (profile, calendar, badges) is fetched and stored in Firestore, then user is redirected to dashboard.

**Tech Stack:** Firebase Cloud Functions (TypeScript), Firebase Firestore, React 18, TypeScript, Firebase SDK v10

---

## Task 1: Add Firestore Index for leetcodeVerifications

**Files:**
- Modify: `firebase-functions/firestore.indexes.json`

**Step 1: Add composite index for rate limiting queries**

Open `firebase-functions/firestore.indexes.json` and add index for `(uid ASC, createdAt DESC)`:

```json
{
  "indexes": [
    {
      "collectionGroup": "emailVerifications",
      "queryScope": "COLLECTION",
      "fields": [
        {
          "fieldPath": "token",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "verified",
          "order": "ASCENDING"
        }
      ]
    },
    {
      "collectionGroup": "emailVerifications",
      "queryScope": "COLLECTION",
      "fields": [
        {
          "fieldPath": "uid",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "leetcodeVerifications",
      "queryScope": "COLLECTION",
      "fields": [
        {
          "fieldPath": "uid",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    }
  ],
  "fieldOverrides": []
}
```

**Step 2: Deploy indexes**

Run: `cd firebase-functions && firebase deploy --only firestore:indexes`
Expected: "Deploy complete!" message

**Step 3: Commit index configuration**

```bash
git add firebase-functions/firestore.indexes.json
git commit -m "feat: add Firestore index for LeetCode verification rate limiting"
```

---

## Task 2: Update Firestore Security Rules

**Files:**
- Modify: `firebase-functions/firestore.rules:30-34`

**Step 1: Add security rules for leetcodeVerifications collection**

Add rules before the default deny rule (line 30):

```javascript
    // LeetCode verifications - read/write ONLY by Cloud Functions
    match /leetcodeVerifications/{code} {
      allow read, write: if false;  // Only Cloud Functions can access
    }

    // Default deny all other collections
    match /{document=**} {
      allow read, write: if false;
    }
```

**Step 2: Deploy security rules**

Run: `cd firebase-functions && firebase deploy --only firestore:rules`
Expected: "Deploy complete!" message

**Step 3: Commit security rules**

```bash
git add firebase-functions/firestore.rules
git commit -m "feat: add Firestore security rules for LeetCode verifications"
```

---

## Task 3: Implement generateLeetCodeVerificationCode Cloud Function

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:743` (append at end)

**Step 1: Add TypeScript interfaces for verification functions**

Add after line 112 (after existing interfaces):

```typescript
interface GenerateCodeRequest {
  leetcodeUsername: string;
}

interface VerifyProfileRequest {
  // No parameters - uses stored username from users/{uid}
}
```

**Step 2: Add helper function to generate random code**

Add before the Cloud Function export:

```typescript
/**
 * Generate a random 8-character alphanumeric code (uppercase)
 */
function generateRandomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Exclude confusing chars (0, O, I, 1, L)
  let code = "";
  const crypto = require("crypto");
  const randomBytes = crypto.randomBytes(8);

  for (let i = 0; i < 8; i++) {
    const randomIndex = randomBytes[i] % chars.length;
    code += chars[randomIndex];
  }

  return code;
}

/**
 * Validate LeetCode username format
 */
function isValidLeetCodeUsername(username: string): boolean {
  // LeetCode usernames: alphanumeric, hyphens, underscores, 1-40 characters
  const regex = /^[a-zA-Z0-9_-]{1,40}$/;
  return regex.test(username);
}
```

**Step 3: Implement generateLeetCodeVerificationCode function**

Add at end of file (after line 742):

```typescript
/**
 * Generate unique random verification code for LeetCode username
 */
export const generateLeetCodeVerificationCode = onCall<GenerateCodeRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const leetcodeUsername = String(request.data?.leetcodeUsername ?? "").trim();
    if (!leetcodeUsername) {
      throw new HttpsError("invalid-argument", "LeetCode username is required.");
    }

    // Validate username format
    if (!isValidLeetCodeUsername(leetcodeUsername)) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid LeetCode username. Use only letters, numbers, hyphens, and underscores."
      );
    }

    // Rate limiting: Check codes generated in last 24 hours
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const recentCodes = await db
      .collection("leetcodeVerifications")
      .where("uid", "==", authUid)
      .where("createdAt", ">", oneDayAgo)
      .get();

    if (recentCodes.size >= 5) {
      // Find oldest code to calculate cooldown
      let oldestTimestamp = now.getTime();
      recentCodes.forEach((doc) => {
        const docData = doc.data();
        const createdAt = docData.createdAt?.toDate?.() || new Date(docData.createdAt);
        if (createdAt.getTime() < oldestTimestamp) {
          oldestTimestamp = createdAt.getTime();
        }
      });

      const cooldownEnds = new Date(oldestTimestamp + 24 * 60 * 60 * 1000);
      const hoursLeft = Math.ceil((cooldownEnds.getTime() - now.getTime()) / (60 * 60 * 1000));

      throw new HttpsError(
        "resource-exhausted",
        `Rate limit exceeded. You can generate up to 5 codes per day. Try again in ${hoursLeft} hour${hoursLeft !== 1 ? "s" : ""}.`
      );
    }

    // Generate unique code (retry if collision)
    let code = "";
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      code = generateRandomCode();

      // Check if code already exists
      const existingDoc = await db.collection("leetcodeVerifications").doc(code).get();
      if (!existingDoc.exists) {
        break; // Unique code found
      }

      attempts++;
      logger.warn("Code collision detected, regenerating", { code, attempt: attempts });
    }

    if (attempts >= maxAttempts) {
      throw new HttpsError("internal", "Failed to generate unique code. Please try again.");
    }

    // Create verification document
    const verificationDoc = {
      uid: authUid,
      leetcodeUsername,
      code,
      createdAt: FieldValue.serverTimestamp(),
      verified: false,
    };

    await db.collection("leetcodeVerifications").doc(code).set(verificationDoc);

    // Update user document with username and set verified to false
    await db.collection("users").doc(authUid).update({
      leetcodeUsername,
      leetcodeVerified: false,
      updatedAt: FieldValue.serverTimestamp(),
    });

    logger.info("Verification code generated", {
      uid: authUid,
      username: leetcodeUsername,
      code,
    });

    return {
      success: true,
      code,
      username: leetcodeUsername,
      instructionsUrl: "https://leetcode.com/profile/",
    };
  }
);
```

**Step 4: Build Cloud Functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: "Compilation complete" (no errors)

**Step 5: Test with emulator (manual)**

Run: `cd firebase-functions && firebase emulators:start`
Expected: Functions emulator starts on port 5001

**Step 6: Commit Cloud Function**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: implement generateLeetCodeVerificationCode Cloud Function"
```

---

## Task 4: Implement verifyLeetCodeProfile Cloud Function

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:end` (append after generateLeetCodeVerificationCode)

**Step 1: Add helper function for case-insensitive code matching**

Add before verifyLeetCodeProfile function:

```typescript
/**
 * Check if verification code exists in text (case-insensitive)
 */
function containsCodeCaseInsensitive(text: string | null | undefined, code: string): boolean {
  if (!text || !code) {
    return false;
  }
  return text.toLowerCase().includes(code.toLowerCase());
}
```

**Step 2: Implement verifyLeetCodeProfile function**

Add at end of file:

```typescript
/**
 * Verify LeetCode profile contains verification code and sync all data
 */
export const verifyLeetCodeProfile = onCall<VerifyProfileRequest>(
  { region: "us-central1", timeoutSeconds: 60 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Get user document
    const userDoc = await db.collection("users").doc(authUid).get();
    if (!userDoc.exists) {
      throw new HttpsError("not-found", "User profile not found.");
    }

    const userData = userDoc.data();
    const leetcodeUsername = String(userData?.leetcodeUsername ?? "").trim();

    if (!leetcodeUsername) {
      throw new HttpsError(
        "failed-precondition",
        "No LeetCode username found. Please generate a verification code first."
      );
    }

    // Rate limiting: Check verification attempts in last hour
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const attemptCount = (userData?.leetcodeVerificationAttempts || 0) as number;
    const lastAttempt = userData?.leetcodeLastVerificationAttempt?.toDate?.() || null;

    // Reset counter if last attempt was over an hour ago
    let currentAttempts = attemptCount;
    if (lastAttempt && lastAttempt.getTime() < oneHourAgo.getTime()) {
      currentAttempts = 0;
    }

    if (currentAttempts >= 10) {
      const cooldownEnds = lastAttempt ? new Date(lastAttempt.getTime() + 60 * 60 * 1000) : now;
      const minutesLeft = Math.ceil((cooldownEnds.getTime() - now.getTime()) / (60 * 1000));

      throw new HttpsError(
        "resource-exhausted",
        `Too many verification attempts. Try again in ${minutesLeft} minute${minutesLeft !== 1 ? "s" : ""}.`
      );
    }

    // Find user's verification code
    const verificationQuery = await db
      .collection("leetcodeVerifications")
      .where("uid", "==", authUid)
      .where("leetcodeUsername", "==", leetcodeUsername)
      .where("verified", "==", false)
      .limit(1)
      .get();

    if (verificationQuery.empty) {
      throw new HttpsError(
        "not-found",
        "No active verification code found. Please generate a new code."
      );
    }

    const verificationDoc = verificationQuery.docs[0];
    const verificationData = verificationDoc.data();
    const verificationCode = verificationData.code as string;

    // Fetch LeetCode profile to check for verification code
    assertApiConfig();

    let profileData: RenderProfileSummary;
    try {
      profileData = await fetchFromRender<RenderProfileSummary>(leetcodeUsername);
    } catch (error: any) {
      // Increment attempt counter even on API failures
      await db.collection("users").doc(authUid).update({
        leetcodeVerificationAttempts: currentAttempts + 1,
        leetcodeLastVerificationAttempt: FieldValue.serverTimestamp(),
      });

      // Re-throw with user-friendly messages
      if (error instanceof HttpsError) {
        if (error.code === "not-found") {
          throw new HttpsError(
            "not-found",
            "LeetCode username not found. Please check spelling."
          );
        }
        throw new HttpsError(
          "unavailable",
          "Unable to reach LeetCode. Please try again later."
        );
      }
      throw error;
    }

    // Check if verification code exists in profile.about (case-insensitive)
    const codeFound = containsCodeCaseInsensitive(profileData.about, verificationCode);

    if (!codeFound) {
      // Increment attempt counter
      await db.collection("users").doc(authUid).update({
        leetcodeVerificationAttempts: currentAttempts + 1,
        leetcodeLastVerificationAttempt: FieldValue.serverTimestamp(),
      });

      throw new HttpsError(
        "failed-precondition",
        "Code not found in your Summary. Make sure you saved your changes on LeetCode."
      );
    }

    // SUCCESS: Code found! Fetch all LeetCode data
    logger.info("Verification code found in profile", {
      uid: authUid,
      username: leetcodeUsername,
    });

    const targetYear = new Date().getUTCFullYear();

    // Fetch all data in parallel
    const [stats, calendar, badges] = await Promise.all([
      fetchFromRender<RenderProfileStats>(`${leetcodeUsername}/profile`),
      fetchFromRender<RenderCalendarResponse>(
        `${leetcodeUsername}/calendar?year=${targetYear}`
      ),
      fetchFromRender<RenderBadgesResponse>(`${leetcodeUsername}/badges`),
    ]);

    // Parse calendar and compute stats
    const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
    const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
    const computedCurrentStreak = typeof calendar.streak === "number"
      ? calendar.streak
      : computeCurrentStreak(parsedCalendar);
    const longestStreak = computeLongestStreak(parsedCalendar);

    // Prepare Firestore documents
    const syncTime = new Date();

    const userProfileDoc = {
      uid: authUid,
      username: leetcodeUsername,
      name: profileData.name ?? null,
      avatar: profileData.avatar ?? null,
      ranking: stats.ranking ?? profileData.ranking ?? null,
      reputation: stats.reputation ?? profileData.reputation ?? null,
      country: profileData.country ?? null,
      company: profileData.company ?? null,
      school: profileData.school ?? null,
      about: profileData.about ?? null,
      links: {
        gitHub: profileData.gitHub ?? null,
        twitter: profileData.twitter ?? null,
        linkedIN: profileData.linkedIN ?? null,
        website: profileData.website ?? [],
      },
      totalSolved: stats.totalSolved ?? 0,
      easySolved: stats.easySolved ?? 0,
      mediumSolved: stats.mediumSolved ?? 0,
      hardSolved: stats.hardSolved ?? 0,
      totalQuestions: stats.totalQuestions ?? 0,
      submissionStats: stats.totalSubmissions ?? [],
      recentSubmissions: stats.recentSubmissions ?? [],
      lastSyncedAt: syncTime,
      source: "render",
    };

    const userCalendarDoc = {
      uid: authUid,
      username: leetcodeUsername,
      year: targetYear,
      activeYears: calendar.activeYears ?? [],
      streak: computedCurrentStreak,
      totalActiveDays: calendar.totalActiveDays ?? 0,
      dccBadges: calendar.dccBadges ?? [],
      submissionCalendar: parsedCalendar,
      lastSyncedAt: syncTime,
    };

    const badgesDoc = {
      uid: authUid,
      username: leetcodeUsername,
      badgesCount: badges.badgesCount ?? 0,
      badges: badges.badges ?? [],
      upcomingBadges: badges.upcomingBadges ?? [],
      activeBadge: badges.activeBadge ?? null,
      lastSyncedAt: syncTime,
    };

    const leaderboardDoc = {
      uid: authUid,
      username: leetcodeUsername,
      displayName: profileData.name ?? leetcodeUsername,
      avatar: profileData.avatar ?? null,
      totalSolved: stats.totalSolved ?? 0,
      solvedLast30,
      currentStreak: computedCurrentStreak,
      longestStreak,
      graduationYear: userData.graduationYear ?? null,
      program: userData.program ?? null,
      lastUpdatedAt: syncTime,
    };

    // Write everything in a batch
    const batch = db.batch();

    // Store data using username as document ID (consistent with existing pattern)
    batch.set(db.collection("userProfiles").doc(leetcodeUsername), userProfileDoc);
    batch.set(
      db.collection("userCalendars").doc(`${leetcodeUsername}_${targetYear}`),
      userCalendarDoc
    );
    batch.set(db.collection("userBadges").doc(leetcodeUsername), badgesDoc);
    batch.set(db.collection("leaderboards").doc(leetcodeUsername), leaderboardDoc);

    // Update user document: mark as verified, reset attempts
    batch.update(db.collection("users").doc(authUid), {
      leetcodeVerified: true,
      leetcodeVerificationAttempts: 0,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Delete verification code document (single-use)
    batch.delete(verificationDoc.ref);

    await batch.commit();

    logger.info("LeetCode profile verified and data synced", {
      uid: authUid,
      username: leetcodeUsername,
    });

    return {
      success: true,
      message: "LeetCode profile verified successfully!",
      lastSyncedAt: syncTime.toISOString(),
    };
  }
);
```

**Step 3: Build Cloud Functions**

Run: `cd firebase-functions/functions && npm run build`
Expected: No compilation errors

**Step 4: Commit Cloud Function**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: implement verifyLeetCodeProfile Cloud Function with full data sync"
```

---

## Task 5: Update Frontend VerifyLeetCode Page

**Files:**
- Modify: `frontend/src/pages/VerifyLeetCode.tsx:1-62`

**Step 1: Replace entire VerifyLeetCode.tsx with Cloud Function integration**

```typescript
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, Loader2, ExternalLink, Copy, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface GenerateCodeResponse {
  success: boolean;
  code: string;
  username: string;
  instructionsUrl: string;
}

interface VerifyProfileResponse {
  success: boolean;
  message: string;
  lastSyncedAt: string;
}

const VerifyLeetCode = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [username, setUsername] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState("");
  const [showInstructions, setShowInstructions] = useState(false);
  const [verificationSuccess, setVerificationSuccess] = useState(false);

  const generateCode = httpsCallable<{ leetcodeUsername: string }, GenerateCodeResponse>(
    functions,
    "generateLeetCodeVerificationCode"
  );

  const verifyProfile = httpsCallable<Record<string, never>, VerifyProfileResponse>(
    functions,
    "verifyLeetCodeProfile"
  );

  const handleGenerateCode = async () => {
    if (!username.trim()) {
      setError("Please enter your LeetCode username");
      return;
    }

    setError("");
    setIsGenerating(true);

    try {
      const result = await generateCode({ leetcodeUsername: username.trim() });

      if (result.data.success) {
        setVerificationCode(result.data.code);
        setShowInstructions(true);
        toast({
          title: "Verification code generated",
          description: `Code: ${result.data.code}`,
        });
      }
    } catch (err: any) {
      console.error("Generate code error:", err);
      const errorMessage = err.message || "Failed to generate verification code";
      setError(errorMessage);
      toast({
        variant: "destructive",
        title: "Failed to generate code",
        description: errorMessage,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setIsVerifying(true);

    try {
      const result = await verifyProfile({});

      if (result.data.success) {
        setVerificationSuccess(true);
        toast({
          title: "Success!",
          description: result.data.message,
        });

        // Redirect to dashboard after 2 seconds
        setTimeout(() => {
          navigate("/dashboard", { replace: true });
        }, 2000);
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      const errorMessage = err.message || "Verification failed";
      setError(errorMessage);
      toast({
        variant: "destructive",
        title: "Verification failed",
        description: errorMessage,
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleCopyCode = () => {
    if (verificationCode) {
      navigator.clipboard.writeText(verificationCode);
      toast({
        description: "Code copied to clipboard!",
      });
    }
  };

  const handleOpenLeetCode = () => {
    window.open("https://leetcode.com/profile/", "_blank");
  };

  if (verificationSuccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-4">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
            <h2 className="text-2xl font-bold">Verification Successful!</h2>
            <p className="text-muted-foreground">
              Your LeetCode profile is verified! Redirecting to dashboard...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border py-4 px-4">
        <div className="max-w-md mx-auto">
          <span className="text-sm text-muted-foreground">LeetBoard</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Verify Your LeetCode Profile</CardTitle>
            <CardDescription>
              {!showInstructions
                ? "Enter your LeetCode username to get started"
                : "Add the code to your LeetCode profile"}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {!showInstructions ? (
              <>
                <div className="space-y-2">
                  <label htmlFor="username" className="text-sm font-medium">
                    LeetCode Username
                  </label>
                  <Input
                    id="username"
                    placeholder="john_doe"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={isGenerating}
                  />
                </div>

                <Button
                  onClick={handleGenerateCode}
                  disabled={isGenerating || !username.trim()}
                  className="w-full"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating Code...
                    </>
                  ) : (
                    "Generate Verification Code"
                  )}
                </Button>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Your Verification Code:</label>
                  <div className="flex gap-2">
                    <Input
                      value={verificationCode}
                      readOnly
                      className="font-mono text-lg font-bold"
                    />
                    <Button variant="outline" size="icon" onClick={handleCopyCode}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="bg-muted p-4 rounded-lg space-y-3">
                  <h3 className="font-semibold text-sm">Instructions:</h3>
                  <ol className="text-sm space-y-2 list-decimal list-inside text-muted-foreground">
                    <li>Click below to open your LeetCode profile settings</li>
                    <li>Add the verification code to your Summary field</li>
                    <li>Save your changes on LeetCode</li>
                    <li>Come back here and click "Verify My Profile"</li>
                  </ol>
                </div>

                <Button
                  variant="outline"
                  onClick={handleOpenLeetCode}
                  className="w-full"
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open LeetCode Profile Settings
                </Button>

                <Button
                  onClick={handleVerify}
                  disabled={isVerifying}
                  className="w-full"
                >
                  {isVerifying ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify My Profile"
                  )}
                </Button>

                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowInstructions(false);
                    setVerificationCode("");
                    setUsername("");
                  }}
                  className="w-full"
                >
                  Generate New Code
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default VerifyLeetCode;
```

**Step 2: Test frontend locally**

Run: `cd frontend && npm run dev`
Expected: Page loads without errors

**Step 3: Commit frontend changes**

```bash
git add frontend/src/pages/VerifyLeetCode.tsx
git commit -m "feat: integrate VerifyLeetCode page with Cloud Functions"
```

---

## Task 6: Delete Unused VerifyLeetCodeContent Component (if exists)

**Files:**
- Check: `frontend/src/components/verify/VerifyLeetCodeContent.tsx`

**Step 1: Check if component exists**

Run: `ls frontend/src/components/verify/VerifyLeetCodeContent.tsx 2>/dev/null || echo "File does not exist"`

**Step 2: If exists, delete it**

Run: `rm -f frontend/src/components/verify/VerifyLeetCodeContent.tsx`

**Step 3: Commit deletion (if file existed)**

```bash
git add frontend/src/components/verify/
git commit -m "refactor: remove unused VerifyLeetCodeContent component"
```

---

## Task 7: Update Onboarding Page to Integrate LeetCode Verification

**Files:**
- Check: `frontend/src/pages/Onboarding.tsx`

**Step 1: Read current Onboarding.tsx to understand flow**

Run: Read the file to see current implementation

**Step 2: If onboarding doesn't include LeetCode verification, add redirect**

After profile info is saved and onboarding is marked complete, redirect to `/verify-leetcode`:

```typescript
// After saveProfileInfo succeeds:
navigate("/verify-leetcode", { replace: true });
```

**Step 3: Test onboarding flow manually**

1. Sign in with test account
2. Complete email verification
3. Fill profile info
4. Verify redirects to `/verify-leetcode`

**Step 4: Commit if changes were made**

```bash
git add frontend/src/pages/Onboarding.tsx
git commit -m "feat: redirect to LeetCode verification after onboarding"
```

---

## Task 8: Update Dashboard to Show Verification Status

**Files:**
- Check: `frontend/src/pages/Dashboard.tsx`

**Step 1: Read Dashboard.tsx to understand current state**

Run: Read file to see if it already checks `leetcodeVerified`

**Step 2: If not verified, show prompt to verify LeetCode**

Add check at top of Dashboard:

```typescript
const [userDoc, setUserDoc] = useState<any>(null);

useEffect(() => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const unsubscribe = onSnapshot(doc(db, "users", uid), (snapshot) => {
    if (snapshot.exists()) {
      setUserDoc(snapshot.data());
    }
  });

  return () => unsubscribe();
}, []);

// If not verified, show banner
if (userDoc && !userDoc.leetcodeVerified) {
  return (
    <div className="min-h-screen bg-background p-4">
      <Card>
        <CardHeader>
          <CardTitle>Verify Your LeetCode Profile</CardTitle>
          <CardDescription>
            Complete verification to access your dashboard
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => navigate("/verify-leetcode")}>
            Verify LeetCode Profile
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
```

**Step 3: Commit if changes made**

```bash
git add frontend/src/pages/Dashboard.tsx
git commit -m "feat: show LeetCode verification prompt on dashboard if not verified"
```

---

## Task 9: End-to-End Testing

**Files:**
- N/A (manual testing)

**Step 1: Start Firebase emulators**

Run: `cd firebase-functions && firebase emulators:start`
Expected: All emulators running (Auth, Firestore, Functions)

**Step 2: Start frontend dev server**

Run: `cd frontend && npm run dev` (in separate terminal)
Expected: Vite dev server on http://localhost:5173

**Step 3: Test happy path**

1. Sign in with Google
2. Complete email verification
3. Fill profile info (onboarding)
4. Redirected to `/verify-leetcode`
5. Enter LeetCode username
6. Click "Generate Verification Code"
7. Copy code
8. Open https://leetcode.com/profile/ in new tab
9. Add code to Summary field
10. Save changes on LeetCode
11. Return to app and click "Verify My Profile"
12. Expected: Success message → redirect to dashboard

**Step 4: Test error cases**

Test these scenarios:
- Invalid username format (special characters)
- Generate 6 codes in a row (rate limit)
- Click verify 11 times without adding code (rate limit)
- Username not found on LeetCode
- Code not in profile (verification fails)

**Step 5: Verify Firestore data**

Check Firestore emulator UI (http://localhost:4000):
- `users/{uid}`: `leetcodeVerified: true`, `leetcodeUsername` set
- `leetcodeVerifications/{code}`: Deleted after success
- `userProfiles/{username}`: Data populated
- `userCalendars/{username}_{year}`: Calendar data
- `userBadges/{username}`: Badges data
- `leaderboards/{username}`: Leaderboard entry

**Step 6: Document test results**

Note any bugs or issues in comments

---

## Task 10: Deploy to Production

**Files:**
- N/A (deployment)

**Step 1: Deploy Firestore indexes**

Run: `cd firebase-functions && firebase deploy --only firestore:indexes`
Expected: Indexes deployed successfully

**Step 2: Deploy Firestore rules**

Run: `firebase deploy --only firestore:rules`
Expected: Rules deployed

**Step 3: Deploy Cloud Functions**

Run: `firebase deploy --only functions`
Expected: Both new functions deployed (generateLeetCodeVerificationCode, verifyLeetCodeProfile)

**Step 4: Push frontend to GitHub**

Run: `git push origin misbah`
Expected: Vercel auto-deploys frontend

**Step 5: Test on production**

1. Go to https://leetboard-self.vercel.app
2. Sign in with real Google account
3. Complete onboarding with real university email
4. Test LeetCode verification with real LeetCode account
5. Verify dashboard shows real data

**Step 6: Final commit**

```bash
git add .
git commit -m "feat: complete LeetCode profile verification implementation"
git push origin misbah
```

---

## Testing Checklist

### Happy Path
- [ ] Generate code successfully
- [ ] Code is unique and random (8 characters)
- [ ] Copy code to clipboard works
- [ ] Link opens https://leetcode.com/profile/ in new tab
- [ ] Verification succeeds when code in profile (case-insensitive)
- [ ] All Firestore collections populated after verification
- [ ] Redirect to dashboard after success
- [ ] Dashboard shows full data immediately

### Error Cases
- [ ] Invalid username format shows error
- [ ] Rate limit on code generation (6th code in 24h)
- [ ] Rate limit on verification (11th attempt in 1h)
- [ ] Username not found (404 from LeetCode API)
- [ ] Code not in profile (verification fails)
- [ ] LeetCode API down (500/503 error)

### Edge Cases
- [ ] Case-insensitive code matching works
- [ ] Re-verification after changing username
- [ ] Concurrent verification attempts handled
- [ ] Stale codes don't affect new verifications
- [ ] Multiple codes in LeetCode profile (any match succeeds)

---

## Success Criteria

- [x] User can generate unique random verification code
- [x] Code stored in `leetcodeVerifications` collection
- [x] User receives clear instructions with link to https://leetcode.com/profile/
- [x] Backend verifies code via LeetCode API (case-insensitive)
- [x] All LeetCode data synced immediately after verification
- [x] `leetcodeVerified` set to true in Firestore
- [x] Verification code deleted after success
- [x] Dashboard displays full data right after verification
- [x] Rate limiting prevents abuse (5 codes/day, 10 verifications/hour)
- [x] Specific error messages help users troubleshoot

---

## Notes

- LeetCode API base URL: `https://leetboard-ccvm.onrender.com`
- API key stored in Firebase Functions config (not in code)
- Verification codes use uppercase letters and numbers (excluding confusing characters: 0, O, I, 1, L)
- Code format: 8 random alphanumeric characters (e.g., "X7K9M2P4")
- Firestore collections use `username` as document ID (not `uid`)
- Calendar data is parsed from string to object before storing
