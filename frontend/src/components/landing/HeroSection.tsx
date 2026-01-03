import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ExternalLink, Flame, Trophy } from "lucide-react";

interface HeroSectionProps {
  isLoggedIn?: boolean;
}

interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  totalSolved: number;
  currentStreak: number;
  leetcodeUsername: string | null;
}

const HeroSection = ({ isLoggedIn = false }: HeroSectionProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [topUsers, setTopUsers] = useState<LeaderboardUser[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    const fetchTopUsers = async () => {
      try {
        const cacheDoc = await getDoc(
          doc(db, "leaderboardCache", "public-currentStreak")
        );

        if (cacheDoc.exists()) {
          const data = cacheDoc.data();
          const users = data?.users || [];

          // Only show specific users
          const allowedUsernames = ['misbahan', 'muhzain05', 'raahim24k'];
          const allowedDisplayNames = ['Raahim Khan'];
          const filteredUsers = users.filter((user: LeaderboardUser) =>
            allowedUsernames.includes(user.leetcodeUsername || '') ||
            allowedDisplayNames.includes(user.displayName)
          );

          setTopUsers(filteredUsers.slice(0, 4));

          // Format last updated time
          if (data?.lastUpdated) {
            const timestamp = data.lastUpdated;
            const date = timestamp._seconds
              ? new Date(timestamp._seconds * 1000)
              : new Date(timestamp.seconds * 1000);
            const timeStr = date.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true
            });
            setLastUpdated(`Updated at ${timeStr}`);
          } else {
            setLastUpdated('Updated recently');
          }
        }
      } catch (err) {
        console.error("Error fetching top users:", err);
      }
    };

    fetchTopUsers();
  }, []);

  const handleContinueWithGoogle = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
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

  const handleRowClick = (leetcodeUsername: string | null) => {
    if (leetcodeUsername) {
      window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
    }
  };

  return (
    <section className="relative min-h-screen flex items-center px-4 pt-32 pb-20">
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

          {/* Right Column - Leaderboard Preview */}
          <div className="hidden lg:block relative animate-fade-in" style={{ animationDelay: "0.3s" }}>
            <div className="bg-card rounded-xl border border-border overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background/40">
                <h3 className="text-base font-semibold text-foreground tracking-tight">Live Rankings</h3>
                <span className="flex items-center gap-2 text-xs font-medium text-primary">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                  </span>
                  <span className="tracking-tight">{lastUpdated || 'Updated recently'}</span>
                </span>
              </div>

              {/* Table Header */}
              <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
                <div className="col-span-1">#</div>
                <div className="col-span-5">User</div>
                <div className="col-span-3">Solved</div>
                <div className="col-span-3 text-right">Streak</div>
              </div>

              {/* Table Body */}
              <div className="p-4 space-y-2">
                {topUsers.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    Loading leaderboard...
                  </div>
                ) : (
                  topUsers.map((user) => {
                    const isClickable = user.leetcodeUsername !== null;

                    return (
                      <div
                        key={user.uid}
                        onClick={() => handleRowClick(user.leetcodeUsername)}
                        className={`group grid grid-cols-12 gap-4 px-4 py-3.5 rounded-xl bg-background/70 border border-border/40 transition-all duration-200 ${
                          isClickable
                            ? "cursor-pointer hover:border-primary/30 hover:bg-background/90"
                            : ""
                        }`}
                      >
                        {/* Rank */}
                        <div className="col-span-1 flex items-center justify-center">
                          <div
                            className={`flex items-center justify-center w-7 h-7 rounded-lg font-bold text-sm ${
                              user.rank === 1
                                ? "bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30"
                                : user.rank === 2
                                ? "bg-slate-400/20 text-slate-300 ring-1 ring-slate-400/30"
                                : user.rank === 3
                                ? "bg-orange-600/20 text-orange-400 ring-1 ring-orange-600/30"
                                : "bg-primary/10 text-primary/90"
                            }`}
                          >
                            {user.rank}
                          </div>
                        </div>

                        {/* User */}
                        <div className="col-span-5 flex items-center gap-3 min-w-0">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt={user.displayName}
                              className="w-8 h-8 rounded-full flex-shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
                              {user.displayName[0] || "?"}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className={`font-semibold text-[15px] text-foreground tracking-tight truncate ${
                              isClickable ? "group-hover:text-primary" : ""
                            } transition-colors`}>
                              {user.displayName}
                            </p>
                            {user.leetcodeUsername ? (
                              <p className="text-xs text-muted-foreground truncate">
                                @{user.leetcodeUsername}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground truncate italic">
                                Private profile
                              </p>
                            )}
                          </div>
                          {isClickable && (
                            <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                          )}
                        </div>

                        {/* Solved */}
                        <div className="col-span-3 flex items-center">
                          <div className="text-lg font-bold text-foreground tracking-tight">
                            {user.totalSolved}
                          </div>
                        </div>

                        {/* Streak */}
                        <div className="col-span-3 flex items-center justify-end gap-1.5">
                          <Flame className="w-4 h-4 text-primary" />
                          <span className="text-lg font-bold text-primary tracking-tight">
                            {user.currentStreak}
                          </span>
                        </div>

                        {/* Subtle hover glow */}
                        <div className="absolute inset-0 rounded-xl bg-primary/0 group-hover:bg-primary/5 transition-colors pointer-events-none"></div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Glow effect */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4/5 h-1/2 -z-10 bg-primary/10 blur-3xl rounded-full"></div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
