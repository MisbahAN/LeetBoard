# University Email Verification with Magic Link Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement magic link email verification for university emails during onboarding, allowing users to verify their university email address by clicking a link sent to their inbox.

**Architecture:** User enters university email on onboarding step 1 → Cloud Function generates secure token and writes to `mail` collection → Firebase Trigger Email extension sends verification email → User clicks magic link (possibly on different device) → HTTP endpoint or page verifies token → Firestore listener on original page detects verification → Auto-advance to step 2.

**Tech Stack:** Firebase Authentication (v10), Firebase Firestore (v10), Firebase Cloud Functions (v2), Firebase Trigger Email Extension, React 18, TypeScript, React Router v6, Vite

**Security Model:**
- Link expiry: 15 minutes
- Rate limiting: 5 verification emails per user per hour
- Link reusability: Reusable until expiry
- Backend domain validation: Required (never trust frontend)
- Cross-device support: Full support via Firestore real-time listeners

---

## Prerequisites

**Firebase Console Setup (Manual):**

1. **Install Firebase Trigger Email Extension:**
   - Go to Firebase Console > Extensions
   - Click "Install Extension"
   - Search for "Trigger Email" (official Firebase extension)
   - Click Install and configure:
     - **SMTP Connection URI**: Use SendGrid (recommended) or other SMTP provider
       - SendGrid format: `smtps://apikey:YOUR_SENDGRID_API_KEY@smtp.sendgrid.net:465`
       - Get free SendGrid API key at https://sendgrid.com (100 emails/day free tier)
     - **Email documents collection**: `mail`
     - **Default FROM address**: `noreply@leetboard.com` (or your domain)
     - **Default FROM name**: `LeetBoard`
   - Complete installation

2. **Create Firestore indexes:**
   - Go to Firebase Console > Firestore > Indexes
   - Add composite index: `emailVerifications` collection
     - Fields: `token` (Ascending), `verified` (Ascending)
   - Add composite index: `emailVerifications` collection
     - Fields: `uid` (Ascending), `createdAt` (Descending)
   - Add single field index: `emailVerifications` collection
     - Field: `expiresAt` (Ascending)

3. **Verify environment variables in Cloud Functions:**
   - Check `firebase-functions/.env` has required Firebase config
   - No additional env vars needed for this feature

---

## Architecture Overview

### High-Level Flow

1. User enters university email (prefix + domain selection) on onboarding step 1
2. Frontend calls Cloud Function `sendUniversityEmailVerification`
3. Cloud Function validates domain, checks rate limits, generates secure token
4. Cloud Function writes to `mail` collection → Trigger Email extension sends email
5. Frontend shows "check your email" full-screen state with Firestore listener
6. User clicks magic link in email (possibly on different device/browser)
7. Link opens `/verify-email` page → checks auth → calls Cloud Function `verifyEmailToken`
8. Cloud Function verifies token, updates `users/{uid}` with verified email
9. Original onboarding page (via Firestore listener) detects `emailVerified: true` → auto-advances to step 2

### Data Model

**New Firestore Collection: `emailVerifications`**
```typescript
{
  uid: string;                // User who requested verification
  email: string;              // University email being verified (e.g., "misbahan@ualberta.ca")
  token: string;              // Secure random token (64 chars hex from crypto.randomBytes(32))
  createdAt: Timestamp;       // When verification was requested
  expiresAt: Timestamp;       // createdAt + 15 minutes
  verified: boolean;          // Has this been verified?
  verifiedAt?: Timestamp;     // When it was verified (if applicable)
}
```

**Updated `users` Collection Fields:**
```typescript
{
  // ... existing fields
  universityEmail?: string;              // Verified university email
  emailVerified: boolean;                // Is university email verified?
  emailVerificationRequestCount?: number; // Rate limiting counter (resets hourly)
  emailVerificationLastRequest?: Timestamp; // Last request timestamp

  // NEW: Profile fields (added in step 2 after email verification)
  firstName?: string;
  lastName?: string;
  fullName?: string;           // firstName + lastName concatenated
  degreeLevel?: string;        // "Bachelor's" | "Master's" | "PhD" | "Other"
  program?: string;            // e.g., "Computer Science"
  graduationYear?: number;
}
```

