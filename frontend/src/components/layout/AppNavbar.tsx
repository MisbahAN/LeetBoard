import React, { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Settings, LogOut, ChevronDown } from "lucide-react";
import { signOut, signInWithGoogle } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";

interface AppNavbarProps {
  isLoggedIn?: boolean;
  user?: {
    displayName: string;
    firstName: string;
    lastName: string;
    leetcodeAvatar?: string | null;
    googleAvatar?: string | null;
  };
}

const AppNavbar = ({ isLoggedIn = false, user }: AppNavbarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [visibleSection, setVisibleSection] = React.useState<string | null>(null);

  useEffect(() => {
    // Track which section is visible on the landing page
    if (location.pathname !== "/") {
      setVisibleSection(null);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        // Find the section that is most visible (highest intersectionRatio)
        const visibleEntries = entries.filter((e) => e.isIntersecting);
        if (visibleEntries.length > 0) {
          const mostVisible = visibleEntries.reduce((max, current) =>
            current.intersectionRatio > max.intersectionRatio ? current : max
          );
          setVisibleSection(mostVisible.target.id);
        } else {
          setVisibleSection(null);
        }
      },
      { threshold: 0 }
    );

    const sections = document.querySelectorAll(
      "#public-leaderboard, #university-standings-preview, #private-rooms"
    );
    sections.forEach((section) => observer.observe(section));

    return () => {
      sections.forEach((section) => observer.unobserve(section));
    };
  }, [location.pathname]);

  const scrollToSection = (id: string) => {
    // If not on landing page, navigate there first
    if (location.pathname !== "/") {
      navigate("/", { state: { scrollTo: id } });
    } else {
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const handleHomeNavigation = () => {
    if (location.pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      navigate("/", { state: { scrollTo: "top" } });
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      navigate("/auth/callback");
    } catch (error) {
      console.error("Google sign-in error:", error);
      const errorMessage = error instanceof Error ? error.message : null;
      toast({
        variant: "destructive",
        title: "Sign-in failed",
        description: errorMessage || "Could not sign in with Google. Please try again.",
      });
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast({
        title: "Signed out successfully",
        description: "You have been logged out.",
      });
      navigate("/");
    } catch (error) {
      console.error("Sign-out error:", error);
      const errorMessage = error instanceof Error ? error.message : "Could not sign out. Please try again.";
      toast({
        variant: "destructive",
        title: "Sign-out failed",
        description: errorMessage,
      });
    }
  };

  const isActive = (path: string) => location.pathname === path;
  const isFeaturesActive =
    location.pathname === "/" &&
    (visibleSection === "public-leaderboard" ||
      visibleSection === "university-standings-preview" ||
      visibleSection === "private-rooms");

  const initials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.trim() || user.displayName?.[0] || '?'
    : "";

  // Avatar priority: LeetCode → Google → Initials
  const avatarUrl = user?.leetcodeAvatar || user?.googleAvatar || null;

  const LogoButton = () => (
    <button
      onClick={handleHomeNavigation}
      className="mr-1 sm:mr-2 flex items-center rounded-full p-0.5 sm:p-1 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition"
      aria-label="Go to home"
    >
      <img src="/leetboard_logo.png" alt="LeetBoard" className="h-6 sm:h-8 w-auto" />
    </button>
  );

  if (!isLoggedIn) {
    // Logged out navbar
    return (
      <nav className="fixed top-6 left-1/2 -translate-x-1/2 z-50">
        <div className="glass-nav rounded-full px-1 py-1 sm:px-2 sm:py-2 flex items-center gap-0.5 sm:gap-1 relative overflow-hidden navbar-glow">
          <LogoButton />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="nav"
                size="sm"
                className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs flex items-center gap-1 ${isFeaturesActive ? "bg-muted" : ""}`}
              >
                Features
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 bg-popover border-border">
              <DropdownMenuItem
                onClick={() => scrollToSection("public-leaderboard")}
                className="cursor-pointer flex-col items-start gap-1 py-3"
              >
                <div className="font-medium">Leaderboard</div>
                <div className="text-xs text-muted-foreground">View student rankings</div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => scrollToSection("university-standings-preview")}
                className="cursor-pointer flex-col items-start gap-1 py-3"
              >
                <div className="font-medium">Universities</div>
                <div className="text-xs text-muted-foreground">University standings</div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => scrollToSection("private-rooms")}
                className="cursor-pointer flex-col items-start gap-1 py-3"
              >
                <div className="font-medium">Rooms</div>
                <div className="text-xs text-muted-foreground">Coming soon</div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="nav"
            size="sm"
            onClick={() => navigate("/university-standings")}
            className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs ${isActive("/university-standings") ? "bg-muted" : ""}`}
          >
            Universities
          </Button>
          <Button
            variant="nav"
            size="sm"
            onClick={() => navigate("/how-it-works")}
            className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs ${isActive("/how-it-works") ? "bg-muted" : ""}`}
          >
            How it works
          </Button>
          <Button
            variant="cta"
            size="sm"
            className="rounded-full px-3 sm:px-6 h-7 sm:h-8 text-[10px] sm:text-xs"
            onClick={handleSignIn}
          >
            Sign in
          </Button>
        </div>
      </nav>
    );
  }

  // Logged in navbar
  return (
    <nav className="fixed top-6 left-1/2 -translate-x-1/2 z-50">
      <div className="glass-nav rounded-full px-1 py-1 sm:px-2 sm:py-2 flex items-center gap-0.5 sm:gap-1">
        <LogoButton />
        <Button
          variant="nav"
          size="sm"
          onClick={() => navigate("/dashboard")}
          className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs ${isActive("/dashboard") ? "bg-muted" : ""}`}
        >
          Dashboard
        </Button>
        <Button
          variant="nav"
          size="sm"
          onClick={() => navigate("/leaderboard")}
          className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs font-medium hover:text-primary hover:underline hover:decoration-primary/40 hover:decoration-2 hover:underline-offset-4 transition-all ${isActive("/leaderboard") ? "bg-muted" : ""}`}
        >
          Leaderboard
        </Button>
        <Button
          variant="nav"
          size="sm"
          onClick={() => navigate("/university-standings")}
          className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs ${isActive("/university-standings") ? "bg-muted" : ""}`}
        >
          Universities
        </Button>
        <Button
          variant="nav"
          size="sm"
          onClick={() => navigate("/rooms")}
          className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs ${isActive("/rooms") || location.pathname.startsWith("/rooms/") ? "bg-muted" : ""}`}
        >
          Rooms
        </Button>
        <Button
          variant="nav"
          size="sm"
          onClick={() => navigate("/how-it-works")}
          className={`rounded-full px-2 sm:px-4 h-7 sm:h-8 text-[10px] sm:text-xs ${isActive("/how-it-works") ? "bg-muted" : ""}`}
        >
          How it works
        </Button>

        {/* Avatar dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="ml-1 sm:ml-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-secondary flex items-center justify-center text-[10px] sm:text-sm font-semibold text-primary hover:ring-2 hover:ring-primary/50 transition-all overflow-hidden">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 bg-popover border-border">
            <DropdownMenuItem onClick={() => navigate("/settings")} className="cursor-pointer">
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive focus:text-destructive">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
};

export default AppNavbar;
