import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import OnboardingMap from "@/components/onboarding/OnboardingMap";
import VerifyEmailStep from "@/components/onboarding/VerifyEmailStep";
import ProfileInfoStep from "@/components/onboarding/ProfileInfoStep";
import LinkLeetCodeStep from "@/components/onboarding/LinkLeetCodeStep";

export type OnboardingStep = 1 | 2 | 3;

const Onboarding = () => {
  const navigate = useNavigate();
  const { userProfile, loading } = useAuth();
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [isAnimating, setIsAnimating] = useState(false);

  // Determine initial step based on user's progress
  useEffect(() => {
    if (loading || !userProfile) return;

    // If email is verified, skip to step 2 and mark step 1 as completed
    if (userProfile.emailVerified) {
      setCurrentStep(2);
      setCompletedSteps(new Set([1])); // Mark Email step as completed
      setVerifiedEmail(userProfile.universityEmail || null);
    }
  }, [loading, userProfile]);

  const handleEmailVerified = (email: string) => {
    setIsAnimating(true);
    setVerifiedEmail(email);
    setCompletedSteps((prev) => new Set([...prev, 1]));
    setTimeout(() => {
      setCurrentStep(2);
      setIsAnimating(false);
    }, 2200); // 1000ms line + 1200ms camera
  };

  const handleProfileComplete = () => {
    setIsAnimating(true);
    setCompletedSteps((prev) => new Set([...prev, 2]));
    setTimeout(() => {
      setIsAnimating(false);
      // Navigate to separate LeetCode verification page like it was originally
      navigate("/verify-leetcode", { replace: true });
    }, 1300); // Faster transition to LeetCode step
  };

  const handleLeetCodeComplete = () => {
    setIsAnimating(true);
    setCompletedSteps((prev) => new Set([...prev, 3]));
    setTimeout(() => {
      setIsAnimating(false);
      // In real implementation: mark onboarding complete in Firestore
      navigate("/dashboard", { replace: true });
    }, 2200);
  };


  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Simplified header */}
      <header className="border-b border-border py-4 px-4 z-10">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <span className="text-sm text-muted-foreground">LeetBoard</span>
          <span className="text-sm text-muted-foreground">
            Step {currentStep} of 3
          </span>
        </div>
      </header>

      {/* Map container */}
      <main className="flex-1">
        <OnboardingMap currentStep={currentStep} completedSteps={completedSteps}>
          {currentStep === 1 && (
            <VerifyEmailStep onVerified={handleEmailVerified} disabled={isAnimating} />
          )}
          {currentStep === 2 && (
            <ProfileInfoStep onComplete={handleProfileComplete} disabled={isAnimating} />
          )}
          {currentStep === 3 && (
            <LinkLeetCodeStep
              onComplete={handleLeetCodeComplete}
              disabled={isAnimating}
            />
          )}
        </OnboardingMap>
      </main>
    </div>
  );
};

export default Onboarding;
