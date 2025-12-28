import { ReactNode } from "react";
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

const SUPPORTED_UNIVERSITIES = [
  "University of Alberta",
  "University of Calgary",
  "University of Waterloo",
  "University of Toronto",
  "University of British Columbia",
];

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
};

const FLOW_SECTIONS: FlowSection[] = [
  {
    number: "01",
    icon: Trophy,
    title: "What LeetBoard is",
    description: (
      <>
        LeetBoard is a university-only LeetCode leaderboard and competition platform. It keeps the
        experience exclusive to students so you can benchmark progress against classmates, friends,
        and rival schools on a fair playing field.
      </>
    ),
  },
  {
    number: "02",
    icon: LogIn,
    title: "Step 1: Continue with Google",
    description: (
      <>Start with Google OAuth using a personal account-no university credentials required.</>
    ),
    details: [
      { text: "Sign in using Google OAuth with a personal account." },
      { text: "We use your Google session to start onboarding securely." },
    ],
  },
  {
    number: "03",
    icon: Mail,
    title: "Step 2: Verify your university email",
    details: [
      { text: "Enter your university email from a supported university." },
      {
        text: "We email you a 6-digit OTP. Enter it to confirm you are a student.",
      },
      {
        text: "After verification, the university email is locked so the community stays student-only.",
        icon: Lock,
        muted: true,
      },
    ],
  },
  {
    number: "04",
    icon: Code2,
    title: "Step 3: Link and verify LeetCode",
    subtitle: "Optional, but required for dashboard stats",
    details: [
      { text: "Enter your LeetCode username." },
      { text: "We generate a short verification code just for you." },
      {
        text: "Paste it into your LeetCode “About Me”, then click Verify so we can check it exists.",
      },
      {
        text: "Once verified, you can remove the code from your profile.",
        icon: Lock,
        muted: true,
      },
    ],
  },
  {
    number: "05",
    icon: LayoutDashboard,
    title: "Step 4: See your dashboard",
    details: [
      {
        text: "With LeetCode verified you unlock solved totals, a difficulty breakdown, streak tracking, yearly heatmap, recent accepted submissions, and badges.",
      },
      {
        text: "If LeetCode is not verified, the dashboard stays empty and shows a connect card.",
        icon: Lock,
        muted: true,
      },
    ],
  },
  {
    number: "06",
    icon: Trophy,
    title: "Step 5: Leaderboards",
    details: [
      {
        text: "The logged-in leaderboard shows every user with verified LeetCode so you can compare across schools or rooms.",
        icon: Eye,
      },
      {
        text: "The landing page public leaderboard lists only users who enabled public visibility.",
        icon: EyeOff,
        muted: true,
      },
    ],
  },
  {
    number: "07",
    icon: RefreshCw,
    title: "Step 6: Refresh behavior",
    details: [
      {
        text: "LeetBoard refreshes active users hourly in the backend.",
      },
      {
        text: "You can manually refresh your own dashboard, but there is a short cooldown to prevent abuse.",
        icon: RefreshCw,
        muted: true,
      },
    ],
  },
  {
    number: "08",
    icon: Users,
    title: "Step 7: Private rooms",
    details: [
      {
        text: "Rooms are invite-only-create one and share an invite code to get friends in.",
      },
      {
        text: "Room owners can regenerate invite codes and remove members whenever needed.",
      },
      {
        text: "Each room shows its own leaderboard, member heatmaps, and 7-day activity snapshot for internal competitions.",
      },
    ],
  },
  {
    number: "09",
    icon: GraduationCap,
    title: "Supported universities",
    subtitle: "More schools are being added regularly",
    customContent: (
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SUPPORTED_UNIVERSITIES.map((university) => (
          <li
            key={university}
            className="px-4 py-2 rounded-xl border border-border/70 text-sm text-foreground flex items-center gap-2 bg-card"
          >
            <CheckCircle2 className="w-4 h-4 text-primary" />
            {university}
          </li>
        ))}
      </ul>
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

  return (
    <AppLayout isLoggedIn={isLoggedIn} user={navUser}>
      <div className="px-4 py-12">
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-12">
          <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">inside look</p>
          <h1 className="text-3xl md:text-4xl font-bold">how it works</h1>
          <p className="text-muted-foreground">
            Follow the same flow students take-from sign in, to verification, to competing in rooms.
          </p>
        </div>

        <div className="max-w-4xl mx-auto space-y-8">
          {FLOW_SECTIONS.map(
            ({ number, icon: Icon, title, subtitle, description, details, customContent }) => (
              <section
                key={title}
                className="rounded-2xl border border-border/70 bg-card/90 p-6 md:p-8 space-y-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[0.6rem] uppercase tracking-[0.45em] text-muted-foreground">
                        step {number}
                      </p>
                      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
                      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
                    </div>
                  </div>
                  <span className="text-3xl font-black text-primary/20">{number}</span>
                </div>

                {description && (
                  <p className="text-muted-foreground leading-relaxed">{description}</p>
                )}

                {details && (
                  <div className="space-y-3">
                    {details.map((detail, index) => {
                      const DetailIcon = detail.icon ?? CheckCircle2;
                      const iconClasses = detail.muted
                        ? "text-muted-foreground"
                        : "text-primary";
                      const textClasses = detail.muted
                        ? "text-muted-foreground"
                        : "text-foreground";

                      return (
                        <div
                          key={`${title}-${index}`}
                          className="flex items-start gap-3 leading-relaxed text-sm sm:text-base"
                        >
                          <DetailIcon className={`w-5 h-5 mt-0.5 ${iconClasses}`} />
                          <p className={textClasses}>{detail.text}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {customContent}
              </section>
            )
          )}

          {!isLoggedIn && (
            <div className="text-center pt-4">
              <Button size="lg" onClick={handleGetStarted}>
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
