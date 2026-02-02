import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, ExternalLink, Flame, Trophy, Code2, Star, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import SubmissionHeatmap from "@/components/dashboard/SubmissionHeatmap";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { useCountUp } from "@/hooks/useCountUp";

// Types for Firestore data
type FirestoreTimestamp =
  | { seconds: number; nanoseconds: number }
  | { _seconds: number; _nanoseconds: number };

interface UserProfile {
  username: string;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  ranking: number;
  reputation: number;
  activeBadgeId?: string;
  recentSubmissions?: Array<{
    title: string;
    titleSlug: string;
    timestamp: string;
  }>;
  lastSyncedAt?: FirestoreTimestamp;
}

interface UserCalendar {
  username: string;
  year: number;
  submissionCalendar: Record<string, number>;
  streak: {
    currentStreak: number;
    longestStreak: number;
  };
  totalActiveDays?: number; // Total active days across ALL years from LeetCode
  lastSyncedAt?: FirestoreTimestamp;
}

interface UserBadge {
  username: string;
  badges: Array<{
    id: string;
    name: string;
    icon: string;
    creationDate?: string;
    category?: string;
  }>;
  lastSyncedAt?: FirestoreTimestamp;
}

interface LeaderboardData {
  longestStreak: number;
  currentStreak?: number;
}

const formatTimeAgo = (date: Date) => {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
};