**Supported Universities (Hardcoded):**
```typescript
const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
  { domain: "yorku.ca", name: "York University" },
  { domain: "sfu.ca", name: "Simon Fraser University" },
  { domain: "uottawa.ca", name: "University of Ottawa" },
];
```

---

## Task 1: Update Firestore Security Rules

**Files:**
- Modify: `firebase-functions/firestore.rules`

**Step 1: Add security rules for new collections**

Update `firebase-functions/firestore.rules`:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Users collection - updated to protect emailVerified field
    match /users/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow create: if request.auth != null && request.auth.uid == userId;
      allow update: if request.auth != null && request.auth.uid == userId
        // Prevent users from manually setting emailVerified to true
        && (!request.resource.data.diff(resource.data).affectedKeys().hasAny(['emailVerified']))
        // Only Cloud Functions can set emailVerified
        || request.auth.token.admin == true;
      allow delete: if false;
    }

    // Email verifications - read/write ONLY by Cloud Functions
    match /emailVerifications/{verificationId} {
      allow read, write: if false;  // Only Cloud Functions can access
    }

    // Mail collection - write ONLY by Cloud Functions (Trigger Email extension reads)
    match /mail/{mailId} {
      allow read, write: if false;  // Only Cloud Functions and extension
    }

    // Default deny all other collections
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

**Step 2: Deploy security rules**

```bash
cd firebase-functions
firebase deploy --only firestore:rules
```

Expected: "Firestore rules deployed successfully"

**Step 3: Commit security rules**

```bash
git add firebase-functions/firestore.rules
git commit -m "feat: add security rules for email verification collections"
```

---

## Task 2: Create Cloud Function: sendUniversityEmailVerification

**Files:**
- Modify: `firebase-functions/functions/src/index.ts`

**Step 1: Add supported universities constant and types**

Add to top of `firebase-functions/functions/src/index.ts` after existing imports:

```typescript
const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
  { domain: "yorku.ca", name: "York University" },
  { domain: "sfu.ca", name: "Simon Fraser University" },
  { domain: "uottawa.ca", name: "University of Ottawa" },
];

const SUPPORTED_DOMAINS = SUPPORTED_UNIVERSITIES.map((u) => u.domain);

interface SendVerificationRequest {
  email: string;
}
```

**Step 2: Create sendUniversityEmailVerification function**

Add before the final export in `firebase-functions/functions/src/index.ts`:

