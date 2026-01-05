# Merge Zain UI Changes with Working LeetCode Verification Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Merge all UI improvements and additions from `zain` branch into `misbah` branch while preserving the working LeetCode verification logic, integrate verification directly into onboarding flow, remove the separate verify-leetcode page, and fix the onboarding container width issue on laptop screens.

**Architecture:** Pull latest from `origin/zain` and merge into `misbah`, then replace the broken LinkLeetCodeStep component with an integrated version that embeds the complete 3-step verification flow from VerifyLeetCode.tsx directly in the onboarding process. Update the Onboarding.tsx parent component to handle step 3 internally instead of navigating away. Fix responsive width constraints to use `max-w-2xl` instead of mobile-focused `max-w-md`. Remove the `/verify-leetcode` route entirely.

**Tech Stack:** React 18, TypeScript, Firebase Functions (httpsCallable), React Router v6, Tailwind CSS, shadcn/ui components

---

## Task 1: Sync and Merge Zain Branch

**Files:**
- Modify: Current working branch `misbah`

**Step 1: Pull latest changes from origin/zain**

Run:
```bash
git fetch origin
git checkout zain
git pull origin zain
```

Expected: Successfully pulled 101 commits from remote zain branch

**Step 2: Switch to misbah and merge zain**

Run:
```bash
git checkout misbah
git merge zain
```

Expected: Merge completes. May have conflicts in:
- `frontend/src/components/onboarding/LinkLeetCodeStep.tsx` (expected - we'll resolve this)
- `frontend/src/pages/Onboarding.tsx` (possible)
- Any other files modified in both branches

**Step 3: Resolve merge conflicts (if any)**

For each conflict file, manually review and choose the appropriate version:
- For non-verification logic files: Accept zain's version (his UI improvements)
- For `LinkLeetCodeStep.tsx`: Accept zain's version temporarily (we'll replace it in next task)
- For Firebase functions: Keep misbah's version (working logic)

Run after resolving:
```bash
git add .
git merge --continue
```

Expected: Merge completed successfully, both branches' changes integrated

**Step 4: Verify merge and check for build errors**

Run:
```bash
cd frontend
npm install
npm run build
```

Expected: Build completes successfully (may have some warnings, but no errors)

**Step 5: Commit the merge**

If merge created a merge commit, verify it:
```bash
git log --oneline -1
```

Expected: Shows merge commit like "Merge branch 'zain' into misbah"

---

## Task 2: Integrate LeetCode Verification into Onboarding Flow

**Files:**
- Modify: `frontend/src/components/onboarding/LinkLeetCodeStep.tsx:1-127`
- Read: `frontend/src/pages/VerifyLeetCode.tsx:1-349` (for reference)

**Step 1: Read the working VerifyLeetCode page for reference**

Read the complete verification logic from:
`frontend/src/pages/VerifyLeetCode.tsx`

Take note of:
- State management (lines 34-39)
- Firebase functions calls (lines 68-104, 106-171)
- Error handling patterns (lines 90-103, 138-167)
- The 3-step UI structure (lines 221-332)

**Step 2: Replace LinkLeetCodeStep with integrated verification**

Replace entire file `frontend/src/components/onboarding/LinkLeetCodeStep.tsx`:

