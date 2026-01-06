import { useState } from "react";
import { auth, functions, db } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { doc, getDoc } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle2, ExternalLink, Copy, AlertCircle } from "lucide-react";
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
  disabled?: boolean;
}

const LinkLeetCodeStep = ({ onComplete, disabled = false }: LinkLeetCodeStepProps) => {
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
          description: "Completing onboarding...",
        });

        // Complete onboarding after verification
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

  if (verified) {
    return (
      <div className="space-y-6 text-center">
        <div className="flex justify-center">
          <CheckCircle2 className="h-16 w-16 text-green-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold mb-2">Successfully Verified!</h1>
          <p className="text-muted-foreground">
            Your LeetCode profile has been verified and linked to your account.
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          Completing onboarding...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold mb-2">Verify LeetCode Profile</h1>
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
        <div className="flex gap-2">
          <Input
            type="text"
            placeholder="LeetCode username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={!!verificationCode || disabled}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !verificationCode) {
                handleGenerateCode();
              }
            }}
            className="bg-card"
          />
          <Button
            onClick={handleGenerateCode}
            disabled={loading || !!verificationCode || disabled}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              "Generate Code"
            )}
          </Button>
        </div>
      </div>

      {/* Step 2: Add Code to Profile */}
      {verificationCode && (
        <>
          <div className="space-y-2">
            <h3 className="font-semibold flex items-center gap-2">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm">
                2
              </span>
              Add Code to Your LeetCode Profile
            </h3>
            <div className="bg-card/50 p-4 rounded-lg space-y-3">
              <div className="flex items-center justify-between gap-2">
                <code className="text-lg font-mono font-bold">
                  {verificationCode}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyCode}
                  disabled={disabled}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy
                </Button>
              </div>
              <div className="space-y-2 text-sm leading-relaxed">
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
                disabled={disabled}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Open LeetCode Profile Settings
              </Button>
            </div>
          </div>

          {/* Step 3: Verify */}
          <div className="space-y-2">
            <h3 className="font-semibold flex items-center gap-2">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm">
                3
              </span>
              Verify Your Profile
            </h3>
            <Button
              onClick={handleVerify}
              disabled={verifying || disabled}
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
        </>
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
