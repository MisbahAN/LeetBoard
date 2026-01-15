import { ReactNode, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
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
import { useAuth } from "@/contexts/AuthContext";
import { SUPPORTED_UNIVERSITIES } from "@/config/universities";

type DetailItem = {
  text: ReactNode;
  icon?: LucideIcon;
  muted?: boolean;
};

type FlowSection = {
  number: string;
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  description?: ReactNode;
  details?: DetailItem[];
  customContent?: ReactNode;
  groupLabel?: string;
};

type FeatureSection = {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  details: DetailItem[];
};

const FLOW_SECTIONS: FlowSection[] = [
  {
    number: "01",
    icon: LogIn,
    title: "Continue with Google",
    description: <>Sign in with Google OAuth using a personal account.</>,
    details: [
      { text: "Your Google session starts onboarding securely." },
    ],
  },
  {
    number: "02",
    icon: Mail,
    title: "Verify your university email",
    details: [
      { text: "Enter your .edu email from a supported university." },
      { text: "Confirm with a 6-digit OTP sent to your inbox." },
      {
        text: "After verification, your email is locked to keep the community student-only.",
        icon: Lock,
        muted: true,
      },
    ],
  },
  {
    number: "03",
    icon: Code2,
    title: "Verify your LeetCode profile",
    subtitle: "Required to access your dashboard",
    details: [
      { text: "Enter your LeetCode username." },
      { text: "Copy the generated verification code into your LeetCode 'About Me' section." },
      { text: "Click Verify. Once confirmed, you can remove the code from your profile.", icon: Lock, muted: true },
      { text: "LeetCode verification is mandatory to unlock your personal dashboard with stats, heatmaps, and streaks.", icon: CheckCircle2, muted: true },
    ],
  },
  {
    number: "04",
    icon: LayoutDashboard,
    title: "Access your dashboard",
    details: [
      { text: "View your solved problem counts (total, easy, medium, hard)." },
      { text: "Track your current and longest streaks with a submission heatmap." },
      { text: "See your recent submissions and earned badges." },
      { text: "Manually refresh your data with a 60-second cooldown between refreshes." },
    ],
  },
];

const FEATURE_SECTIONS: FeatureSection[] = [
  {
    icon: Trophy,
    title: "Compete on leaderboards",
    description: (
      <>Global leaderboards show every verified student across universities. Sort by current streak, total solved, solved this month, or longest streak. Filter by university to compete within your school.</>
    ),
    details: [
      { text: "Global leaderboard shows every verified student across universities." },
      { text: "Sort by current streak, total solved, solved this month, or longest streak." },
      { text: "Filter by university to compete within your school." },
      { text: "Toggle your LeetCode username visibility in Settings—keep it private to show 'Hidden Profile' instead.", icon: Eye },
    ],
  },
  {
    icon: Users,
    title: "University standings",
    description: (
      <>View aggregate statistics for every university and see which schools dominate. Check university-level records and compare your school's performance against rivals.</>
    ),
    details: [
      { text: "View aggregate statistics for every university on the platform." },
      { text: "See which schools dominate by total problems solved, monthly activity, or average per student." },
      { text: "Check university-level records: longest streak champion, current streak leader, and top problem solver." },
      { text: "Compare your school's performance against rival universities." },
    ],
  },
  {
    icon: Users,
    title: "Private rooms (Coming soon)",
    description: (
      <>Create invite-only groups to grind with friends. Room owners manage members while everyone enjoys their own leaderboard and activity snapshot.</>
    ),
    details: [
      { text: "Create invite-only groups and share codes with friends." },
      { text: "Room owners manage members and regenerate invite codes." },
      { text: "Each room will have its own leaderboard, member heatmaps, and 7-day activity snapshot." },
    ],
  },
  {
    icon: RefreshCw,
    title: "Data sync and refresh",
    description: (
      <>Your data stays fresh with automatic hourly syncing. Need an update? Manual refresh works anytime with a 60-second cooldown to prevent abuse.</>
    ),
    details: [
      { text: "LeetBoard automatically syncs your LeetCode data hourly for active users." },
      { text: "Manually refresh your dashboard anytime with a 60-second cooldown between refreshes." },
      { text: "After refresh, your leaderboard rank and stats update within seconds." },
      { text: "Last synced timestamp is displayed on your dashboard for reference.", icon: RefreshCw, muted: true },
    ],
  },
];

const getNameParts = (displayName?: string | null) => {
  if (!displayName) {
    return { firstName: "LeetBoard", lastName: "User" };
  }

  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: parts[0] };
  }

  return { firstName: parts[0], lastName: parts[parts.length - 1] };
};

