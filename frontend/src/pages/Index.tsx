import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import AppNavbar from "@/components/layout/AppNavbar";
import HeroSection from "@/components/landing/HeroSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import UniversitiesSection from "@/components/landing/UniversitiesSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import PublicLeaderboardSection from "@/components/landing/PublicLeaderboardSection";
import PrivateRoomsSection from "@/components/landing/PrivateRoomsSection";
import Footer from "@/components/landing/Footer";

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, loading } = useAuth();

  useEffect(() => {
    // Handle scroll to section from navigation
    if (location.state?.scrollTo) {
      const element = document.getElementById(location.state.scrollTo);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: "smooth" });
        }, 100);
      }
    }
  }, [location.state]);

  useEffect(() => {
    // Redirect authenticated users with complete onboarding to dashboard
    if (!loading && user && userProfile?.onboardingComplete) {
      navigate("/dashboard");
    }
  }, [loading, user, userProfile, navigate]);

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
      <AppNavbar isLoggedIn={!!user} />
      <HeroSection />
      <FeaturesSection />
      <UniversitiesSection />
      <HowItWorksSection />
      <PublicLeaderboardSection />
      <PrivateRoomsSection />
      <Footer />
    </div>
  );
};

export default Index;