```typescript
export const sendUniversityEmailVerification = onCall<SendVerificationRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const email = String(request.data?.email ?? "").trim().toLowerCase();
    if (!email) {
      throw new HttpsError("invalid-argument", "Email is required.");
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new HttpsError("invalid-argument", "Invalid email format.");
    }

    // Extract and validate domain
    const domain = email.split("@")[1];
    if (!SUPPORTED_DOMAINS.includes(domain)) {
      throw new HttpsError(
        "permission-denied",
        "Email domain is not from a supported university."
      );
    }

    // Rate limiting: Check last hour's requests
    const userDocRef = db.collection("users").doc(authUid);
    const userSnap = await userDocRef.get();
    if (!userSnap.exists) {
      throw new HttpsError("failed-precondition", "User profile not found.");
    }

    const userData = userSnap.data();
    const now = admin.firestore.Timestamp.now();
    const oneHourAgo = admin.firestore.Timestamp.fromMillis(
      now.toMillis() - 60 * 60 * 1000
    );

    // Check rate limit: 5 requests per hour
    const recentVerifications = await db
      .collection("emailVerifications")
      .where("uid", "==", authUid)
      .where("createdAt", ">", oneHourAgo)
      .get();

    if (recentVerifications.size >= 5) {
      throw new HttpsError(
        "resource-exhausted",
        "Too many verification requests. Please try again in an hour."
      );
    }

    // Generate secure token
    const crypto = await import("crypto");
    const token = crypto.randomBytes(32).toString("hex");

    // Create verification document
    const expiresAt = admin.firestore.Timestamp.fromMillis(
      now.toMillis() + 15 * 60 * 1000 // 15 minutes
    );

    const verificationDoc = {
      uid: authUid,
      email,
      token,
      createdAt: now,
      expiresAt,
      verified: false,
    };

    await db.collection("emailVerifications").add(verificationDoc);

    // Create verification link
    const verificationLink = `https://leetboard-self.vercel.app/verify-email?token=${token}&email=${encodeURIComponent(email)}`;

    // Send email via Trigger Email extension
    const mailDoc = {
      to: email,
      message: {
        subject: "Verify your university email for LeetBoard",
        html: `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #1a1a1a; color: #ffffff; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 40px auto; background: #282828; border-radius: 12px; padding: 40px; }
    .logo { text-align: center; margin-bottom: 32px; }
    .logo h1 { color: #e19119; font-size: 28px; margin: 0; }
    .content { text-align: center; }
    .content h2 { font-size: 24px; margin-bottom: 16px; }
    .content p { font-size: 16px; color: #a0a0a0; line-height: 1.6; margin-bottom: 32px; }
    .button { display: inline-block; background: #e19119; color: #1a1a1a; padding: 16px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; }
    .footer { text-align: center; margin-top: 32px; padding-top: 24px; border-top: 1px solid #424242; color: #666; font-size: 14px; }
    .expiry { color: #999; font-size: 14px; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">
      <h1>LeetBoard</h1>
    </div>
    <div class="content">
      <h2>Verify your university email</h2>
      <p>Click the button below to verify your university email address and complete your LeetBoard onboarding.</p>
      <a href="${verificationLink}" class="button">Verify Email</a>
      <p class="expiry">This link expires in 15 minutes.</p>
    </div>
    <div class="footer">
      <p>If you didn't request this email, you can safely ignore it.</p>
      <p>LeetBoard - University-only LeetCode leaderboard</p>
    </div>
  </div>
</body>
</html>
        `,
        text: `Verify your university email for LeetBoard\n\nClick this link to verify: ${verificationLink}\n\nThis link expires in 15 minutes.\n\nIf you didn't request this email, you can safely ignore it.\n\nLeetBoard - University-only LeetCode leaderboard`,
      },
    };

    await db.collection("mail").add(mailDoc);

    logger.info("Verification email sent", { uid: authUid, email });

    return {
      success: true,
      email,
      expiresIn: 15,
    };
  }
);
```

**Step 3: Test function locally (optional)**

```bash
cd firebase-functions
npm run serve
```

**Step 4: Deploy Cloud Function**

```bash
cd firebase-functions
firebase deploy --only functions:sendUniversityEmailVerification
```

Expected: Function deployed successfully

**Step 5: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add sendUniversityEmailVerification Cloud Function"
```

---

## Task 3: Create Cloud Function: verifyEmailToken

**Files:**
- Modify: `firebase-functions/functions/src/index.ts`

**Step 1: Add types**

Add to types section:

```typescript
interface VerifyTokenRequest {
  token: string;
  email: string;
}
```

**Step 2: Create verifyEmailToken function**

Add before the final export:

```typescript
export const verifyEmailToken = onCall<VerifyTokenRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const token = String(request.data?.token ?? "").trim();
    const email = String(request.data?.email ?? "").trim().toLowerCase();

    if (!token || !email) {
      throw new HttpsError("invalid-argument", "Token and email are required.");
    }

    // Find verification document by token
    const verificationQuery = await db
      .collection("emailVerifications")
      .where("token", "==", token)
      .where("email", "==", email)
      .limit(1)
      .get();

    if (verificationQuery.empty) {
      throw new HttpsError("not-found", "Invalid verification link.");
    }

    const verificationDoc = verificationQuery.docs[0];
    const verificationData = verificationDoc.data();

    // Check if already verified
    if (verificationData.verified) {
      // Check if user already has verified email
      const userDoc = await db.collection("users").doc(authUid).get();
      const userData = userDoc.data();

      if (userData?.emailVerified) {
        return {
          success: true,
          alreadyVerified: true,
          email,
        };
      }
    }

    // Check expiry
    const now = admin.firestore.Timestamp.now();
    if (verificationData.expiresAt.toMillis() < now.toMillis()) {
      throw new HttpsError("deadline-exceeded", "Verification link has expired.");
    }

    // Check UID matches
    if (verificationData.uid !== authUid) {
      throw new HttpsError(
        "permission-denied",
        "This verification link belongs to a different user."
      );
    }

    // Update verification document and user document atomically
    const batch = db.batch();

    batch.update(verificationDoc.ref, {
      verified: true,
      verifiedAt: now,
    });

    batch.update(db.collection("users").doc(authUid), {
      universityEmail: email,
      emailVerified: true,
      updatedAt: now,
    });

    await batch.commit();

    logger.info("Email verified", { uid: authUid, email });

    return {
      success: true,
      email,
    };
  }
);
```

