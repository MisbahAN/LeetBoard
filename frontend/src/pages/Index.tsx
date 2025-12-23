import { useEffect } from "react";
import { useLocation } from "react-router-dom";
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

  return (
    <div className="min-h-screen bg-background">
      <AppNavbar isLoggedIn={false} />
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
