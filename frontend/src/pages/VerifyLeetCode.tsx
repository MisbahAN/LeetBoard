import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import VerifyLeetCodeContent from "@/components/verify/VerifyLeetCodeContent";
import { useAuth } from "@/contexts/AuthContext";
import { generateLeetCodeVerificationCode } from "@/lib/leetcodeVerification";

type VerifyLeetCodeState = {
  username?: string;
  code?: string;
  fromOnboarding?: boolean;
};

const VerifyLeetCode = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, userProfile, loading } = useAuth();
  const locationState = location.state as VerifyLeetCodeState | null;

  const [username, setUsername] = useState(locationState?.username ?? "");
  const [verificationCode, setVerificationCode] = useState<string | null>(
    locationState?.code ?? null
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isValidUsername = username.trim().length >= 3;

  useEffect(() => {
    if (locationState?.username) {
      setUsername(locationState.username);
    }
    if (locationState?.code) {
      setVerificationCode(locationState.code);
    }
  }, [locationState?.username, locationState?.code]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate("/");
      return;
    }
    if (!locationState?.username && userProfile?.leetcodeUsername) {
      setUsername(userProfile.leetcodeUsername);
    }
    if (!locationState?.code && userProfile?.leetcodeVerificationCode) {
      setVerificationCode(userProfile.leetcodeVerificationCode);
    }
  }, [
    loading,
    navigate,
    locationState?.username,
    locationState?.code,
    user,
    userProfile?.leetcodeUsername,
    userProfile?.leetcodeVerificationCode,
  ]);

  const handleVerified = () => {
    // In real implementation: update Firestore, mark LeetCode as verified
    navigate("/dashboard", { replace: true });
  };

  const handleCancel = () => {
    // Check if coming from onboarding or dashboard
    const fromOnboarding = location.state?.fromOnboarding;
    if (fromOnboarding) {
      navigate("/dashboard", { replace: true });
    } else {
      navigate(-1);
    }
  };

  const handleGenerateCode = async () => {
    if (!isValidUsername || isGenerating) return;
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const trimmedUsername = username.trim();
      const response = await generateLeetCodeVerificationCode(trimmedUsername);
      setUsername(response.username);
      setVerificationCode(response.code);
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
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border py-4 px-4">
        <div className="max-w-md mx-auto">
          <span className="text-sm text-muted-foreground">LeetBoard</span>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          {verificationCode ? (
            <VerifyLeetCodeContent
              username={username}
              verificationCode={verificationCode}
              onVerified={handleVerified}
              onCancel={handleCancel}
            />
          ) : (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold mb-2">link your LeetCode</h2>
                <p className="text-muted-foreground">
                  Enter your username to generate a verification code.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="leetcodeUsername">LeetCode username</Label>
                <Input
                  id="leetcodeUsername"
                  type="text"
                  placeholder="your-username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="bg-card"
                />
                <p className="text-xs text-muted-foreground">
                  You can find this at leetcode.com/profile
                </p>
              </div>

              {errorMessage && (
                <p className="text-sm text-destructive">{errorMessage}</p>
              )}

              <div className="space-y-3">
                <Button
                  onClick={handleGenerateCode}
                  className="w-full"
                  size="lg"
                  disabled={!isValidUsername || isGenerating}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    "Generate verification code"
                  )}
                </Button>
                <Button variant="ghost" onClick={handleCancel} className="w-full">
                  I'll do this later
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default VerifyLeetCode;