**Step 3: Deploy Cloud Function**

```bash
cd firebase-functions
firebase deploy --only functions:verifyEmailToken
```

Expected: Function deployed successfully

**Step 4: Commit**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat: add verifyEmailToken Cloud Function"
```

---

## Task 4: Update VerifyEmailStep Component (Remove OTP, Add Magic Link)

**Files:**
- Modify: `frontend/src/components/onboarding/VerifyEmailStep.tsx`

**Step 1: Replace entire component with magic link version**

Replace `frontend/src/components/onboarding/VerifyEmailStep.tsx`:

```typescript
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Lock, Mail, Loader2, CheckCircle2, MailOpen } from "lucide-react";
import {
  isSupportedUniversityDomain,
  sanitizeEmailPrefix,
  validateEmailPrefix,
} from "./emailValidation";
import { httpsCallable } from "firebase/functions";
import { functions, db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { doc, onSnapshot } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";

const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
  { domain: "yorku.ca", name: "York University" },
  { domain: "sfu.ca", name: "Simon Fraser University" },
  { domain: "uottawa.ca", name: "University of Ottawa" },
];
const SUPPORTED_UNIVERSITY_DOMAINS = SUPPORTED_UNIVERSITIES.map((uni) => uni.domain);

type EmailState = "input" | "sending" | "waiting" | "verified";

interface VerifyEmailStepProps {
  onVerified: (email: string) => void;
}

