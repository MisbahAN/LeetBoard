import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const HeroSection = () => {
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

  return (
    <section className="min-h-screen flex flex-col items-center justify-center px-4 pt-24 pb-16">
      <div className="max-w-3xl mx-auto text-center">
        <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
          built by students
          <br />
          <span className="text-primary">for students</span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto animate-fade-in" style={{ animationDelay: "0.1s" }}>
          LeetBoard tracks LeetCode progress for verified university students,
          with a global leaderboard, streaks, heatmaps, and private rooms.
        </p>

        <div className="flex flex-col items-center gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
          <Button
            variant="cta"
            size="lg"
            className="rounded-full gap-3"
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

          <p className="text-sm text-muted-foreground max-w-md">
            Use a personal Google account. You will verify your university email after signing in.
          </p>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
