import { useState, useEffect } from "react";
import { RefreshCw, ExternalLink, Flame, Trophy, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import SubmissionHeatmap from "@/components/dashboard/SubmissionHeatmap";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { convertCalendarData } from "@/lib/calendarUtils";

// Types for Firestore data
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
  lastSyncedAt?: { seconds: number; nanoseconds: number };
}

interface UserCalendar {
  username: string;
  year: number;
  submissionCalendar: Record<string, number>;
  streak: {
    currentStreak: number;
    longestStreak: number;
  };
  lastSyncedAt?: { seconds: number; nanoseconds: number };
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
  lastSyncedAt?: { seconds: number; nanoseconds: number };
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
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours < 24) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const Dashboard = () => {
  const { user, userProfile } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<UserProfile | null>(null);
  const [calendarData, setCalendarData] = useState<UserCalendar | null>(null);
  const [badgesData, setBadgesData] = useState<UserBadge | null>(null);
  const [loading, setLoading] = useState(true);

  const currentYear = new Date().getFullYear();
  const isVerified = userProfile?.leetcodeVerified || false;
  const leetcodeUsername = userProfile?.leetcodeUsername;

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
        const result = await getDashboard({ year: currentYear });
        const data = result.data as {
          profile: UserProfile | null;
          calendar: UserCalendar | null;
          badges: UserBadge | null;
        };

        setProfileData(data.profile);
        setCalendarData(data.calendar);
        setBadgesData(data.badges);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [userProfile, currentYear]);

  const handleRefresh = async () => {
    if (!leetcodeUsername) return;

    setIsRefreshing(true);
    setRefreshError(null);

    try {
      const ingestFunction = httpsCallable(functions, "ingestLeetCodeProfile");
      await ingestFunction({ username: leetcodeUsername, year: currentYear });

      // Re-fetch data after successful sync via Cloud Function
      const getDashboard = httpsCallable(functions, "getDashboardData");
      const result = await getDashboard({ year: currentYear });
      const data = result.data as {
        profile: UserProfile | null;
        calendar: UserCalendar | null;
        badges: UserBadge | null;
      };

      setProfileData(data.profile);
      setCalendarData(data.calendar);
      setBadgesData(data.badges);
    } catch (error: any) {
      console.error("Error refreshing data:", error);

      if (error.code === "functions/resource-exhausted") {
        setRefreshError(error.message || "Rate limit reached. Try again later.");
      } else if (error.code === "functions/unauthenticated") {
        setRefreshError("Authentication required. Please sign in again.");
      } else if (error.code === "functions/permission-denied") {
        setRefreshError("Permission denied. Please verify your account.");
      } else {
        setRefreshError("Failed to refresh. Please try again later.");
      }
    } finally {
      setIsRefreshing(false);
    }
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
  // Priority: LeetCode avatar > Firebase Auth photo > null
  const layoutUser = {
    displayName: displayName,
    firstName: firstName,
    lastName: lastName,
    avatarUrl: profileData?.avatar || userProfile?.photoURL || user?.photoURL || null,
  };

  // Show loading state
  if (loading) {
    return (
      <AppLayout isLoggedIn user={layoutUser}>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading dashboard...</p>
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
            {/* Avatar */}
            {layoutUser.avatarUrl ? (
              <img
                src={layoutUser.avatarUrl}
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
                disabled={isRefreshing}
              >
                <RefreshCw
                  className={`w-5 h-5 ${isRefreshing ? "animate-spin" : ""}`}
                />
              </Button>
              {profileData.lastSyncedAt && (
                <p className="text-xs text-muted-foreground mt-1">
                  {formatTimeAgo(new Date((profileData.lastSyncedAt.seconds || (profileData.lastSyncedAt as any)._seconds) * 1000))}
                </p>
              )}
              {refreshError && (
                <p className="text-xs text-destructive mt-1">{refreshError}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        {!isVerified ? (
          /* Unverified State - Single Verification Card */
          <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-full max-w-md">
              <div className="bg-card rounded-xl border border-border p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-6">
                  <Code2 className="w-8 h-8 text-primary" />
                </div>
                
                <h2 className="text-xl font-bold mb-4">
                  connect your LeetCode to unlock your dashboard
                </h2>
                
                <div className="text-muted-foreground text-sm space-y-3 mb-8">
                  <p>
                    To show your streaks, heatmap, and solved stats, you must verify ownership of your LeetCode profile.
                  </p>
                  <p>
                    You will paste a short code into your LeetCode "About Me" and then click verify.
                  </p>
                </div>
                
                <div className="space-y-3">
                  <Button
                    onClick={() => window.location.href = '/verify-leetcode'}
                    className="w-full"
                    size="lg"
                  >
                    Verify LeetCode
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-full"
                  >
                    Not now
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Verified State - Full Dashboard */
          <div className="space-y-6">
            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Solved Card */}
              <div className="bg-card rounded-xl border border-border p-5">
                <h2 className="text-sm text-muted-foreground mb-3">solved</h2>
                <div className="flex items-end justify-between">
                  <span className="text-4xl font-bold">{profileData?.totalSolved || 0}</span>
                  <div className="flex gap-2">
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-easy/20 text-easy">
                      {profileData?.easySolved || 0}
                    </span>
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-medium/20 text-medium">
                      {profileData?.mediumSolved || 0}
                    </span>
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-hard/20 text-hard">
                      {profileData?.hardSolved || 0}
                    </span>
                  </div>
                </div>
              </div>

              {/* Streaks Card */}
              <div className="bg-card rounded-xl border border-border p-5">
                <h2 className="text-sm text-muted-foreground mb-3">streaks</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                      <Flame className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{calendarData?.streak?.currentStreak || 0}</p>
                      <p className="text-xs text-muted-foreground">current</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                      <Trophy className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{calendarData?.streak?.longestStreak || 0}</p>
                      <p className="text-xs text-muted-foreground">longest</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Activity Heatmap - using the new reusable component */}
            <SubmissionHeatmap
              submissionCalendar={convertCalendarData(calendarData?.submissionCalendar)}
              year={currentYear}
              streak={{
                currentStreak: calendarData?.streak?.currentStreak || 0,
                longestStreak: calendarData?.streak?.longestStreak || 0,
              }}
            />

            {/* Recent Submissions */}
            {profileData?.recentSubmissions && profileData.recentSubmissions.length > 0 && (
              <div className="bg-card rounded-xl border border-border p-5">
                <h2 className="text-sm text-muted-foreground mb-4">recent accepted</h2>
                <div className="space-y-3">
                  {profileData.recentSubmissions.slice(0, 5).map((submission, index) => (
                    <a
                      key={index}
                      href={`https://leetcode.com/problems/${submission.titleSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-lg hover:bg-card-hover transition-colors group"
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

            {/* Badges */}
            {badgesData?.badges && badgesData.badges.length > 0 && (
              <div className="bg-card rounded-xl border border-border p-5">
                <h2 className="text-sm text-muted-foreground mb-4">badges</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {badgesData.badges.map((badge) => (
                    <div
                      key={badge.id}
                      className="flex items-center gap-3 p-3 rounded-lg bg-background-secondary"
                    >
                      <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center overflow-hidden">
                        <img
                          src={badge.icon}
                          alt={badge.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{badge.name}</p>
                        {badge.category && (
                          <p className="text-xs text-muted-foreground truncate">
                            {badge.category}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </AppLayout>
  );
};

export default Dashboard;