const VerifyEmailStep = ({ onVerified }: VerifyEmailStepProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [emailState, setEmailState] = useState<EmailState>("input");
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [emailPrefix, setEmailPrefix] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string>("");

  const domainIsSupported = isSupportedUniversityDomain(
    selectedDomain,
    SUPPORTED_UNIVERSITY_DOMAINS,
  );

  const fullEmail = emailPrefix && domainIsSupported ? `${emailPrefix}@${selectedDomain}` : "";
  const canSendCode = Boolean(emailPrefix) && domainIsSupported && !emailError;

  // Firestore listener for email verification
  useEffect(() => {
    if (!user || emailState !== "waiting") return;

    const unsubscribe = onSnapshot(
      doc(db, "users", user.uid),
      (snapshot) => {
        const data = snapshot.data();
        if (data?.emailVerified === true && data?.universityEmail) {
          setEmailState("verified");
          setSentEmail(data.universityEmail);
        }
      },
      (error) => {
        console.error("Error listening to user document:", error);
      }
    );

    return () => unsubscribe();
  }, [user, emailState]);

  const handleDomainChange = (value: string) => {
    setSelectedDomain(value.toLowerCase());
    setError(null);
  };

  const handleEmailChange = (value: string) => {
    const sanitized = sanitizeEmailPrefix(value);
    setEmailPrefix(sanitized);
    setError(null);

    if (!sanitized) {
      setEmailError(null);
      return;
    }

    setEmailError(validateEmailPrefix(sanitized));
  };

  const handleSendVerificationEmail = async () => {
    const prefixValidationMessage = validateEmailPrefix(emailPrefix);
    if (prefixValidationMessage) {
      setEmailError(prefixValidationMessage);
      return;
    }

    if (!domainIsSupported) {
      setError("Please select your university");
      return;
    }

    setError(null);
    setEmailError(null);
    setEmailState("sending");

    try {
      const sendVerification = httpsCallable(functions, "sendUniversityEmailVerification");
      await sendVerification({ email: fullEmail });

      setSentEmail(fullEmail);
      setEmailState("waiting");

      toast({
        title: "Verification email sent",
        description: `Check your inbox at ${fullEmail}`,
      });
    } catch (error: any) {
      console.error("Error sending verification email:", error);

      let errorMessage = "Failed to send verification email. Please try again.";

      if (error.code === "functions/resource-exhausted") {
        errorMessage = "Too many verification requests. Please try again in an hour.";
      } else if (error.code === "functions/permission-denied") {
        errorMessage = "This email domain is not supported.";
      }

      setError(errorMessage);
      setEmailState("input");

      toast({
        variant: "destructive",
        title: "Error",
        description: errorMessage,
      });
    }
  };

  const handleResendEmail = async () => {
    await handleSendVerificationEmail();
  };

  const handleUseDifferentEmail = () => {
    setEmailState("input");
    setEmailPrefix("");
    setSelectedDomain("");
    setError(null);
    setEmailError(null);
  };

  const handleContinue = () => {
    onVerified(sentEmail);
  };

  // Verified state
  if (emailState === "verified") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-easy/20 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-easy" />
          </div>
          <h1 className="text-2xl font-bold mb-2">university email verified</h1>
        </div>

        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
              <Lock className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-muted-foreground">Verified email</p>
              <p className="font-medium truncate">{sentEmail}</p>
            </div>
          </div>
        </div>

        <p className="text-sm text-muted-foreground text-center">
          This email cannot be changed later.
        </p>

        <Button onClick={handleContinue} className="w-full" size="lg">
          Continue
        </Button>
      </div>
    );
  }

  // Waiting for verification state
  if (emailState === "waiting") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4">
            <MailOpen className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">check your email</h1>
          <p className="text-muted-foreground">
            We sent a verification link to
          </p>
          <p className="font-medium text-foreground mt-1">{sentEmail}</p>
        </div>

        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="space-y-2">
            <h3 className="font-semibold">Next steps:</h3>
            <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
              <li>Open your university email inbox</li>
              <li>Find the email from LeetBoard</li>
              <li>Click the verification link</li>
              <li>You'll be redirected back automatically</li>
            </ol>
          </div>

          <div className="pt-4 border-t border-border">
            <p className="text-sm text-muted-foreground">
              The link expires in 15 minutes.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Button
            onClick={handleResendEmail}
            variant="outline"
            className="w-full"
          >
            Resend verification email
          </Button>

          <Button
            onClick={handleUseDifferentEmail}
            variant="ghost"
            className="w-full"
          >
            Use different email
          </Button>
        </div>
      </div>
    );
  }

  // Input state
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-2">verify your university email</h1>
        <p className="text-muted-foreground">
          LeetBoard is limited to supported universities.
        </p>
        <p className="text-muted-foreground mt-1">
          Enter your university email to receive a verification link.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="university">University</Label>
          <Select value={selectedDomain} onValueChange={handleDomainChange}>
            <SelectTrigger id="university" className="bg-card">
              <SelectValue placeholder="Select your university" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border z-50">
              {SUPPORTED_UNIVERSITIES.map((uni) => (
                <SelectItem key={uni.domain} value={uni.domain}>
                  {uni.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">University email</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="email"
                type="text"
                placeholder="username"
                value={emailPrefix}
                onChange={(e) => handleEmailChange(e.target.value)}
                className="pl-10 bg-card"
                disabled={emailState === "sending"}
              />
            </div>
            <div className="flex items-center px-3 bg-card border border-border rounded-lg text-muted-foreground text-sm">
              @{selectedDomain || "..."}
            </div>
          </div>
        </div>

        {emailError && <p className="text-sm text-destructive">{emailError}</p>}

        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}

        <Button
          onClick={handleSendVerificationEmail}
          className="w-full"
          size="lg"
          disabled={emailState === "sending" || !canSendCode}
        >
          {emailState === "sending" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Sending verification email...
            </>
          ) : (
            "Send verification email"
          )}
        </Button>
      </div>
    </div>
  );
};

