import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

const GlassyNavbar = () => {
  const navigate = useNavigate();

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleContinue = () => {
    // In real implementation: trigger Supabase Google OAuth
    navigate("/auth/callback");
  };

  return (
    <nav className="fixed top-6 left-1/2 -translate-x-1/2 z-50">
      <div className="glass-nav rounded-full px-1 py-1 sm:px-2 sm:py-2 flex items-center gap-0.5 sm:gap-1">
        <Button
          variant="nav"
          size="sm"
          onClick={() => scrollToSection("public-leaderboard")}
          className="rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs"
        >
          Public leaderboard
        </Button>
        <Button
          variant="nav"
          size="sm"
          onClick={() => navigate("/how-it-works")}
          className="rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs"
        >
          How it works
        </Button>
        <Button
          variant="cta"
          size="sm"
          className="rounded-full px-3 sm:px-6 h-7 sm:h-8 text-[10px] sm:text-xs"
          onClick={handleContinue}
        >
          Continue
        </Button>
        <span className="text-primary text-[10px] sm:text-xs font-medium px-2 sm:px-3 hidden sm:inline">
          University-only
        </span>
      </div>
    </nav>
  );
};

export default GlassyNavbar;
