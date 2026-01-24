import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import AppNavbar from "@/components/layout/AppNavbar";
import HeroSection from "@/components/landing/HeroSection";
import UniversitiesSection from "@/components/landing/UniversitiesSection";
import PublicLeaderboardSection from "@/components/landing/PublicLeaderboardSection";
import UniversityStandingsPreviewSection from "@/components/landing/UniversityStandingsPreviewSection";
import PrivateRoomsSection from "@/components/landing/PrivateRoomsSection";
import Footer from "@/components/landing/Footer";
import OnboardingScrollStack from "@/components/landing/OnboardingScrollStack";

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, loading } = useAuth();

  useEffect(() => {
    // Handle scroll to section from navigation
    const target = location.state?.scrollTo;
    if (!target) {
      return;
    }

    if (target === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const element = document.getElementById(target);
    if (element) {
      setTimeout(() => {
        element.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  }, [location.state]);

  // Removed auto-redirect to allow logged-in users to view landing page
  // useEffect(() => {
  //   // Redirect authenticated users with complete onboarding to dashboard
  //   if (!loading && user && userProfile?.onboardingComplete) {
  //     navigate("/dashboard");
  //   }
  // }, [loading, user, userProfile, navigate]);

  // Show loading state while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppNavbar
        isLoggedIn={!!user}
        user={userProfile ? {
          displayName: userProfile.displayName,
          firstName: userProfile.firstName || '',
          lastName: userProfile.lastName || '',
          leetcodeAvatar: userProfile.leetcodeAvatar ?? null,
          googleAvatar: userProfile.photoURL ?? null
        } : undefined}
      />
      <HeroSection isLoggedIn={!!user} />
      <UniversitiesSection />
      <OnboardingScrollStack />
      <PublicLeaderboardSection />
      <UniversityStandingsPreviewSection />
      <PrivateRoomsSection />
      <Footer />
    </div>
  );
};

export default Index;
