import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, ExternalLink, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { verifyLeetCodeProfile } from "@/lib/leetcodeVerification";

type VerificationState = "idle" | "verifying" | "verified" | "error";

interface VerifyLeetCodeContentProps {
  username: string;
  verificationCode: string;
  onVerified: () => void;
  onCancel: () => void;
}

const VerifyLeetCodeContent = ({
  username,
  verificationCode,
  onVerified,
  onCancel,
}: VerifyLeetCodeContentProps) => {
  const { toast } = useToast();
  const [state, setState] = useState<VerificationState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(verificationCode);
      toast({
        title: "Code copied",
        description: "Paste it into your LeetCode 'About Me' section",
      });
    } catch {
      toast({
        title: "Failed to copy",
        description: "Please select and copy the code manually",
        variant: "destructive",
      });
    }
  };

  const handleVerify = async () => {
    setState("verifying");
    setErrorMessage(null);

    try {
      const result = await verifyLeetCodeProfile();
      if (result.success) {
        setState("verified");
        return;
      }

      setErrorMessage(
        result.error ?? "Verification code not found on your LeetCode profile."
      );
      setState("error");
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "Unable to verify your LeetCode profile. Please try again.";
      setErrorMessage(message);
      setState("error");
    }
  };

  const handleRetry = () => {
    setState("idle");
    setErrorMessage(null);
  };

  // Verified state
  if (state === "verified") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-easy/20 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-easy" />
          </div>
          <h2 className="text-2xl font-bold mb-2">LeetCode verified</h2>
          <p className="text-muted-foreground">
            Your profile is now linked. You can remove the code from your About Me.
          </p>
        </div>

        <div className="bg-card rounded-lg border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-easy/20 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-easy" />
            </div>
            <div>
              <p className="font-medium">{username}</p>
              <p className="text-sm text-muted-foreground">LeetCode username</p>
            </div>
          </div>
        </div>

        <Button onClick={onVerified} className="w-full" size="lg">
          Go to dashboard
        </Button>
      </div>
    );
  }

  // Verifying state
  if (state === "verifying") {
    return (
      <div className="space-y-6">
        <div className="text-center py-8">
          <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">checking your profile</h2>
          <p className="text-muted-foreground">
            Looking for the verification code on your LeetCode profile...
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (state === "error") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold mb-2">verification failed</h2>
          <p className="text-muted-foreground">
            {errorMessage ?? "We couldn't find the verification code on your LeetCode profile."}
          </p>
        </div>

        <div className="bg-card rounded-lg border border-border p-4 space-y-3">
          <p className="text-sm font-medium">Try the following:</p>
          <ul className="text-sm text-muted-foreground space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              Make sure the code is in your "About Me" section
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              Save your changes on LeetCode
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              Wait a few seconds and try again
            </li>
          </ul>
        </div>

        <div className="bg-muted rounded-lg p-3 text-center">
          <p className="text-sm text-muted-foreground mb-1">Your code</p>
          <code className="text-lg font-mono font-bold text-primary">
            {verificationCode}
          </code>
        </div>

        <div className="space-y-3">
          <Button onClick={handleRetry} className="w-full" size="lg">
            Try again
          </Button>
          <Button variant="ghost" onClick={onCancel} className="w-full">
            I'll do this later
          </Button>
        </div>
      </div>
    );
  }

  // Idle state - instructions
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">verify your LeetCode profile</h2>
        <p className="text-muted-foreground">
          Follow these steps to link your account.
        </p>
      </div>

      {/* Steps */}
      <div className="space-y-4">
        <div className="flex gap-4">
          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 text-sm font-bold text-primary">
            1
          </div>
          <div className="pt-1">
            <p className="font-medium">Copy this code</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="bg-muted px-4 py-2 rounded-lg font-mono text-lg font-bold text-primary">
                {verificationCode}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopyCode}
                className="flex-shrink-0"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 text-sm font-bold text-primary">
            2
          </div>
          <div className="pt-1">
            <p className="font-medium">Open your LeetCode profile</p>
            <p className="text-sm text-muted-foreground mt-1">
              Go to your profile settings page.
            </p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 text-sm font-bold text-primary">
            3
          </div>
          <div className="pt-1">
            <p className="font-medium">Paste the code into your "About Me" section</p>
            <p className="text-sm text-muted-foreground mt-1">
              You can add it anywhere in your bio.
            </p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 text-sm font-bold text-primary">
            4
          </div>
          <div className="pt-1">
            <p className="font-medium">Save, then come back here and click verify</p>
            <p className="text-sm text-muted-foreground mt-1">
              You can remove the code after verification.
            </p>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-3 pt-2">
        <Button variant="outline" className="w-full" size="lg" asChild>
          <a
            href={`https://leetcode.com/${username}/`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Open LeetCode profile
          </a>
        </Button>
        <Button onClick={handleVerify} className="w-full" size="lg">
          Verify
        </Button>
        <Button variant="ghost" onClick={onCancel} className="w-full">
          I'll do this later
        </Button>
      </div>
    </div>
  );
};

export default VerifyLeetCodeContent;