const HowItWorks = () => {
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const isLoggedIn = !!user;
  const rawDisplayName = userProfile?.displayName || user?.displayName || "";
  const { firstName, lastName } = getNameParts(rawDisplayName);

  const navUser = isLoggedIn
    ? {
        displayName: rawDisplayName || `${firstName} ${lastName}`.trim(),
        firstName,
        lastName,
        leetcodeAvatar: userProfile?.leetcodeAvatar ?? null,
        googleAvatar: userProfile?.photoURL ?? user?.photoURL ?? null,
      }
    : undefined;

  const handleGetStarted = () => {
    navigate("/auth/callback");
  };

  // Intersection observer for active step tracking
  const [activeStep, setActiveStep] = useState<string | null>(null);
  const sectionRefs = useRef<{ [key: string]: HTMLElement | null }>({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio > 0.5) {
            setActiveStep(entry.target.getAttribute("data-step") || null);
          }
        });
      },
      { threshold: [0.5], rootMargin: "-20% 0px -20% 0px" }
    );

    Object.values(sectionRefs.current).forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <AppLayout isLoggedIn={isLoggedIn} user={navUser}>
      <div className="px-4 py-12">
        {/* Header */}
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-16">
          <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground/80">inside look</p>
          <h1 className="text-3xl md:text-4xl font-bold">how it works</h1>
          <p className="text-muted-foreground leading-relaxed">
            Get started with LeetBoard and unlock competitive features.
          </p>
        </div>

        {/* SECTION A: Getting Started (Sequential Steps) */}
        <div className="max-w-4xl mx-auto space-y-6 mb-20">
          <div className="mb-8">
            <p className="text-sm uppercase tracking-[0.15em] font-semibold text-primary mb-2">Getting Started</p>
            <h2 className="text-2xl font-bold">4 simple steps to get started</h2>
            <p className="text-muted-foreground mt-2">Complete these steps to verify your account and unlock LeetBoard's features.</p>
          </div>

        {/* Onboarding steps */}
        <div className="space-y-6">
          {FLOW_SECTIONS.map(
            ({ number, icon: Icon, title, subtitle, description, details, customContent, groupLabel }, index) => {
              const isActive = activeStep === number;
              const showGroupLabel = groupLabel && (index === 0 || FLOW_SECTIONS[index - 1]?.groupLabel !== groupLabel);

              return (
                <div key={title}>
                  {/* Group label */}
                  {showGroupLabel && (
                    <div className="mb-6 mt-12 first:mt-0">
                      <p className="text-[0.65rem] uppercase tracking-[0.3em] text-muted-foreground/70 font-medium">
                        {groupLabel}
                      </p>
                    </div>
                  )}

                  {/* Card */}
                  <section
                    ref={(el) => (sectionRefs.current[number] = el)}
                    data-step={number}
                    className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 md:p-7 space-y-4 shadow-sm transition-all duration-500"
                    style={{
                      boxShadow: isActive
                        ? '0 4px 20px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.03)'
                        : '0 2px 10px rgba(0, 0, 0, 0.08)',
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <p
                            className="text-[0.6rem] uppercase tracking-[0.4em] transition-opacity duration-300"
                            style={{ opacity: isActive ? 0.9 : 0.5 }}
                          >
                            <span className="text-muted-foreground">step </span>
                            <span className="text-primary font-semibold">{number}</span>
                          </p>
                          <h2 className="text-lg md:text-xl font-semibold text-foreground mt-0.5">{title}</h2>
                          {subtitle && <p className="text-xs md:text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
                        </div>
                      </div>
                      <span
                        className="text-3xl font-black transition-opacity duration-300"
                        style={{
                          opacity: isActive ? 0.25 : 0.12,
                          color: 'hsl(var(--primary))',
                        }}
                      >
                        {number}
                      </span>
                    </div>

                    {description && (
                      <p className="text-muted-foreground leading-relaxed text-sm md:text-base">{description}</p>
                    )}

                    {details && (
                      <div className="space-y-2.5">
                        {details.map((detail, idx) => {
                          const DetailIcon = detail.icon ?? CheckCircle2;
                          const iconClasses = detail.muted ? "text-muted-foreground/60" : "text-primary";
                          const textClasses = detail.muted ? "text-muted-foreground/80" : "text-foreground/90";

                          return (
                            <div
                              key={`${title}-${idx}`}
                              className="flex items-start gap-3 leading-relaxed text-sm"
                            >
                              <DetailIcon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${iconClasses}`} />
                              <p className={textClasses}>{detail.text}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {customContent}
                  </section>
                </div>
              );
            }
          )}
        </div>
        </div>

        {/* SECTION B: Platform Features (Independent Capabilities) */}
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <p className="text-sm uppercase tracking-[0.15em] font-semibold text-primary mb-2">Platform Features</p>
            <h2 className="text-2xl font-bold">Powerful tools to compete</h2>
            <p className="text-muted-foreground mt-2">Access these features once you complete onboarding. Use them in any order.</p>
          </div>

          {/* Features grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FEATURE_SECTIONS.map((feature, index) => {
              const { icon: Icon, title, description, details } = feature;
              return (
                <div
                  key={title}
                  className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 md:p-7 space-y-4 shadow-sm hover:shadow-md hover:border-primary/30 transition-all duration-300"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
                    </div>
                  </div>

                  {description && (
                    <p className="text-muted-foreground leading-relaxed text-sm">{description}</p>
                  )}

                  {details && (
                    <div className="space-y-2">
                      {details.map((detail, idx) => {
                        const DetailIcon = detail.icon ?? CheckCircle2;
                        const iconClasses = detail.muted ? "text-muted-foreground/60" : "text-primary";
                        const textClasses = detail.muted ? "text-muted-foreground/80" : "text-foreground/90";

                        return (
                          <div
                            key={`${title}-${idx}`}
                            className="flex items-start gap-3 leading-relaxed text-sm"
                          >
                            <DetailIcon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${iconClasses}`} />
                            <p className={textClasses}>{detail.text}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Supported Universities */}
        <div className="max-w-4xl mx-auto mt-20">
          <div className="mb-8">
            <h2 className="text-2xl font-bold">Supported universities</h2>
            <p className="text-muted-foreground mt-2">More schools are being added regularly.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SUPPORTED_UNIVERSITIES.map((university) => (
              <div
                key={university.name}
                className="flex items-center gap-3 p-3 rounded-xl border border-border/40 bg-card/30 hover:bg-card/50 hover:border-border/60 transition-all"
              >
                {/* Logo */}
                <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center">
                  <img
                    src={university.logo}
                    alt=""
                    className="w-full h-full object-contain"
                    loading="lazy"
                  />
                </div>

                {/* Name */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground leading-tight">
                    {university.name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        {!isLoggedIn && (
          <div className="max-w-4xl mx-auto text-center pt-20 pb-4 space-y-4">
            <p className="text-sm text-muted-foreground/80 max-w-md mx-auto">
              Join verified students competing across universities.
            </p>
            <Button
              size="lg"
              onClick={handleGetStarted}
              className="shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-shadow"
            >
              Get started
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default HowItWorks;