export default VerifyEmailStep;
```

**Step 2: Test component (manual)**

Run: `cd frontend && npm run dev`
Actions:
1. Navigate to `/onboarding`
2. Select university
3. Enter email prefix
4. Click "Send verification email"
5. Expected: Loading state → "check your email" screen

**Step 3: Commit**

```bash
git add frontend/src/components/onboarding/VerifyEmailStep.tsx
git commit -m "feat: replace OTP with magic link in VerifyEmailStep"
```

---

## Task 5: Create VerifyEmail Page

**Files:**
- Create: `frontend/src/pages/VerifyEmail.tsx`
- Modify: `frontend/src/App.tsx`

**Step 1: Create VerifyEmail page**

Create `frontend/src/pages/VerifyEmail.tsx`:

```typescript
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle, Mail } from "lucide-react";
import { signInWithGoogle } from "@/lib/auth";

type VerifyState = "checking" | "verifying" | "success" | "error" | "needsAuth";

const VerifyEmail = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const [verifyState, setVerifyState] = useState<VerifyState>("checking");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [verifiedEmail, setVerifiedEmail] = useState<string>("");

  const token = searchParams.get("token");
  const email = searchParams.get("email");

  useEffect(() => {
    if (!token || !email) {
      setVerifyState("error");
      setErrorMessage("Invalid verification link. Missing required parameters.");
      return;
    }

    if (authLoading) {
      return; // Wait for auth to load
    }

    if (!user) {
      setVerifyState("needsAuth");
      return;
    }

    // User is authenticated, proceed with verification
    handleVerification();
  }, [token, email, user, authLoading]);

  const handleVerification = async () => {
    if (!token || !email) return;

    setVerifyState("verifying");

    try {
      const verifyToken = httpsCallable(functions, "verifyEmailToken");
      const result = await verifyToken({ token, email });

      const data = result.data as { success: boolean; email: string; alreadyVerified?: boolean };

      if (data.success) {
        setVerifiedEmail(data.email);
        setVerifyState("success");

        // Redirect after 2 seconds
        setTimeout(() => {
          navigate("/onboarding", { replace: true });
        }, 2000);
      }
    } catch (error: any) {
      console.error("Verification error:", error);

      let message = "Failed to verify email. Please try again.";

      if (error.code === "functions/not-found") {
        message = "Invalid verification link.";
      } else if (error.code === "functions/deadline-exceeded") {
        message = "This verification link has expired. Please request a new one.";
      } else if (error.code === "functions/permission-denied") {
        message = "This verification link belongs to a different account.";
      }

      setErrorMessage(message);
      setVerifyState("error");
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      // After sign-in, useEffect will trigger verification
    } catch (error) {
      console.error("Sign-in error:", error);
      setErrorMessage("Failed to sign in. Please try again.");
    }
  };

  const handleRequestNewLink = () => {
    navigate("/onboarding", { replace: true });
  };

  // Needs authentication state
  if (verifyState === "needsAuth") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto">
            <Mail className="w-8 h-8 text-primary" />
          </div>

          <div>
            <h1 className="text-2xl font-bold mb-2">Sign in to verify</h1>
            <p className="text-muted-foreground">
              Please sign in with your Google account to verify your university email.
            </p>
          </div>

          <Button onClick={handleSignIn} className="w-full" size="lg">
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </Button>
        </div>
      </div>
    );
  }

  // Success state
  if (verifyState === "success") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-easy/20 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-easy" />
          </div>

          <div>
            <h1 className="text-2xl font-bold mb-2">Email verified!</h1>
            <p className="text-muted-foreground">
              Your university email <span className="font-medium text-foreground">{verifiedEmail}</span> has been verified successfully.
            </p>
          </div>

          <p className="text-sm text-muted-foreground">
            Redirecting to onboarding...
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (verifyState === "error") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mx-auto">
            <XCircle className="w-8 h-8 text-destructive" />
          </div>

          <div>
            <h1 className="text-2xl font-bold mb-2">Verification failed</h1>
            <p className="text-muted-foreground">{errorMessage}</p>
          </div>

          <Button onClick={handleRequestNewLink} className="w-full" size="lg">
            Request new verification link
          </Button>
        </div>
      </div>
    );
  }

  // Checking/Verifying state
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>

        <div>
          <h1 className="text-2xl font-bold mb-2">
            {verifyState === "checking" ? "Checking verification link..." : "Verifying your email..."}
          </h1>
          <p className="text-muted-foreground">Please wait a moment</p>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
