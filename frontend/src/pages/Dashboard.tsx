import { useState } from "react";
import { RefreshCw, ExternalLink, Flame, Trophy, Code2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import SubmissionHeatmap from "@/components/dashboard/SubmissionHeatmap";
import AppLayout from "@/components/layout/AppLayout";

// Mock data - would come from Firestore users collection
const mockUser = {
  displayName: "Alex Chen",
  firstName: "Alex",
  lastName: "Chen",
  avatarUrl: null,
  university: "University of Waterloo",
  leetcodeVerified: true, // Toggle this to test verified/unverified states
  leetcodeUsername: null,
};

// Mock data - would come from Firestore userProfiles collection (only if verified)
const mockUserProfile = {
  leetcodeUsername: "alexchen",
  totalSolved: 347,
  easySolved: 142,
  mediumSolved: 165,
  hardSolved: 40,
  currentStreak: 23,
  longestStreak: 67,
  lastSyncedAt: new Date(Date.now() - 1000 * 60 * 35),
};

// Mock submission calendar - would come from Firestore userCalendars collection
const generateMockCalendar = (): Record<string, number> => {
  const calendar: Record<string, number> = {};
  const today = new Date();
  const currentYear = today.getFullYear();
  
  for (let i = 0; i < 365; i++) {
    const date = new Date(currentYear, 0, 1);
    date.setDate(date.getDate() + i);
    
    if (date > today) break;
    
    // Random submissions with patterns
    const dayOfWeek = date.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const chance = isWeekend ? 0.4 : 0.7;
    
    if (Math.random() < chance) {
      const dateStr = date.toISOString().split("T")[0];
      calendar[dateStr] = Math.floor(Math.random() * 8) + 1;
    }
  }
  
  return calendar;
};

const mockCalendar = generateMockCalendar();

// Mock recent submissions from userProfiles
const mockRecentSubmissions = [
  {
    id: "1",
    title: "Two Sum",
    slug: "two-sum",
    difficulty: "easy" as const,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2),
  },
  {
    id: "2",
    title: "Merge k Sorted Lists",
    slug: "merge-k-sorted-lists",
    difficulty: "hard" as const,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5),
  },
  {
    id: "3",
    title: "LRU Cache",
    slug: "lru-cache",
    difficulty: "medium" as const,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24),
  },
  {
    id: "4",
    title: "Valid Parentheses",
    slug: "valid-parentheses",
    difficulty: "easy" as const,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 26),
  },
  {
    id: "5",
    title: "Binary Tree Level Order Traversal",
    slug: "binary-tree-level-order-traversal",
    difficulty: "medium" as const,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 48),
  },
];

// Mock badges from userBadges
const mockBadges = [
  {
    id: "1",
    name: "Annual Badge",
    description: "2024 Annual Badge",
    icon: "🏆",
  },
  {
    id: "2",
    name: "100 Days Badge",
    description: "Solved problems for 100 days",
    icon: "🔥",
  },
  {
    id: "3",
    name: "Knight",
    description: "Top 25% in contests",
    icon: "⚔️",
  },
];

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

