import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import AppNavbar from "@/components/layout/AppNavbar";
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

  // Determine initial step based on user's progress (only on mount)
  useEffect(() => {
    if (loading || !userProfile) return;

    // Only set initial step if we're still on step 1 (haven't progressed yet)
    // This prevents resetting the step when userProfile updates
    if (userProfile.emailVerified && currentStep === 1) {
      setCurrentStep(2);
      setCompletedSteps(new Set([1])); // Mark Email step as completed
      setVerifiedEmail(userProfile.universityEmail || null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      setCurrentStep(3);
      setIsAnimating(false);
    }, 2200); // Match animation timing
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
      <AppNavbar
        isLoggedIn={true}
        user={userProfile ? {
          displayName: userProfile.displayName || '',
          firstName: userProfile.firstName || '',
          lastName: userProfile.lastName || '',
          leetcodeAvatar: userProfile.leetcodeAvatar || null,
          googleAvatar: userProfile.photoURL || null,
        } : undefined}
      />

      {/* Map container */}
      <main className="flex-1 pt-24">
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
