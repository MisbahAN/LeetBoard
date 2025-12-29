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
  }, [loading, userProfile]);

  const handleEmailVerified = (email: string) => {
    setVerifiedEmail(email);
    setCurrentStep(2);
  };

  const handleProfileComplete = () => {
    navigate("/verify-leetcode", { replace: true });
  };

  const handleLeetCodeComplete = () => {
    // In real implementation: mark onboarding complete in Firestore
    navigate("/dashboard", { replace: true });
  };

  const handleSkipLeetCode = () => {
    // In real implementation: mark onboarding complete, LeetCode not linked
    navigate("/dashboard", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header with progress */}
      <header className="border-b border-border py-4 px-4">
        <div className="max-w-md mx-auto">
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
        <div className="w-full max-w-md">
          {currentStep === 1 && (
            <VerifyEmailStep onVerified={handleEmailVerified} />
          )}
          {currentStep === 2 && (
            <ProfileInfoStep onComplete={handleProfileComplete} />
          )}
          {currentStep === 3 && (
            <LinkLeetCodeStep
              onComplete={handleLeetCodeComplete}
              onSkip={handleSkipLeetCode}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default Onboarding;