```typescript
import { useState } from "react";
import { auth, functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Copy, ExternalLink, AlertCircle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface GenerateCodeResponse {
  verificationCode: string;
}

interface VerifyProfileResponse {
  verified: boolean;
  message?: string;
}

type CallableError = {
  code?: string;
  message?: string;
};

const isCallableError = (error: unknown): error is CallableError => {
  return typeof error === "object" && error !== null && ("code" in error || "message" in error);
};

interface LinkLeetCodeStepProps {
  onComplete: () => void;
}

const LinkLeetCodeStep = ({ onComplete }: LinkLeetCodeStepProps) => {
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [verificationCode, setVerificationCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  const handleGenerateCode = async () => {
    if (!username.trim()) {
      setError("Please enter your LeetCode username");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const generateCode = httpsCallable<{ leetcodeUsername: string }, GenerateCodeResponse>(
        functions,
        "generateLeetCodeVerificationCode"
      );

      const result = await generateCode({ leetcodeUsername: username.trim() });
      setVerificationCode(result.data.verificationCode);

      toast({
        title: "Verification code generated",
        description: "Add this code to your LeetCode profile summary",
      });
    } catch (err: unknown) {
      console.error("Error generating code:", err);

      if (isCallableError(err) && err.code === "functions/resource-exhausted") {
        setError("Too many code generation requests. Please try again in 24 hours.");
      } else if (isCallableError(err) && err.code === "functions/invalid-argument") {
        setError(err.message || "Invalid LeetCode username format.");
      } else {
        setError((err instanceof Error && err.message) || "Failed to generate verification code");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!username.trim() || !verificationCode) {
      setError("Missing username or verification code");
      return;
    }

    setVerifying(true);
    setError(null);

    try {
      const verifyProfile = httpsCallable<Record<string, never>, VerifyProfileResponse>(
        functions,
        "verifyLeetCodeProfile"
      );

      const result = await verifyProfile({});

      if (result.data.verified) {
        setVerified(true);
        toast({
          title: "LeetCode profile verified!",
          description: "Welcome to LeetBoard!",
        });

        // Call onComplete after short delay
        setTimeout(() => {
          onComplete();
        }, 1500);
      } else {
        setError(result.data.message || "Verification failed. Please ensure the code is in your profile summary.");
      }
    } catch (err: unknown) {
      console.error("Error verifying profile:", err);

      if (isCallableError(err) && err.code === "functions/already-exists") {
        setVerified(true);
        toast({
          title: "Already verified!",
          description: "Your LeetCode profile is already linked.",
        });
        setTimeout(() => {
          onComplete();
        }, 1500);
      } else if (
        isCallableError(err) &&
        err.code === "functions/not-found" &&
        err.message?.includes("verification code found")
      ) {
        setError("No pending verification code found. Please generate a new code.");
      } else if (
        isCallableError(err) &&
        err.code === "functions/not-found" &&
        err.message?.includes("not found in your LeetCode profile")
      ) {
        setError("Verification code not found in your LeetCode profile. Please add the code to your Summary/About section and try again.");
      } else if (isCallableError(err) && err.code === "functions/resource-exhausted") {
        setError("Too many verification attempts. Please try again later.");
      } else {
        setError((err instanceof Error && err.message) || "Failed to verify profile");
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyCode = () => {
    if (verificationCode) {
      navigator.clipboard.writeText(verificationCode);
      toast({
        title: "Copied!",
        description: "Verification code copied to clipboard",
      });
    }
  };

  const handleOpenLeetCode = () => {
    window.open("https://leetcode.com/profile/", "_blank");
  };

  // Success state
  if (verified) {
    return (
      <div className="space-y-6 text-center">
        <div className="flex justify-center mb-4">
          <CheckCircle2 className="h-16 w-16 text-green-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold mb-2">Successfully Verified!</h1>
          <p className="text-muted-foreground">
            Your LeetCode profile has been verified and linked to your account.
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          Setting up your dashboard...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-2">link LeetCode</h1>
        <p className="text-muted-foreground">
          Link your LeetCode account to track your progress on LeetBoard
        </p>
      </div>

      {/* Step 1: Enter Username */}
      <div className="space-y-2">
        <h3 className="font-semibold flex items-center gap-2">
          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm">
            1
          </span>
          Enter Your LeetCode Username
        </h3>
        <div className="space-y-2">
          <Label htmlFor="leetcodeUsername">LeetCode username</Label>
          <div className="flex gap-2">
            <Input
              id="leetcodeUsername"
              type="text"
              placeholder="your-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={!!verificationCode}
              className="bg-card flex-1"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !verificationCode) {
                  handleGenerateCode();
                }
              }}
            />
            <Button
              variant="outline"
              size="icon"
              asChild
              className="flex-shrink-0"
            >
              <a
                href="https://leetcode.com/profile/"
                target="_blank"
                rel="noopener noreferrer"
                title="Open LeetCode profile"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Find your username at leetcode.com/profile
          </p>
        </div>
        <Button
          onClick={handleGenerateCode}
          disabled={loading || !!verificationCode || !username.trim()}
          className="w-full"
          size="lg"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : (
            "Generate Verification Code"
          )}
        </Button>
      </div>

      {/* Step 2: Add Code to Profile */}
      {verificationCode && (
        <div className="space-y-2">
          <h3 className="font-semibold flex items-center gap-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm">
              2
            </span>
            Add Code to Your LeetCode Profile
          </h3>
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <code className="text-lg font-mono font-bold">
                {verificationCode}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyCode}
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy
              </Button>
            </div>
            <div className="space-y-2 text-sm">
              <p>Follow these steps:</p>
              <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                <li>Click the button below to open your LeetCode profile settings</li>
                <li>Copy the verification code above: <code className="font-mono font-bold text-primary">{verificationCode}</code></li>
                <li>Paste it anywhere in your profile's "Summary" section</li>
                <li>Save your profile changes</li>
                <li>Come back here and click "Verify Profile" below</li>
              </ol>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={handleOpenLeetCode}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Open LeetCode Profile Settings
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Verify */}
      {verificationCode && (
        <div className="space-y-2">
          <h3 className="font-semibold flex items-center gap-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm">
              3
            </span>
            Verify Your Profile
          </h3>
          <Button
            onClick={handleVerify}
            disabled={verifying}
            className="w-full"
            size="lg"
          >
            {verifying ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              "Verify Profile"
            )}
          </Button>
          {verifying && (
            <p className="text-sm text-muted-foreground text-center">
              This may take up to 30 seconds on first verification...
            </p>
          )}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default LinkLeetCodeStep;
```