const formatTimestamp = (date: Date) => {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours < 24) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const Dashboard = () => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const user = mockUser;
  const profile = mockUserProfile;
  const isVerified = user.leetcodeVerified;
  const currentYear = new Date().getFullYear();

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    setIsRefreshing(false);
  };

  const initials = `${user.firstName[0]}${user.lastName[0]}`;

  return (
    <AppLayout isLoggedIn user={user}>
      {/* User Info Header */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                className="w-12 h-12 rounded-full"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-lg font-semibold text-primary">
                {initials}
              </div>
            )}

            {/* Info */}
            <div>
              <h1 className="text-lg font-semibold">{user.displayName}</h1>
              <p className="text-sm text-muted-foreground">{user.university}</p>
              {isVerified && profile.leetcodeUsername && (
                <a
                  href={`https://leetcode.com/${profile.leetcodeUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline inline-flex items-center gap-1"
                >
                  @{profile.leetcodeUsername}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Refresh - only show when verified */}
          {isVerified && (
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
              <p className="text-xs text-muted-foreground mt-1">
                {formatTimeAgo(profile.lastSyncedAt)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className="space-y-6">
          {/* Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Solved Card */}
            <div className="relative bg-card rounded-xl border border-border p-5">
              {!isVerified && (
                <div className="absolute inset-0 backdrop-blur-sm bg-background/60 rounded-xl flex items-center justify-center z-10">
                  <div className="text-center px-4">
                    <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium text-foreground mb-2">
                      Link your LeetCode account to unlock
                    </p>
                    <Button
                      onClick={() => window.location.href = '/settings'}
                      size="sm"
                      variant="outline"
                    >
                      Go to Settings
                    </Button>
                  </div>
                </div>
              )}
              <h2 className="text-sm text-muted-foreground mb-3">solved</h2>
              <div className="flex items-end justify-between">
                <span className="text-4xl font-bold">{isVerified ? profile.totalSolved : 0}</span>
                <div className="flex gap-2">
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-easy/20 text-easy">
                    {isVerified ? profile.easySolved : 0}
                  </span>
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-medium/20 text-medium">
                    {isVerified ? profile.mediumSolved : 0}
                  </span>
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-hard/20 text-hard">
                    {isVerified ? profile.hardSolved : 0}
                  </span>
                </div>
              </div>
            </div>

            {/* Streaks Card */}
            <div className="relative bg-card rounded-xl border border-border p-5">
              {!isVerified && (
                <div className="absolute inset-0 backdrop-blur-sm bg-background/60 rounded-xl flex items-center justify-center z-10">
                  <div className="text-center px-4">
                    <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium text-foreground mb-2">
                      Link your LeetCode account to unlock
                    </p>
                    <Button
                      onClick={() => window.location.href = '/settings'}
                      size="sm"
                      variant="outline"
                    >
                      Go to Settings
                    </Button>
                  </div>
                </div>
              )}
              <h2 className="text-sm text-muted-foreground mb-3">streaks</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <Flame className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{isVerified ? profile.currentStreak : 0}</p>
                    <p className="text-xs text-muted-foreground">current</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <Trophy className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{isVerified ? profile.longestStreak : 0}</p>
                    <p className="text-xs text-muted-foreground">longest</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Activity Heatmap */}
          <div className="relative">
            {!isVerified && (
              <div className="absolute inset-0 backdrop-blur-sm bg-background/60 rounded-xl flex items-center justify-center z-10">
                <div className="text-center px-4">
                  <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm font-medium text-foreground mb-2">
                    Link your LeetCode account to unlock
                  </p>
                  <Button
                    onClick={() => window.location.href = '/settings'}
                    size="sm"
                    variant="outline"
                  >
                    Go to Settings
                  </Button>
                </div>
              </div>
            )}
            <SubmissionHeatmap
              submissionCalendar={isVerified ? mockCalendar : {}}
              year={currentYear}
              streak={{
                currentStreak: isVerified ? profile.currentStreak : 0,
                longestStreak: isVerified ? profile.longestStreak : 0,
              }}
            />
          </div>

          {/* Recent Submissions */}
          <div className="relative bg-card rounded-xl border border-border p-5">
            {!isVerified && (
              <div className="absolute inset-0 backdrop-blur-sm bg-background/60 rounded-xl flex items-center justify-center z-10">
                <div className="text-center px-4">
                  <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm font-medium text-foreground mb-2">
                    Link your LeetCode account to unlock
                  </p>
                  <Button
                    onClick={() => window.location.href = '/settings'}
                    size="sm"
                    variant="outline"
                  >
                    Go to Settings
                  </Button>
                </div>
              </div>
            )}
            <h2 className="text-sm text-muted-foreground mb-4">recent accepted</h2>
            <div className="space-y-3">
              {(isVerified ? mockRecentSubmissions : []).map((submission) => (
                <a
                  key={submission.id}
                  href={`https://leetcode.com/problems/${submission.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-card-hover transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        submission.difficulty === "easy"
                          ? "bg-easy"
                          : submission.difficulty === "medium"
                          ? "bg-medium"
                          : "bg-hard"
                      }`}
                    />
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

          {/* Badges */}
          <div className="relative bg-card rounded-xl border border-border p-5">
            {!isVerified && (
              <div className="absolute inset-0 backdrop-blur-sm bg-background/60 rounded-xl flex items-center justify-center z-10">
                <div className="text-center px-4">
                  <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm font-medium text-foreground mb-2">
                    Link your LeetCode account to unlock
                  </p>
                  <Button
                    onClick={() => window.location.href = '/settings'}
                    size="sm"
                    variant="outline"
                  >
                    Go to Settings
                  </Button>
                </div>
              </div>
            )}
            <h2 className="text-sm text-muted-foreground mb-4">badges</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {(isVerified ? mockBadges : []).map((badge) => (
                <div
                  key={badge.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-background-secondary"
                >
                  <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center text-xl">
                    {badge.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{badge.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {badge.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </AppLayout>
  );
};

export default Dashboard;