const formatTimestamp = (timestamp: string | number) => {
  // Handle different timestamp formats
  let date: Date;

  if (typeof timestamp === 'number') {
    // Unix timestamp - check if in seconds or milliseconds
    // If less than a reasonable millisecond timestamp (year 2000), assume seconds
    date = timestamp < 10000000000 ? new Date(timestamp * 1000) : new Date(timestamp);
  } else {
    // String timestamp
    const parsed = parseInt(timestamp);
    if (!isNaN(parsed)) {
      // Numeric string - treat as unix timestamp
      date = parsed < 10000000000 ? new Date(parsed * 1000) : new Date(parsed);
    } else {
      // ISO date string or other format
      date = new Date(timestamp);
    }
  }

  // Check if date is valid
  if (isNaN(date.getTime())) {
    return "Invalid Date";
  }

  const now = new Date();

  // Check if the submission is from today (same calendar day)
  const isToday = now.toDateString() === date.toDateString();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const getTimestampSeconds = (timestamp?: FirestoreTimestamp) => {
  if (!timestamp) return null;
  if ("seconds" in timestamp && typeof timestamp.seconds === "number") {
    return timestamp.seconds;
  }
  if ("_seconds" in timestamp && typeof timestamp._seconds === "number") {
    return timestamp._seconds;
  }
  return null;
};

const isFunctionsError = (
  error: unknown
): error is { code?: string; message?: string } => {
  if (!error || typeof error !== "object") return false;
  return "code" in error || "message" in error;
};

// Timeout helper to protect against hanging API calls
const withTimeout = <T,>(promise: Promise<T>, timeoutMs: number): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Request timeout")), timeoutMs)
    )
  ]);
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<UserProfile | null>(null);
  const [calendarData, setCalendarData] = useState<UserCalendar | null>(null);
  const [badgesData, setBadgesData] = useState<UserBadge | null>(null);
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedHeatmapYear, setSelectedHeatmapYear] = useState<number>(new Date().getFullYear());
  const [availableYears, setAvailableYears] = useState<number[]>([new Date().getFullYear()]);
  const [cooldownEndTime, setCooldownEndTime] = useState<number | null>(null);
  const [countdownDisplay, setCountdownDisplay] = useState<number>(0); // Countdown timer display
  const [showAllBadges, setShowAllBadges] = useState(false); // Toggle for badges view

  const currentYear = new Date().getFullYear();
  const isVerified = userProfile?.leetcodeVerified || false;
  const leetcodeUsername = userProfile?.leetcodeUsername;

  // Count-up animations for stats
  const animatedTotalSolved = useCountUp({
    end: profileData?.totalSolved || 0,
    duration: 1200,
    delay: 0,
    enabled: !loading && !!profileData
  });

  const animatedEasySolved = useCountUp({
    end: profileData?.easySolved || 0,
    duration: 1000,
    delay: 100,
    enabled: !loading && !!profileData
  });

  const animatedMediumSolved = useCountUp({
    end: profileData?.mediumSolved || 0,
    duration: 1000,
    delay: 200,
    enabled: !loading && !!profileData
  });

  const animatedHardSolved = useCountUp({
    end: profileData?.hardSolved || 0,
    duration: 1000,
    delay: 300,
    enabled: !loading && !!profileData
  });

  // Total active days comes directly from LeetCode API (across ALL years)
  const totalActiveDaysAllYears = calendarData?.totalActiveDays ?? 0;

  // Calculate active days for current year only
  // Note: submissionCalendar keys are Unix timestamps (seconds since epoch)
  const activeDaysThisYear = calendarData?.submissionCalendar
    ? Object.entries(calendarData.submissionCalendar)
        .filter(([timestampStr, count]) => {
          // Convert Unix timestamp (seconds) to milliseconds
          const timestamp = parseInt(timestampStr) * 1000;
          const date = new Date(timestamp);
          const year = date.getFullYear();
          return year === currentYear && count > 0;
        })
        .length
    : 0;

  // Count-up animations for quick stats bar
  const animatedTotalActiveDays = useCountUp({
    end: totalActiveDaysAllYears,
    duration: 1500,
    delay: 400,
    enabled: !loading && !!calendarData
  });

  const animatedActiveDaysThisYear = useCountUp({
    end: activeDaysThisYear,
    duration: 1500,
    delay: 500,
    enabled: !loading && !!calendarData
  });

  // Load cooldown from localStorage on mount and manage countdown timer
  useEffect(() => {
    const savedCooldown = localStorage.getItem('dashboardCooldown');
    if (savedCooldown) {
      const cooldownEnd = parseInt(savedCooldown);
      if (Date.now() < cooldownEnd) {
        setCooldownEndTime(cooldownEnd);
        const remainingSeconds = Math.ceil((cooldownEnd - Date.now()) / 1000);
        setCountdownDisplay(remainingSeconds);
      } else {
        localStorage.removeItem('dashboardCooldown');
      }
    }

    // Update countdown display every second
    const interval = setInterval(() => {
      const savedCooldown = localStorage.getItem('dashboardCooldown');
      if (savedCooldown) {
        const cooldownEnd = parseInt(savedCooldown);
        const now = Date.now();
        if (now >= cooldownEnd) {
          setCooldownEndTime(null);
          setCountdownDisplay(0);
          localStorage.removeItem('dashboardCooldown');
        } else {
          // Update only the countdown display without re-rendering the whole component
          const remainingSeconds = Math.ceil((cooldownEnd - now) / 1000);
          setCountdownDisplay(remainingSeconds);
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Fetch dashboard data via Cloud Function
  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!userProfile) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const getDashboard = httpsCallable(functions, "getDashboardData");
        // Add 15 second timeout to prevent dashboard from hanging
        const result = await withTimeout(getDashboard({ year: currentYear }), 15000);
        const data = result.data as {
          profile: UserProfile | null;
          calendar: UserCalendar | null;
          badges: UserBadge | null;
          leaderboard: LeaderboardData | null;
        };

        setProfileData(data.profile);
        setCalendarData(data.calendar);
        setBadgesData(data.badges);
        setLeaderboardData(data.leaderboard);

        // Extract available years from calendar data
        // First try to use activeYears array if available
        if (data.calendar?.activeYears && Array.isArray(data.calendar.activeYears)) {
          setAvailableYears(data.calendar.activeYears.sort((a, b) => b - a));
        } else if (data.calendar?.submissionCalendar) {
          // Fallback: extract years from submission calendar
          const years = new Set<number>();
          Object.keys(data.calendar.submissionCalendar).forEach((key) => {
            let date: Date;
            if (/^\d{10}$/.test(key)) {
              date = new Date(parseInt(key, 10) * 1000);
            } else if (/^\d{13}$/.test(key)) {
              date = new Date(parseInt(key, 10));
            } else {
              date = new Date(key);
            }
            if (!isNaN(date.getTime())) {
              years.add(date.getFullYear());
            }
          });
          setAvailableYears(Array.from(years).sort((a, b) => b - a));
        }
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        // Handle timeout specifically
        if (error instanceof Error && error.message === "Request timeout") {
          // Silently fail for now - user will see loading state
          // In production, could show a toast notification
        }
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [userProfile, currentYear]);

  // Add redirect for unverified users (safety check for edge cases)
  useEffect(() => {
    if (!loading && userProfile && !userProfile.leetcodeVerified) {
      navigate("/onboarding", { replace: true });
    }
  }, [loading, userProfile, navigate]);

  const handleRefresh = async () => {
    if (!leetcodeUsername) return;

    setIsRefreshing(true);
    setRefreshError(null);

    try {
      const ingestFunction = httpsCallable(functions, "ingestLeetCodeProfile");
      await ingestFunction({ username: leetcodeUsername, year: currentYear });

      // Set 1-minute cooldown after successful ingest (this is what fetches fresh LeetCode data)
      const cooldownEnd = Date.now() + 60000; // 60 seconds
      setCooldownEndTime(cooldownEnd);
      localStorage.setItem('dashboardCooldown', cooldownEnd.toString());

      // Re-fetch data after successful sync via Cloud Function
      const getDashboard = httpsCallable(functions, "getDashboardData");
      // Add 15 second timeout to prevent hanging
      const result = await withTimeout(getDashboard({ year: currentYear }), 15000);
      const data = result.data as {
        profile: UserProfile | null;
        calendar: UserCalendar | null;
        badges: UserBadge | null;
        leaderboard: LeaderboardData | null;
      };

      setProfileData(data.profile);
      setCalendarData(data.calendar);
      setBadgesData(data.badges);
      setLeaderboardData(data.leaderboard);
    } catch (error: unknown) {
      console.error("Error refreshing data:", error);

      // Handle timeout specifically
      if (error instanceof Error && error.message === "Request timeout") {
        setRefreshError("Dashboard took too long to load. Please refresh the page.");
      } else {
        const code = isFunctionsError(error) ? error.code : undefined;
        const message = isFunctionsError(error) ? error.message : undefined;

        if (code === "functions/resource-exhausted") {
          setRefreshError(message || "Rate limit hit. Try again later.");
        } else if (code === "functions/unauthenticated") {
          setRefreshError("Sign in again");
        } else if (code === "functions/permission-denied") {
          setRefreshError("Verify your account first");
        } else {
          setRefreshError("Couldn't refresh. Try again.");
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  // Fetch calendar data for a specific year
  const fetchCalendarForYear = async (year: number) => {
    if (!userProfile) return;

    try {
      const getDashboard = httpsCallable(functions, "getDashboardData");
      // Add 15 second timeout to prevent hanging
      const result = await withTimeout(getDashboard({ year }), 15000);
      const data = result.data as {
        profile: UserProfile | null;
        calendar: UserCalendar | null;
        badges: UserBadge | null;
      };

      // Only update calendar data for the selected year
      // Profile, badges, and recent submissions always reflect current year
      if (data.calendar) {
        setCalendarData(data.calendar);
      }
    } catch (error) {
      console.error("Error fetching calendar for year:", error);
      if (error instanceof Error && error.message === "Request timeout") {
        // Timeout occurred - user will see a loading state
      }
    }
  };

  // Handle year change from heatmap
  const handleYearChange = async (year: number) => {
    setSelectedHeatmapYear(year);
    await fetchCalendarForYear(year);
  };

  // Generate display name and initials from user profile
  // userProfile has: fullName, firstName, lastName (from saveProfileInfo)
  // user (Firebase Auth) has: displayName, photoURL
  const displayName = userProfile?.fullName ||
                      userProfile?.displayName ||
                      user?.displayName ||
                      "User";
  const firstName = userProfile?.firstName || displayName.split(" ")[0] || "User";
  const lastName = userProfile?.lastName || (displayName.split(" ").length > 1 ? displayName.split(" ").slice(-1)[0] : "");

  const initials = firstName && lastName
    ? `${firstName[0]}${lastName[0]}`.toUpperCase()
    : displayName.substring(0, 2).toUpperCase();

  // Prepare user data for AppLayout (always provide a valid object)
  // Priority: LeetCode avatar from API > LeetCode avatar from Firestore > Google photo > null
  const layoutUser = {
    displayName: displayName,
    firstName: firstName,
    lastName: lastName,
    leetcodeAvatar: profileData?.avatar || userProfile?.leetcodeAvatar || null,
    googleAvatar: userProfile?.photoURL || user?.photoURL || null,
  };
  const lastSyncedSeconds = getTimestampSeconds(profileData?.lastSyncedAt);

  // Show loading state
  if (loading) {
    return (
      <AppLayout isLoggedIn user={layoutUser}>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading your stats...</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout isLoggedIn user={layoutUser}>
      {/* User Info Header */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Avatar - Priority: LeetCode > Google > Initials */}
            {layoutUser.leetcodeAvatar || layoutUser.googleAvatar ? (
              <img
                src={layoutUser.leetcodeAvatar || layoutUser.googleAvatar || ''}
                alt={displayName}
                className="w-12 h-12 rounded-full"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-lg font-semibold text-primary">
                {initials}
              </div>
            )}

            {/* Info */}
            <div>
              <h1 className="text-lg font-semibold">{displayName}</h1>
              <p className="text-sm text-muted-foreground">{userProfile?.university || "University"}</p>
              {isVerified && leetcodeUsername && (
                <a
                  href={`https://leetcode.com/${leetcodeUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline inline-flex items-center gap-1"
                >
                  @{leetcodeUsername}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Refresh - only show when verified */}
          {isVerified && profileData && (
            <div className="text-right">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleRefresh}
                disabled={isRefreshing || (cooldownEndTime !== null && Date.now() < cooldownEndTime)}
              >
                <RefreshCw
                  className={`w-5 h-5 ${isRefreshing ? "animate-spin" : ""}`}
                />
              </Button>
              {cooldownEndTime && countdownDisplay > 0 ? (
                <p className="text-xs text-muted-foreground mt-1">
                  Refresh in {countdownDisplay}s
                </p>
              ) : lastSyncedSeconds !== null ? (
                <p className="text-xs text-muted-foreground mt-1">
                  {formatTimeAgo(new Date(lastSyncedSeconds * 1000))}
                </p>
              ) : null}
              {refreshError && (
                <p className="text-xs text-destructive mt-1">{refreshError}</p>
              )}
            </div>
          )}
        </div>
      </div>


      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className="space-y-6">

          {/* Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Solved Card with Difficulty Progress */}
            <div className="relative bg-card rounded-xl border border-border p-5 transition-all duration-200 hover:scale-[1.02] hover:shadow-lg hover:shadow-primary/10 hover:border-primary/30">
              <h2 className="text-sm text-muted-foreground mb-3">solved</h2>
              <div className="flex items-start justify-between mb-4">
                <span className="text-4xl font-bold">{animatedTotalSolved}</span>
                <div className="flex gap-3">
                  <div className="flex flex-col items-center gap-1">
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-easy/20 text-easy min-w-[3rem] text-center">
                      {animatedEasySolved}
                    </span>
                    <span className="text-xs text-muted-foreground">easy</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-medium/20 text-medium min-w-[3rem] text-center">
                      {animatedMediumSolved}
                    </span>
                    <span className="text-xs text-muted-foreground">medium</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-hard/20 text-hard min-w-[3rem] text-center">
                      {animatedHardSolved}
                    </span>
                    <span className="text-xs text-muted-foreground">hard</span>
                  </div>
                </div>
              </div>

              {/* Difficulty Progress Bars */}
              {profileData && (
                <div className="space-y-2 pt-3 border-t border-border/50">
                  {/* Easy Progress */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-easy font-medium uppercase tracking-wide">Easy</span>
                      <span className="text-[10px] text-muted-foreground">
                        {profileData.easySolved || 0} / {profileData.totalQuestions ?
                          Math.floor(profileData.totalQuestions * 0.36) : 827}
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-easy to-easy/80 rounded-full transition-all duration-1000 ease-out"
                        style={{
                          width: `${Math.min((profileData.easySolved || 0) / 827 * 100, 100)}%`
                        }}
                      />
                    </div>
                  </div>

                  {/* Medium Progress */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-medium font-medium uppercase tracking-wide">Medium</span>
                      <span className="text-[10px] text-muted-foreground">
                        {profileData.mediumSolved || 0} / {profileData.totalQuestions ?
                          Math.floor(profileData.totalQuestions * 0.47) : 1728}
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-medium to-medium/80 rounded-full transition-all duration-1000 ease-out"
                        style={{
                          width: `${Math.min((profileData.mediumSolved || 0) / 1728 * 100, 100)}%`,
                          transitionDelay: '100ms'
                        }}
                      />
                    </div>
                  </div>

                  {/* Hard Progress */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-hard font-medium uppercase tracking-wide">Hard</span>
                      <span className="text-[10px] text-muted-foreground">
                        {profileData.hardSolved || 0} / {profileData.totalQuestions ?
                          Math.floor(profileData.totalQuestions * 0.17) : 739}
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-hard to-hard/80 rounded-full transition-all duration-1000 ease-out"
                        style={{
                          width: `${Math.min((profileData.hardSolved || 0) / 739 * 100, 100)}%`,
                          transitionDelay: '200ms'
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Badges Card - Expandable */}
            <div className="relative bg-card rounded-xl border border-border p-5 transition-all duration-200 hover:scale-[1.02] hover:shadow-lg hover:shadow-primary/10 hover:border-primary/30">
              {/* Header with badge count */}
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm text-muted-foreground">badges</h2>
                <span className="text-2xl font-bold">{badgesData?.badgesCount || 0}</span>
              </div>

              {badgesData?.badges && badgesData.badges.length > 0 ? (
                <>
                  {/* Badge Display Area - Fixed height to prevent card resize */}
                  <div className="mb-3">
                    <div className="min-h-[100px] flex items-center justify-center">
                      {!showAllBadges ? (
                        /* Single Badge View - No border, show name */
                        <div className="flex flex-col items-center gap-2">
                          <div className="w-24 h-24 flex items-center justify-center overflow-hidden">
                            <img
                              src={badgesData.badges[0].icon}
                              alt={badgesData.badges[0].name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <p className="font-semibold text-xs text-center max-w-[180px] line-clamp-2 text-foreground">
                            {badgesData.badges[0].name}
                          </p>
                        </div>
                      ) : (
                        /* All Badges Grid View */
                        <div className="w-full space-y-1.5">
                          <div className="grid grid-cols-4 gap-1.5 max-h-[85px] overflow-y-auto">
                            {badgesData.badges.map((badge) => (
                              <div
                                key={badge.id}
                                className="flex flex-col items-center gap-0.5 p-1 rounded-lg hover:bg-muted/20 transition-colors"
                                title={badge.name}
                              >
                                <div className="w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden">
                                  <img
                                    src={badge.icon}
                                    alt={badge.name}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                                <p className="text-[9px] text-center text-muted-foreground truncate w-full">
                                  {badge.name}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    {/* View All / Show Less button - Bottom right */}
                    <div className="flex justify-end mt-2">
                      {!showAllBadges ? (
                        <button
                          onClick={() => setShowAllBadges(true)}
                          className="text-[11px] text-primary hover:text-primary/80 transition-colors underline"
                        >
                          View All
                        </button>
                      ) : (
                        <button
                          onClick={() => setShowAllBadges(false)}
                          className="text-[11px] text-primary hover:text-primary/80 transition-colors underline"
                        >
                          Show Less
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Active Days Stats - Always visible at bottom */}
                  <div className="w-full pt-2.5 border-t border-border/50">
                    <div className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg bg-muted/20">
                      <Calendar className="w-4 h-4 text-primary/70 flex-shrink-0" />
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xl font-bold">{animatedActiveDaysThisYear}</span>
                        <span className="text-xs text-muted-foreground">days ({currentYear})</span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-4 text-muted-foreground text-sm">
                  <p className="mb-2.5">No badges yet</p>
                  <div className="w-full">
                    <div className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg bg-muted/20">
                      <Calendar className="w-4 h-4 text-primary/70 flex-shrink-0" />
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xl font-bold">{animatedActiveDaysThisYear}</span>
                        <span className="text-xs text-muted-foreground">days ({currentYear})</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>


          {/* Activity Heatmap */}
          <div className="relative transition-all duration-200 hover:scale-[1.01]">
            <SubmissionHeatmap
              submissionCalendar={calendarData?.submissionCalendar}
              year={currentYear}
              availableYears={availableYears}
              streak={{
                currentStreak: calendarData?.streak?.currentStreak || 0,
                longestStreak: leaderboardData?.longestStreak || 0,
              }}
              onYearChange={handleYearChange}
            />
          </div>

          {/* Recent Submissions */}
          {profileData?.recentSubmissions && profileData.recentSubmissions.length > 0 && (
            <div className="relative bg-card rounded-xl border border-border p-5 transition-all duration-200 hover:scale-[1.01] hover:shadow-lg hover:shadow-primary/10 hover:border-primary/30">
              <h2 className="text-sm text-muted-foreground mb-4">
                recent accepted • {Math.min(profileData.recentSubmissions.length, 10)}
              </h2>
              <div className="space-y-3">
                {profileData.recentSubmissions.slice(0, 10).map((submission, index) => (
                    <a
                      key={index}
                      href={`https://leetcode.com/problems/${submission.titleSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-lg hover:bg-card-hover transition-all duration-200 hover:scale-[1.01] group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <span className="font-medium group-hover:text-primary transition-colors">
                          {submission.title}
                        </span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {formatTimestamp(submission.timestamp)}
                      </span>
                    </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </AppLayout>
  );
};

export default Dashboard;