**Step 3: Verify the component compiles**

Run:
```bash
cd frontend
npm run build
```

Expected: Build succeeds with no TypeScript errors

**Step 4: Commit the integrated verification**

```bash
git add frontend/src/components/onboarding/LinkLeetCodeStep.tsx
git commit -m "feat: integrate LeetCode verification into onboarding flow"
```

Expected: Commit created successfully

---

## Task 3: Update Onboarding Parent Component

**Files:**
- Modify: `frontend/src/pages/Onboarding.tsx:1-79`

**Step 1: Update Onboarding to handle step 3 completion**

Replace `frontend/src/pages/Onboarding.tsx`:

```typescript
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import StepIndicator from "@/components/onboarding/StepIndicator";
import VerifyEmailStep from "@/components/onboarding/VerifyEmailStep";
import ProfileInfoStep from "@/components/onboarding/ProfileInfoStep";
import LinkLeetCodeStep from "@/components/onboarding/LinkLeetCodeStep";

export type OnboardingStep = 1 | 2 | 3;

const Onboarding = () => {
  const navigate = useNavigate();
  const { userProfile, loading } = useAuth();
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);

  // Determine initial step based on user's progress
  useEffect(() => {
    if (loading || !userProfile) return;

    // If email is verified, skip to step 2
    if (userProfile.emailVerified) {
      setCurrentStep(2);
      setVerifiedEmail(userProfile.universityEmail || null);
    }

    // If profile info is complete, skip to step 3
    if (userProfile.emailVerified && userProfile.onboardingComplete) {
      setCurrentStep(3);
    }
  }, [loading, userProfile]);

  const handleEmailVerified = (email: string) => {
    setVerifiedEmail(email);
    setCurrentStep(2);
  };

  const handleProfileComplete = () => {
    setCurrentStep(3);
  };

  const handleLeetCodeComplete = () => {
    // Navigate to dashboard after LeetCode verification
    navigate("/dashboard", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header with progress */}
      <header className="border-b border-border py-4 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm text-muted-foreground">LeetBoard</span>
            <span className="text-sm text-muted-foreground">
              Step {currentStep} of 3
            </span>
          </div>
          <StepIndicator currentStep={currentStep} />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-2xl">
          {currentStep === 1 && (
            <VerifyEmailStep onVerified={handleEmailVerified} />
          )}
          {currentStep === 2 && (
            <ProfileInfoStep onComplete={handleProfileComplete} />
          )}
          {currentStep === 3 && (
            <LinkLeetCodeStep
              onComplete={handleLeetCodeComplete}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default Onboarding;
```

