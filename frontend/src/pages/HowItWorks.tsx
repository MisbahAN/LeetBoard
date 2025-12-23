import { useNavigate } from "react-router-dom";
import {
  LogIn,
  Mail,
  Code2,
  LayoutDashboard,
  Trophy,
  RefreshCw,
  Users,
  GraduationCap,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import AppLayout from "@/components/layout/AppLayout";

// Mock user for logged-in state - in real app would check auth
const mockUser = {
  displayName: "Alex Chen",
  firstName: "Alex",
  lastName: "Chen",
  avatarUrl: null,
};

// Check if user is logged in (mock for now)
const isLoggedIn = true;

const SUPPORTED_UNIVERSITIES = [
  "University of Alberta",
  "University of Calgary",
  "University of Waterloo",
  "University of Toronto",
  "University of British Columbia",
  "York University",
  "Simon Fraser University",
  "University of Ottawa",
];

const HowItWorks = () => {
  const navigate = useNavigate();

  const content = (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-12">
      {/* Page Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-2">how it works</h1>
        <p className="text-muted-foreground">
          everything you need to know about LeetBoard
        </p>
      </div>

      {/* What LeetBoard is */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">What LeetBoard is</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6">
          <p className="text-foreground">
            LeetBoard is a university-only LeetCode leaderboard and competition platform.
          </p>
        </div>
      </section>

      {/* Step 1: Sign in */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <LogIn className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Step 1: Sign in</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6">
          <p className="text-foreground">
            You sign in with Google using a personal account.
          </p>
        </div>
      </section>

      {/* Step 2: Verify your university email */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Mail className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Step 2: Verify your university email</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              You enter a university email from a supported university.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              We send a 6-digit OTP to that email.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-muted-foreground">
              After verification, the university email is locked and cannot be changed.
            </p>
          </div>
        </div>
      </section>

      {/* Step 3: Link and verify LeetCode */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Code2 className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Step 3: Link and verify LeetCode</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Optional, but required for dashboard stats
        </p>
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              You enter your LeetCode username.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              We generate a short verification code.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              You paste it into your LeetCode profile "About Me".
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              When you click Verify, the backend checks for that code.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              After verification, you can remove the code from your profile.
            </p>
          </div>
        </div>
      </section>

      {/* Your dashboard */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <LayoutDashboard className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Your dashboard</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              After LeetCode is verified, your dashboard shows solved totals, difficulty breakdown, streaks, a yearly heatmap, recent accepted submissions, and badges.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <Code2 className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-muted-foreground">
              If LeetCode is not verified, your dashboard remains empty and shows a connect card.
            </p>
          </div>
        </div>
      </section>

      {/* Leaderboards */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Leaderboards</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Eye className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              The logged-in leaderboard includes only users with verified LeetCode.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <EyeOff className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-muted-foreground">
              The landing page public leaderboard includes only users who enabled public visibility.
            </p>
          </div>
        </div>
      </section>

      {/* Refresh behavior */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <RefreshCw className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Refresh behavior</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              LeetBoard refreshes active users hourly in the backend.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <RefreshCw className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-muted-foreground">
              You can manually refresh your own dashboard, but it has a cooldown to prevent abuse.
            </p>
          </div>
        </div>
      </section>

      {/* Private rooms */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Users className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Private rooms</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              Rooms are invite-only.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              You can create rooms and share an invite code.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              Room owners can regenerate invite codes and remove members.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-foreground">
              Rooms show a room leaderboard, member heatmaps, and last 7 days activity.
            </p>
          </div>
        </div>
      </section>

      {/* Supported universities */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Supported universities</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-6">
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SUPPORTED_UNIVERSITIES.map((university) => (
              <li key={university} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-foreground">{university}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CTA */}
      {!isLoggedIn && (
        <div className="text-center pt-8">
          <Button size="lg" onClick={() => navigate("/auth/callback")}>
            Get Started
          </Button>
        </div>
      )}
    </div>
  );

  if (isLoggedIn) {
    return <AppLayout isLoggedIn user={mockUser}>{content}</AppLayout>;
  }

  return (
    <div className="min-h-screen bg-background pt-24">
      {content}
    </div>
  );
};

export default HowItWorks;
