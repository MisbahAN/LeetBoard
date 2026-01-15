import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { ExternalLink } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa6";

interface HeroSectionProps {
  isLoggedIn?: boolean;
}

interface TeamMember {
  rank: number;
  name: string;
  role: string;
  githubUsername: string;
  linkedinUrl: string;
  portfolioUrl: string | null;
  avatar: string;
}

const teamMembers: TeamMember[] = [
  {
    rank: 1,
    name: "Misbah Ahmed Nauman",
    role: "SWE Intern",
    githubUsername: "misbahAN",
    linkedinUrl: "https://www.linkedin.com/in/misbahan",
    portfolioUrl: "https://www.misbahan.com/",
    avatar: "https://github.com/misbahAN.png",
  },
  {
    rank: 2,
    name: "Muhammad Zain Asad",
    role: "ML Researcher",
    githubUsername: "MuhammadZain2005",
    linkedinUrl: "https://www.linkedin.com/in/mzainasad/",
    portfolioUrl: "https://www.muhzain.me/",
    avatar: "https://github.com/MuhammadZain2005.png",
  },
  {
    rank: 3,
    name: "Raahim Khan",
    role: "AI Researcher",
    githubUsername: "Raahim24",
    linkedinUrl: "https://www.linkedin.com/in/raahimk24/",
    portfolioUrl: "https://www.raahimk.me/",
    avatar: "https://github.com/Raahim24.png",
  },
];

const HeroSection = ({ isLoggedIn = false }: HeroSectionProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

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
        description:
          errorMessage || "Could not sign in with Google. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoToDashboard = () => {
    navigate("/dashboard");
  };

  return (
    <section className="relative h-screen flex items-center px-4 pt-32 pb-20">
      <div className="max-w-7xl mx-auto w-full">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Column - Content */}
          <div className="max-w-2xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight animate-fade-in">
              See where you
              <br />
              <span className="text-primary">really stand.</span>
            </h1>

            <p
              className="text-lg md:text-xl text-muted-foreground mb-8 leading-relaxed animate-fade-in"
              style={{ animationDelay: "0.1s" }}
            >
              See exactly where you stand against every CS student at your
              university.
              <br />
              <br />
              <span className="text-primary">
                Live rankings. Real students. Updated live.
              </span>
            </p>

            <div
              className="flex flex-col gap-4 animate-fade-in"
              style={{ animationDelay: "0.2s" }}
            >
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
          <div
            className="hidden lg:block relative animate-fade-in"
            style={{ animationDelay: "0.3s" }}
          >
            <div className="bg-card rounded-xl border border-border overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background/40">
                <h3 className="text-base font-semibold text-foreground tracking-tight">
                  Built by Students
                </h3>
              </div>

              {/* Table Header */}
              <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
                <div className="col-span-1">#</div>
                <div className="col-span-5">Name</div>
                <div className="col-span-2 text-center">LinkedIn</div>
                <div
                  className="col-span-2 text-center"
                  style={{ marginLeft: "-20px" }}
                >
                  GitHub
                </div>
                <div
                  className="col-span-2 text-center"
                  style={{ marginLeft: "-20px" }}
                >
                  Portfolio
                </div>
              </div>

              {/* Table Body */}
              <div className="p-4 space-y-2">
                {teamMembers.map((member) => (
                  <div
                    key={member.rank}
                    className="group grid grid-cols-12 gap-4 px-4 py-3.5 rounded-xl bg-background/70 border border-border/40 transition-all duration-200"
                  >
                    {/* Rank Badge - Col 1 */}
                    <div className="col-span-1 flex items-center justify-center">
                      <div
                        className={`flex items-center justify-center w-7 h-7 rounded-lg font-bold text-sm ${
                          member.rank === 1
                            ? "bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30"
                            : member.rank === 2
                            ? "bg-slate-400/20 text-slate-300 ring-1 ring-slate-400/30"
                            : "bg-orange-600/20 text-orange-400 ring-1 ring-orange-600/30"
                        }`}
                      >
                        {member.rank}
                      </div>
                    </div>

                    {/* Name & Avatar - Col 2 */}
                    <div className="col-span-5 flex items-center gap-3 min-w-0">
                      <img
                        src={member.avatar}
                        alt={member.name}
                        className="w-8 h-8 rounded-full flex-shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[15px] text-foreground tracking-tight truncate">
                          {member.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {member.role}
                        </p>
                      </div>
                    </div>

                    {/* LinkedIn - Col 3 */}
                    <div className="col-span-2 flex items-center justify-center justify-self-center">
                      <a
                        href={member.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg hover:bg-primary/10 transition-colors"
                        aria-label={`${member.name} LinkedIn`}
                      >
                        <FaLinkedin className="w-5 h-5 text-[#0A66C2]" />
                      </a>
                    </div>

                    {/* GitHub - Col 4 */}
                    <div className="col-span-2 flex items-center justify-center justify-self-center">
                      <a
                        href={`https://github.com/${member.githubUsername}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg hover:bg-primary/10 transition-colors"
                        aria-label={`${member.name} GitHub`}
                      >
                        <FaGithub className="w-5 h-5 text-foreground" />
                      </a>
                    </div>

                    {/* Portfolio - Col 5 */}
                    <div className="col-span-2 flex items-center justify-center justify-self-center">
                      {member.portfolioUrl ? (
                        <a
                          href={member.portfolioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg hover:bg-primary/10 transition-colors"
                          aria-label={`${member.name} Portfolio`}
                        >
                          <ExternalLink className="w-5 h-5 text-primary" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </div>
                  </div>
                ))}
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
