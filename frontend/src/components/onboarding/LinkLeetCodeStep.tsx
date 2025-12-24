import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ExternalLink, Code2, Loader2 } from "lucide-react";
import { generateLeetCodeVerificationCode } from "@/lib/leetcodeVerification";

interface LinkLeetCodeStepProps {
  onComplete: () => void;
  onSkip: () => void;
}

const LinkLeetCodeStep = ({ onComplete, onSkip }: LinkLeetCodeStepProps) => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isValid = username.trim().length >= 3;

  const handleContinue = async () => {
    if (!isValid || isGenerating) return;
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const trimmedUsername = username.trim();
      const response = await generateLeetCodeVerificationCode(trimmedUsername);
      navigate("/verify-leetcode", {
        state: {
          username: response.username,
          code: response.code,
          fromOnboarding: true,
        },
      });
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "Unable to generate a verification code. Please try again.";
      setErrorMessage(message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-2">link LeetCode (optional)</h1>
        <p className="text-muted-foreground">
          Linking LeetCode unlocks your dashboard stats, heatmap, and streaks.
        </p>
      </div>

      <div className="bg-card rounded-xl border border-border p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
            <Code2 className="w-4 h-4 text-primary" />
          </div>
          <div className="text-sm">
            <p className="font-medium mb-1">How verification works</p>
            <ol className="text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Enter your LeetCode username</li>
              <li>We generate a short verification code</li>
              <li>Paste it into your LeetCode "About Me"</li>
              <li>Click verify, then remove the code</li>
            </ol>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="leetcodeUsername">LeetCode username</Label>
        <div className="flex gap-2">
          <Input
            id="leetcodeUsername"
            type="text"
            placeholder="your-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="bg-card flex-1"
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

      <div className="space-y-3">
        <Button
          onClick={handleContinue}
          className="w-full"
          size="lg"
          disabled={!isValid || isGenerating}
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating...
            </>
          ) : (
            "Continue to verification"
          )}
        </Button>
        {errorMessage && (
          <p className="text-sm text-destructive text-center">{errorMessage}</p>
        )}
        <Button
          variant="ghost"
          onClick={onSkip}
          className="w-full"
        >
          Skip for now
        </Button>
      </div>

      <p className="text-xs text-muted-foreground text-center">
        You can link LeetCode later from your dashboard.
      </p>
    </div>
  );
};

export default LinkLeetCodeStep;
