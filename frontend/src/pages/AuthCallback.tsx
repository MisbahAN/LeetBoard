import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

const AuthCallback = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<"checking" | "creating" | "redirecting">("checking");

  useEffect(() => {
    const handleAuthCallback = async () => {
      // Wait for auth to finish loading
      if (authLoading) {
        return;
      }

      // If no user, redirect to home
      if (!user) {
        navigate("/");
        return;
      }

      setStatus("checking");

      try {
        // Check if user exists in Firestore
        const userDocRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userDocRef);

        if (!userSnapshot.exists()) {
          // New user: create profile document
          setStatus("creating");

          await setDoc(userDocRef, {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || "",
            photoURL: user.photoURL || "",
            emailVerified: false,
            leetcodeVerified: false,
            onboardingComplete: false,
            // publicProfile and leetcodeProfilePublic will be set during onboarding
            createdAt: serverTimestamp(),
          });

          // Redirect to onboarding
          setStatus("redirecting");
          navigate("/onboarding");
        } else {
          // Existing user: check onboarding status
          const userData = userSnapshot.data();

          setStatus("redirecting");
          if (userData.onboardingComplete) {
            // Onboarding complete: go to dashboard
            navigate("/dashboard");
          } else {
            // Onboarding incomplete: go to onboarding
            navigate("/onboarding");
          }
        }
      } catch (error) {
        console.error("Error in auth callback:", error);
        // On error, redirect to home
        navigate("/");
      }
    };

    handleAuthCallback();
  }, [user, authLoading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="mb-4">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
        <h2 className="text-2xl font-semibold mb-2">
          {status === "checking" && "Checking your account..."}
          {status === "creating" && "Setting up your profile..."}
          {status === "redirecting" && "Redirecting..."}
        </h2>
        <p className="text-muted-foreground">Please wait a moment</p>
      </div>
    </div>
  );
};

export default AuthCallback;
