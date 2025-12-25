import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { FirebaseError } from "firebase/app";

type VerificationState = "checking" | "verifying" | "success" | "error";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState<VerificationState>("checking");
  const [error, setError] = useState<string>("");
  const [verifiedEmail, setVerifiedEmail] = useState<string>("");

  const token = searchParams.get("token");
  const email = searchParams.get("email");

  useEffect(() => {
    const verifyToken = async () => {
      // Validate URL params
      if (!token || !email) {
        setState("error");
        setError("Invalid verification link. Missing token or email.");
        return;
      }

      // Verify the token (no auth required - token is self-contained)
      setState("verifying");
      try {
        const verifyEmailToken = httpsCallable(functions, "verifyEmailToken");
        const result = await verifyEmailToken({ token, email });
        const data = result.data as { success: boolean; email: string; alreadyVerified?: boolean };

        if (data.success) {
          setVerifiedEmail(data.email);
          setState("success");
        }
      } catch (err: unknown) {
        console.error("Error verifying email:", err);
        const error = err instanceof FirebaseError ? err : undefined;
        setState("error");

        if (error?.code === "functions/deadline-exceeded") {
          setError("This verification link has expired. Please request a new one.");
        } else if (error?.code === "functions/not-found") {
          setError("Invalid verification link. Please request a new one.");
        } else if (error?.code === "functions/permission-denied") {
          setError("This verification link belongs to a different account.");
        } else {
          setError(error?.message || "Failed to verify email. Please try again.");
        }
      }
    };

    verifyToken();
  }, [token, email, navigate]);

  const handleReturnToOnboarding = () => {
    navigate("/onboarding");
  };

  // Verifying state (also covers initial checking)
  if (state === "checking" || state === "verifying") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center">
            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
            <h1 className="text-2xl font-bold mb-2">verifying your email</h1>
            <p className="text-muted-foreground">This will only take a moment...</p>
          </div>
        </div>
      </div>
    );
  }

  // Success state
  if (state === "success") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 rounded-full bg-easy/20 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-easy" />
            </div>
            <h1 className="text-2xl font-bold mb-2">email verified!</h1>
            <p className="text-muted-foreground mb-1">
              Your university email has been successfully verified.
            </p>
            <p className="font-medium">{verifiedEmail}</p>
          </div>

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You can now close this tab and return to the onboarding page. It will automatically continue to the next step.
            </AlertDescription>
          </Alert>

          <Button onClick={handleReturnToOnboarding} className="w-full" size="lg">
            Go to onboarding
          </Button>
        </div>
      </div>
    );
  }

  // Error state
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold mb-2">verification failed</h1>
        </div>

        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>

        <Button onClick={handleReturnToOnboarding} className="w-full" size="lg">
          Return to onboarding
        </Button>
      </div>
    </div>
  );
};

export default VerifyEmail;