```

**Step 2: Add route to App.tsx**

Modify `frontend/src/App.tsx` to add the new route:

```typescript
// Add import
import VerifyEmail from "./pages/VerifyEmail";

// Add route in Routes (add before the catch-all "*" route)
<Route path="/verify-email" element={<VerifyEmail />} />
```

**Step 3: Test VerifyEmail page (manual)**

Run: `cd frontend && npm run dev`
Actions:
1. Navigate to `/verify-email?token=test123&email=test@ualberta.ca`
2. Expected: Shows appropriate state based on auth and token validity

**Step 4: Commit**

```bash
git add frontend/src/pages/VerifyEmail.tsx frontend/src/App.tsx
git commit -m "feat: add VerifyEmail page for magic link handling"
```

---

## Task 6: Update ProfileInfoStep to Save Data and Mark Onboarding Complete

**Files:**
- Modify: `frontend/src/components/onboarding/ProfileInfoStep.tsx`

**Step 1: Update ProfileInfoStep to save to Firestore**

Read the current file first to see its structure, then update it to:
- Collect first name, last name, degree, program, graduation year
- Write to `users/{uid}` in Firestore
- Set `onboardingComplete: true`
- Handle errors

Expected changes:
```typescript
// Add Firebase imports
import { doc, updateDoc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

// In submit handler:
const handleSubmit = async () => {
  // Validate all fields
  // ...

  try {
    await updateDoc(doc(db, "users", user.uid), {
      firstName: formData.firstName,
      lastName: formData.lastName,
      fullName: `${formData.firstName} ${formData.lastName}`,
      degreeLevel: formData.degreeLevel,
      program: formData.program,
      graduationYear: parseInt(formData.graduationYear),
      onboardingComplete: true,
      updatedAt: Timestamp.now(),
    });

    onComplete();
  } catch (error) {
    console.error("Error saving profile:", error);
    // Show error toast
  }
};
```

**Step 2: Test profile save (manual)**

Run: `cd frontend && npm run dev`
Actions:
1. Complete email verification
2. Fill out profile form
3. Click "Continue"
4. Check Firestore: `users/{uid}` should have new fields and `onboardingComplete: true`

**Step 3: Commit**

```bash
git add frontend/src/components/onboarding/ProfileInfoStep.tsx
git commit -m "feat: save profile info and mark onboarding complete"
```

---

## Task 7: Remove OTP-Related Code

**Files:**
- Remove: `frontend/src/components/ui/input-otp.tsx` (if exists and not used elsewhere)
- Check: Any other files importing or referencing OTP

**Step 1: Search for OTP references**

```bash
cd frontend
grep -r "OTP\|otp" src/ --exclude-dir=node_modules
```

**Step 2: Remove unused OTP components**

If `input-otp.tsx` is not used anywhere else:
```bash
git rm frontend/src/components/ui/input-otp.tsx
```

**Step 3: Commit**

```bash
git commit -m "chore: remove unused OTP components"
```

---

## Task 8: Update Documentation

**Files:**
- Modify: `/Users/misbahsmac/Desktop/GitHub/LeetBoard/firestore-schema.md`

**Step 1: Add new collections and fields to schema doc**

This will be done as part of the design document creation.

---

## Task 9: End-to-End Manual Testing

**Test Case 1: New user email verification flow**

Actions:
1. Clear browser data
2. Sign in with Google (new account)
3. Redirected to `/onboarding`
4. Select university, enter email prefix
5. Click "Send verification email"
6. Expected: "Check your email" screen appears
7. Open university email inbox
8. Find verification email from LeetBoard
9. Click "Verify Email" button in email
10. Expected: Opens `/verify-email` page
11. Expected: Shows "Email verified!" → auto-redirects to `/onboarding`
12. Expected: Original onboarding tab auto-advances to step 2 (profile info)
13. Fill out profile info, click "Continue"
14. Expected: Firestore updated with `onboardingComplete: true`
15. Expected: Advance to step 3 (LeetCode linking)

**Test Case 2: Cross-device verification**

Actions:
1. Start onboarding on laptop
2. Select university, enter email
3. Click "Send verification email"
4. Open email on phone
5. Click verification link on phone
6. Sign in with Google on phone
7. Expected: Email verified on phone
8. Expected: Laptop screen auto-advances to step 2

**Test Case 3: Rate limiting**

Actions:
1. Request 5 verification emails quickly
2. Try requesting 6th email
3. Expected: Error "Too many verification requests"
4. Wait 1 hour (or manually delete rate limit docs in Firestore for testing)
5. Try again
6. Expected: Works

**Test Case 4: Expired link**

Actions:
1. Request verification email
2. Wait 16 minutes (or manually set `expiresAt` in past)
3. Click verification link
4. Expected: Error "Verification link has expired"
5. Click "Request new link"
6. Expected: Redirected to `/onboarding`

**Test Case 5: Resend email**

Actions:
1. Request verification email
2. Wait on "check your email" screen
3. Click "Resend verification email"
4. Expected: New email sent
5. Check inbox: Should have 2 emails
6. Click link in either email
7. Expected: Both links work (until one is used or they expire)

**Test Case 6: Use different email**

Actions:
1. Request verification for `test1@ualberta.ca`
2. On "check your email" screen, click "Use different email"
3. Expected: Return to email input form
4. Enter `test2@ucalgary.ca`
5. Send verification
6. Expected: Both verification links still valid

---

## Task 10: Deploy and Verify Production

**Step 1: Deploy all Cloud Functions**

```bash
cd firebase-functions
firebase deploy --only functions
```

**Step 2: Deploy Firestore rules**

```bash
firebase deploy --only firestore:rules
```

**Step 3: Push frontend changes**

```bash
git push origin misbah
```

**Step 4: Verify Vercel deployment**

Check: https://leetboard-self.vercel.app

**Step 5: Test in production**

Use a real university email address for end-to-end test.

---

## Success Criteria

- [ ] User can request university email verification from onboarding
- [ ] Verification email is sent via Trigger Email extension
- [ ] User receives email with magic link within 1 minute
- [ ] Clicking link on same device verifies email and advances onboarding
- [ ] Clicking link on different device works after sign-in
- [ ] Original onboarding page auto-advances via Firestore listener
- [ ] Rate limiting prevents more than 5 requests per hour
- [ ] Links expire after 15 minutes
- [ ] "Resend email" button works
- [ ] Profile info step saves to Firestore and sets `onboardingComplete: true`
- [ ] Security rules prevent client from manually setting `emailVerified: true`
- [ ] All OTP-related code removed
- [ ] Documentation updated

---

## Troubleshooting

**Issue: Email not received**

- Check Trigger Email extension logs in Firebase Console > Extensions
- Check `mail/{id}` document has `delivery.state: "SUCCESS"`
- Check spam folder
- Verify SMTP credentials are correct

**Issue: "Too many requests" error immediately**

- Check Firestore `emailVerifications` collection for old documents
- May need to manually delete old verification attempts for testing
- Or wait 1 hour

**Issue: Link expired immediately**

- Check server time vs. client time
- Verify `expiresAt` timestamp is correct (15 min in future)
- Check timezone handling

**Issue: Firestore listener not triggering**

- Check browser console for Firestore errors
- Verify security rules allow user to read their own document
- Check user is authenticated

**Issue: Cross-device doesn't work**

- Verify user signs in with SAME Google account on both devices
- Check UID matches in verification request
- Check Firestore listener is active

---

## Next Steps

After this implementation is complete:

1. **Issue #19:** Add university email domain string matching (already implemented in this plan)
2. **Issue #21:** Store onboarding completion state in Firestore (already implemented in this plan)
3. **Issue #20:** Implement backend LeetCode profile verification
4. **Dashboard updates:** Show empty state for users without LeetCode verification
5. **Leaderboard filtering:** Exclude users without `leetcodeVerified: true`