**Step 2: Verify the changes**

Key changes made:
- Line 36: Changed `handleProfileComplete` to call `setCurrentStep(3)` instead of navigating to `/verify-leetcode`
- Line 48: Changed `max-w-md` to `max-w-2xl` in header (fixes narrow width)
- Line 60: Changed `max-w-md` to `max-w-2xl` in main content (fixes narrow width)

**Step 3: Build and verify**

Run:
```bash
cd frontend
npm run build
```

Expected: Build succeeds

**Step 4: Commit the changes**

```bash
git add frontend/src/pages/Onboarding.tsx
git commit -m "fix: update onboarding flow and container width #102"
```

Expected: Commit created

---

## Task 4: Remove VerifyLeetCode Page and Route

**Files:**
- Delete: `frontend/src/pages/VerifyLeetCode.tsx`
- Modify: `frontend/src/App.tsx` (find and remove VerifyLeetCode route)

**Step 1: Find and read App.tsx to locate route**

Run:
```bash
grep -n "verify-leetcode" frontend/src/App.tsx
```

Expected: Shows line number(s) where `/verify-leetcode` route is defined

**Step 2: Remove the VerifyLeetCode route from App.tsx**

Edit `frontend/src/App.tsx` and remove the route entry for `/verify-leetcode`.

Look for something like:
```typescript
<Route path="/verify-leetcode" element={<VerifyLeetCode />} />
```

And the import:
```typescript
import VerifyLeetCode from "./pages/VerifyLeetCode";
```

Remove both.

**Step 3: Delete the VerifyLeetCode page file**

Run:
```bash
rm frontend/src/pages/VerifyLeetCode.tsx
```

Expected: File deleted

**Step 4: Verify build still works**

Run:
```bash
cd frontend
npm run build
```

Expected: Build succeeds with no errors or warnings about missing VerifyLeetCode

**Step 5: Commit the cleanup**

```bash
git add -A
git commit -m "refactor: remove separate verify-leetcode page"
```

Expected: Commit shows deletion of VerifyLeetCode.tsx and route removal from App.tsx

---

## Task 5: Test End-to-End Onboarding Flow

**Files:**
- No file changes, testing only

**Step 1: Start the development server**

Run:
```bash
cd frontend
npm run dev
```

Expected: Dev server starts on `http://localhost:5173`

**Step 2: Test onboarding flow manually**

Actions:
1. Open browser to `http://localhost:5173/onboarding`
2. Verify step 1 (email verification) displays properly
3. Check that the container is NOT narrow (should be `max-w-2xl` width)
4. Verify corners are not cut off
5. Complete step 1 (or skip if already verified)
6. Verify step 2 (profile info) displays properly with same width
7. Complete step 2
8. Verify step 3 (LeetCode verification) displays inline (NOT navigating to separate page)
9. Enter a LeetCode username
10. Click "Generate Verification Code"
11. Verify the 3-step UI appears (code display, instructions, verify button)
12. Test verification flow (requires actual LeetCode account with code in profile)

Expected results:
- ✅ All three steps display inline in onboarding page
- ✅ Container width is appropriate for laptop (not mobile-narrow)
- ✅ Corners are not cut off
- ✅ No navigation to `/verify-leetcode` page
- ✅ LeetCode verification works end-to-end with Firebase functions

**Step 3: Test responsive behavior**

Actions:
1. Resize browser to mobile width (~375px)
2. Verify onboarding still looks good
3. Resize to tablet width (~768px)
4. Verify onboarding still looks good
5. Resize back to desktop (~1440px)
6. Verify onboarding looks good and is not too narrow

Expected: Layout is responsive and looks good at all sizes

**Step 4: Document test results**

If any issues found, note them for fixes. Otherwise, proceed to deployment.

---

## Task 6: Check Firebase Functions Status

