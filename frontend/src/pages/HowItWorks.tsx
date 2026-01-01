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
  groupLabel?: string; // New: section grouping
};

const FLOW_SECTIONS: FlowSection[] = [
  {
    number: "01",
    icon: Trophy,
    title: "What LeetBoard is",
    groupLabel: "Overview",
    description: (
      <>
        LeetBoard is a university-only LeetCode leaderboard. Benchmark against classmates and rival schools on a fair, student-verified platform.
      </>
    ),
  },
  {
    number: "02",
    icon: LogIn,
    title: "Continue with Google",
    groupLabel: "Onboarding",
    description: <>Sign in with Google OAuth using a personal account.</>,
    details: [
      { text: "Your Google session starts onboarding securely." },
    ],
  },
  {
    number: "03",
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
    number: "04",
    icon: Code2,
    title: "Link and verify LeetCode",
    groupLabel: "Unlocking Data",
    subtitle: "Optional, but required for dashboard stats",
    details: [
      { text: "Enter your LeetCode username." },
      { text: "Copy the generated verification code into your LeetCode 'About Me' section." },
      { text: "Click Verify. Once confirmed, remove the code from your profile.", icon: Lock, muted: true },
    ],
  },
  {
    number: "05",
    icon: LayoutDashboard,
    title: "View your dashboard",
    details: [
      { text: "With LeetCode verified, unlock solved totals, difficulty breakdown, streak tracking, yearly heatmap, recent submissions, and badges." },
      { text: "Without verification, the dashboard shows a connect prompt.", icon: Lock, muted: true },
    ],
  },
  {
    number: "06",
    icon: Trophy,
    title: "Leaderboards",
    groupLabel: "Competition",
    details: [
      { text: "The logged-in leaderboard shows every verified user across schools and rooms.", icon: Eye },
      { text: "The public landing page leaderboard shows only users with public visibility enabled.", icon: EyeOff, muted: true },
    ],
  },
  {
    number: "07",
    icon: Users,
    title: "Private rooms",
    details: [
      { text: "Create invite-only rooms and share a code with friends." },
      { text: "Room owners can regenerate codes and manage members." },
      { text: "Each room has its own leaderboard, heatmaps, and 7-day activity snapshot." },
    ],
  },
  {
    number: "08",
    icon: RefreshCw,
    title: "Refresh behavior",
    groupLabel: "Platform Behavior",
    details: [
      { text: "LeetBoard auto-refreshes active users hourly." },
      { text: "Manual refresh available with a short cooldown.", icon: RefreshCw, muted: true },
    ],
  },
  {
    number: "09",
    icon: GraduationCap,
    title: "Supported universities",
    subtitle: "More schools are being added regularly",
    customContent: (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SUPPORTED_UNIVERSITIES.map((university) => (
          <div
            key={university.name}
            className="flex items-center gap-3 p-3 rounded-xl border border-border/40 bg-card/30 hover:bg-card/50 hover:border-border/60 transition-all"
          >
            {/* Logo */}
            <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-white/5 flex items-center justify-center">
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
    ),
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
            The student journey from sign-in to competition.
          </p>
        </div>

        {/* Flow sections */}
        <div className="max-w-4xl mx-auto space-y-6">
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

          {/* CTA */}
          {!isLoggedIn && (
            <div className="text-center pt-16 pb-4 space-y-4">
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
      </div>
    </AppLayout>
  );
};

export default HowItWorks;
