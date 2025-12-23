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
      <div className="glass-nav rounded-full px-2 py-2 flex items-center gap-1">
        <Button
          variant="nav"
          size="sm"
          onClick={() => scrollToSection("how-it-works")}
          className="rounded-full px-4"
        >
          How it works
        </Button>
        <Button
          variant="nav"
          size="sm"
          onClick={() => scrollToSection("public-leaderboard")}
          className="rounded-full px-4"
        >
          Public leaderboard
        </Button>
        <Button
          variant="cta"
          size="sm"
          className="rounded-full px-6"
          onClick={handleContinue}
        >
          Continue
        </Button>
        <span className="text-primary text-xs font-medium px-3 hidden sm:inline">
          University-only
        </span>
      </div>
    </nav>
  );
};

export default GlassyNavbar;