**Files:**
- Check: `firebase-functions/functions/src/index.ts`

**Step 1: Verify required Cloud Functions exist**

Run:
```bash
grep -n "generateLeetCodeVerificationCode\|verifyLeetCodeProfile" firebase-functions/functions/src/index.ts
```

Expected: Shows both functions are exported

**Step 2: Check if functions have been modified**

Run:
```bash
git diff origin/misbah firebase-functions/functions/src/
```

Expected: Shows any differences in functions directory between current state and origin/misbah

**Step 3: Determine if redeployment is needed**

If `git diff` shows changes to Firebase functions (especially in `index.ts` or LeetCode verification functions), redeployment is needed.

If no changes to functions, skip Task 7.

---

## Task 7: Redeploy Firebase Functions (if needed)

**Files:**
- Deploy: `firebase-functions/functions/`

**Step 1: Build functions locally**

Run:
```bash
cd firebase-functions/functions
npm run build
```

Expected: TypeScript compiles successfully

**Step 2: Deploy to Firebase**

Run:
```bash
cd firebase-functions
firebase deploy --only functions
```

Expected:
- Functions deploy successfully
- Output shows all functions deployed (including `generateLeetCodeVerificationCode` and `verifyLeetCodeProfile`)

**Step 3: Verify deployment**

Run:
```bash
firebase functions:list
```

Expected: Lists all deployed functions with "State: ACTIVE"

**Step 4: Test deployed functions**

From the browser (dev server still running):
1. Navigate to onboarding step 3
2. Test code generation
3. Test verification

Expected: Functions work correctly in production environment

---

## Task 8: Final Commit and Push

**Files:**
- All modified files

**Step 1: Review all changes**

Run:
```bash
git status
git diff origin/misbah
```

Expected: Shows all changes made in this plan

**Step 2: Ensure all changes are committed**

Run:
```bash
git log --oneline -10
```

Expected: Shows recent commits including:
- Merge commit from zain
- LeetCode verification integration
- Onboarding flow updates
- VerifyLeetCode removal

**Step 3: Push to remote**

Run:
```bash
git push origin misbah
```

Expected: All commits pushed successfully to `origin/misbah`

**Step 4: Verify Vercel deployment**

After push, Vercel should automatically deploy. Check Vercel dashboard or visit:
`https://leetboard-self.vercel.app/onboarding`

Expected:
- Deployment succeeds
- Onboarding page loads correctly
- Width is appropriate (not mobile-narrow)
- LeetCode verification is integrated

**Step 5: Create summary comment**

Document what was completed:
- ✅ Merged all UI changes from zain branch
- ✅ Integrated LeetCode verification into onboarding (removed separate page)
- ✅ Fixed onboarding container width issue (max-w-md → max-w-2xl)
- ✅ Removed /verify-leetcode route and page
- ✅ Tested end-to-end flow
- ✅ Redeployed Firebase functions (if needed)
- ✅ Pushed to production

---

## Success Criteria

- [ ] All commits from `zain` branch merged into `misbah`
- [ ] LeetCode verification works end-to-end
- [ ] Verification is embedded in onboarding step 3 (no separate page)
- [ ] Onboarding container width is `max-w-2xl` (not narrow on laptop)
- [ ] Corners are not cut off on any screen size
- [ ] `/verify-leetcode` route removed from App.tsx
- [ ] VerifyLeetCode.tsx page deleted
- [ ] Firebase functions deployed and working
- [ ] Changes pushed to `origin/misbah`
- [ ] Vercel deployment successful

---

## Rollback Plan

If issues arise after deployment:

1. **Revert to previous misbah state:**
   ```bash
   git log --oneline -20
   # Find commit hash before merge
   git reset --hard <commit-hash>
   git push origin misbah --force
   ```

2. **Redeploy previous Firebase functions:**
   ```bash
   cd firebase-functions
   firebase deploy --only functions
   ```

3. **Investigate issue in separate branch:**
   ```bash
   git checkout -b fix-merge-issues
   # Fix issues
   # Test thoroughly
   # Merge back when ready
   ```
