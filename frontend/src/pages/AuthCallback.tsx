import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";

type AuthState = "signing-in" | "redirecting";

const AuthCallback = () => {
  const navigate = useNavigate();
  const [authState, setAuthState] = useState<AuthState>("signing-in");

  useEffect(() => {
    // Simulate OAuth callback processing
    // In real implementation:
    // 1. Supabase handles the OAuth callback
    // 2. We check if user exists and onboarding status
    
    const simulateAuthFlow = async () => {
      // Simulate signing in delay
      await new Promise((resolve) => setTimeout(resolve, 2000));
      
      setAuthState("redirecting");
      
      // Simulate checking onboarding status
      await new Promise((resolve) => setTimeout(resolve, 1000));
      
      // Logic placeholder:
      // if user.onboardingComplete -> navigate("/dashboard")
      // else -> navigate("/onboarding")
      
      // For now, always go to onboarding (new user flow)
      const isOnboardingComplete = false; // Placeholder: check from Firestore users collection
      
      if (isOnboardingComplete) {
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/onboarding", { replace: true });
      }
    };

    simulateAuthFlow();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div className="text-center max-w-md">
        <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-6" />
        
        {authState === "signing-in" && (
          <>
            <h1 className="text-2xl font-semibold mb-3">signing in with Google</h1>
            <p className="text-muted-foreground">
              Use a personal Google account. University verification happens next.
            </p>
          </>
        )}
        
        {authState === "redirecting" && (
          <>
            <h1 className="text-2xl font-semibold mb-3">redirecting</h1>
            <p className="text-muted-foreground">
              Taking you to the right place...
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default AuthCallback;
