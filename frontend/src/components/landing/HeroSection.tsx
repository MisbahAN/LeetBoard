import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface HeroSectionProps {
  isLoggedIn?: boolean;
}

const HeroSection = ({ isLoggedIn = false }: HeroSectionProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleContinueWithGoogle = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      // After successful sign-in, navigate to callback page
      // Callback page will handle routing logic
      navigate("/auth/callback");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : null;
      console.error("Google sign-in error:", error);
      toast({
        variant: "destructive",
        title: "Sign-in failed",
        description: errorMessage || "Could not sign in with Google. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoToDashboard = () => {
    navigate("/dashboard");
  };

  return (
    <section className="relative min-h-[85vh] flex items-center px-4 pt-32 pb-20">
      <div className="max-w-7xl mx-auto w-full">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Column - Content */}
          <div className="max-w-2xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight animate-fade-in">
              See where you
              <br />
              <span className="text-primary">really stand.</span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground mb-8 leading-relaxed animate-fade-in" style={{ animationDelay: "0.1s" }}>
              See exactly where you stand against every CS student at your university.
              <br />
              <br />
              <span className="text-primary">Live rankings. Real students. Updated live.</span>
            </p>

            <div className="flex flex-col gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
              {isLoggedIn ? (
                <Button
                  variant="cta"
                  size="lg"
                  className="rounded-full gap-3 h-14 text-base font-semibold px-8 w-fit"
                  onClick={handleGoToDashboard}
                >
                  Go to Dashboard
                </Button>
              ) : (
                <Button
                  variant="cta"
                  size="lg"
                  className="rounded-full gap-3 h-14 text-base font-semibold px-8 w-fit"
                  onClick={handleContinueWithGoogle}
                  disabled={loading}
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  {loading ? "Signing in..." : "Continue with Google"}
                </Button>
              )}

              <p className="text-sm font-medium text-muted-foreground/80 tracking-wide uppercase">
                For verified university students only
              </p>
            </div>
          </div>

          {/* Right Column - Visual Anchor */}
          <div className="hidden lg:block relative animate-fade-in" style={{ animationDelay: "0.3s" }}>
            <div
              className="relative"
              style={{
                transform: "rotate(-2deg)",
                filter: "blur(0.5px)",
              }}
            >
              <div className="bg-card/50 backdrop-blur-md border border-border/60 rounded-2xl overflow-hidden shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border/40 bg-background/40">
                  <h3 className="text-base font-semibold text-foreground tracking-tight">Live Rankings</h3>
                  <span className="flex items-center gap-2 text-xs font-medium text-primary">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                    </span>
                    <span className="tracking-tight">Updated 2m ago</span>
                  </span>
                </div>

                {/* Table */}
                <div className="p-4">
                  <div className="space-y-2">
                    {[
                      { rank: 1, name: "Alex Chen", uni: "Waterloo", badge: "/university-logos/uwaterloo.webp", solved: 847, streak: 142 },
                      { rank: 2, name: "Sarah Kim", uni: "Toronto", badge: "/university-logos/utoronto.png", solved: 723, streak: 98 },
                      { rank: 3, name: "Michael Zhang", uni: "UBC", badge: "/university-logos/ubc.png", solved: 695, streak: 87 },
                      { rank: 4, name: "Emily Wang", uni: "Alberta", badge: "/university-logos/ualberta.png", solved: 612, streak: 65 },
                    ].map((student, index) => (
                      <div
                        key={student.rank}
                        className="group relative flex items-center gap-4 px-4 py-3.5 rounded-xl bg-background/70 border border-border/40 hover:border-primary/30 hover:bg-background/90 transition-all duration-200"
                      >
                        {/* Rank Badge */}
                        <div className="flex items-center justify-center min-w-[2rem] h-8">
                          <div className={`flex items-center justify-center w-7 h-7 rounded-lg font-bold text-sm ${
                            student.rank === 1 ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30' :
                            student.rank === 2 ? 'bg-slate-400/20 text-slate-300 ring-1 ring-slate-400/30' :
                            student.rank === 3 ? 'bg-orange-600/20 text-orange-400 ring-1 ring-orange-600/30' :
                            'bg-primary/10 text-primary/90'
                          }`}>
                            {student.rank}
                          </div>
                        </div>

                        {/* Student Info */}
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[15px] text-foreground tracking-tight mb-0.5">
                            {student.name}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <img
                              src={student.badge}
                              alt=""
                              className="w-3.5 h-3.5 rounded-full grayscale opacity-50 group-hover:opacity-80 transition-opacity object-cover ring-1 ring-white/10"
                            />
                            <span className="text-xs font-medium text-muted-foreground/80 tracking-tight">{student.uni}</span>
                          </div>
                        </div>

                        {/* Stats */}
                        <div className="flex items-center gap-6">
                          {/* Problems Solved */}
                          <div className="text-right">
                            <div className="text-xs font-medium text-muted-foreground/60 mb-0.5 tracking-tight">Solved</div>
                            <div className="text-lg font-bold text-foreground tracking-tight">{student.solved}</div>
                          </div>

                          {/* Streak */}
                          <div className="text-right">
                            <div className="text-xs font-medium text-muted-foreground/60 mb-0.5 tracking-tight">Streak</div>
                            <div className="flex items-center gap-1.5 justify-end">
                              <svg className="w-4 h-4 text-primary" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12.5 2C12.5 2 6 8.5 6 13.5C6 17.09 8.91 20 12.5 20C16.09 20 19 17.09 19 13.5C19 8.5 12.5 2 12.5 2ZM12.5 18C10.01 18 8 15.99 8 13.5C8 10.91 10.5 7.43 12.5 4.85C14.5 7.43 17 10.91 17 13.5C17 15.99 14.99 18 12.5 18ZM11.5 14.5C11.5 14.5 9 11.5 9 9.5C9 7.84 10.34 6.5 12 6.5C12.83 6.5 13.5 7.17 13.5 8V14.5H11.5Z" />
                              </svg>
                              <span className="text-lg font-bold text-primary tracking-tight">{student.streak}</span>
                            </div>
                          </div>
                        </div>

                        {/* Subtle hover glow */}
                        <div className="absolute inset-0 rounded-xl bg-primary/0 group-hover:bg-primary/5 transition-colors pointer-events-none"></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Glow effect - positioned below the table */}
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4/5 h-1/2 -z-10 bg-primary/10 blur-3xl rounded-full"></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
