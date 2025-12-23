import { useState, useMemo } from "react";
import { ExternalLink, Flame, Trophy } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import AppLayout from "@/components/layout/AppLayout";

type SortOption = "currentStreak" | "totalSolved" | "solvedThisMonth" | "longestStreak";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "currentStreak", label: "Current streak" },
  { value: "totalSolved", label: "Total solved" },
  { value: "solvedThisMonth", label: "Solved this month" },
  { value: "longestStreak", label: "Longest streak" },
];

const UNIVERSITIES = [
  { value: "all", label: "All universities" },
  { value: "ualberta", label: "University of Alberta" },
  { value: "ucalgary", label: "University of Calgary" },
  { value: "uwaterloo", label: "University of Waterloo" },
  { value: "utoronto", label: "University of Toronto" },
  { value: "ubc", label: "University of British Columbia" },
  { value: "yorku", label: "York University" },
  { value: "sfu", label: "Simon Fraser University" },
  { value: "uottawa", label: "University of Ottawa" },
];

// Mock user data for layout
const mockUser = {
  displayName: "Alex Chen",
  firstName: "Alex",
  lastName: "Chen",
  avatarUrl: null,
};

// Mock leaderboard data - would come from Firestore leaderboards collection
const mockLeaderboardData = [
  {
    uid: "1",
    displayName: "Alex Chen",
    avatarUrl: null,
    leetcodeUsername: "alexchen",
    university: "uwaterloo",
    universityName: "University of Waterloo",
    totalSolved: 847,
    solvedThisMonth: 42,
    currentStreak: 142,
    longestStreak: 142,
  },
  {
    uid: "2",
    displayName: "Sarah Kim",
    avatarUrl: null,
    leetcodeUsername: "sarahkim",
    university: "utoronto",
    universityName: "University of Toronto",
    totalSolved: 723,
    solvedThisMonth: 38,
    currentStreak: 98,
    longestStreak: 120,
  },
  {
    uid: "3",
    displayName: "Michael Zhang",
    avatarUrl: null,
    leetcodeUsername: "michaelzhang",
    university: "ubc",
    universityName: "University of British Columbia",
    totalSolved: 695,
    solvedThisMonth: 51,
    currentStreak: 87,
    longestStreak: 95,
  },
  {
    uid: "4",
    displayName: "Emily Wang",
    avatarUrl: null,
    leetcodeUsername: "emilywang",
    university: "ualberta",
    universityName: "University of Alberta",
    totalSolved: 612,
    solvedThisMonth: 29,
    currentStreak: 65,
    longestStreak: 78,
  },
  {
    uid: "5",
    displayName: "David Liu",
    avatarUrl: null,
    leetcodeUsername: "davidliu",
    university: "sfu",
    universityName: "Simon Fraser University",
    totalSolved: 589,
    solvedThisMonth: 45,
    currentStreak: 54,
    longestStreak: 67,
  },
  {
    uid: "6",
    displayName: "Jessica Lee",
    avatarUrl: null,
    leetcodeUsername: "jessicalee",
    university: "uwaterloo",
    universityName: "University of Waterloo",
    totalSolved: 534,
    solvedThisMonth: 33,
    currentStreak: 41,
    longestStreak: 89,
  },
  {
    uid: "7",
    displayName: "Ryan Park",
    avatarUrl: null,
    leetcodeUsername: "ryanpark",
    university: "utoronto",
    universityName: "University of Toronto",
    totalSolved: 498,
    solvedThisMonth: 27,
    currentStreak: 33,
    longestStreak: 45,
  },
  {
    uid: "8",
    displayName: "Amanda Chen",
    avatarUrl: null,
    leetcodeUsername: "amandachen",
    university: "yorku",
    universityName: "York University",
    totalSolved: 467,
    solvedThisMonth: 22,
    currentStreak: 28,
    longestStreak: 52,
  },
  {
    uid: "9",
    displayName: "Kevin Wu",
    avatarUrl: null,
    leetcodeUsername: "kevinwu",
    university: "uottawa",
    universityName: "University of Ottawa",
    totalSolved: 421,
    solvedThisMonth: 19,
    currentStreak: 21,
    longestStreak: 38,
  },
  {
    uid: "10",
    displayName: "Michelle Tan",
    avatarUrl: null,
    leetcodeUsername: "michellet",
    university: "ucalgary",
    universityName: "University of Calgary",
    totalSolved: 398,
    solvedThisMonth: 31,
    currentStreak: 15,
    longestStreak: 29,
  },
];

const Leaderboard = () => {
  const [sortBy, setSortBy] = useState<SortOption>("currentStreak");
  const [universityFilter, setUniversityFilter] = useState("all");

  const isFiltered = universityFilter !== "all";

  // Filter and sort data
  const sortedData = useMemo(() => {
    let filtered = [...mockLeaderboardData];

    // Apply university filter
    if (universityFilter !== "all") {
      filtered = filtered.filter((user) => user.university === universityFilter);
    }

    // Sort by selected option
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "currentStreak":
          return b.currentStreak - a.currentStreak;
        case "totalSolved":
          return b.totalSolved - a.totalSolved;
        case "solvedThisMonth":
          return b.solvedThisMonth - a.solvedThisMonth;
        case "longestStreak":
          return b.longestStreak - a.longestStreak;
        default:
          return 0;
      }
    });

    return filtered;
  }, [sortBy, universityFilter]);

  const handleRowClick = (leetcodeUsername: string) => {
    window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
  };

  const getRankDisplay = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
          <Trophy className="w-4 h-4 text-primary" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
          <Trophy className="w-4 h-4 text-muted-foreground" />
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-8 h-8 rounded-full bg-medium/20 flex items-center justify-center">
          <Trophy className="w-4 h-4 text-medium" />
        </div>
      );
    }
    return (
      <div className="w-8 h-8 flex items-center justify-center text-muted-foreground">
        {rank}
      </div>
    );
  };

  return (
    <AppLayout isLoggedIn user={mockUser}>
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold">leaderboard</h1>
        <p className="text-sm text-muted-foreground">
          verified LeetCode students only
        </p>
      </div>

      {/* Controls */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          {/* Sort dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Sort by:</span>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
              <SelectTrigger className="w-[180px] bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border z-50">
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* University filter */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Filter:</span>
            <Select value={universityFilter} onValueChange={setUniversityFilter}>
              <SelectTrigger className="w-[220px] bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border z-50">
                {UNIVERSITIES.map((uni) => (
                  <SelectItem key={uni.value} value={uni.value}>
                    {uni.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="max-w-5xl mx-auto px-4 pb-8">
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          {/* Table Header */}
          <div
            className={`grid gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground ${
              isFiltered
                ? "grid-cols-[48px_1fr_80px_80px_80px_80px]"
                : "grid-cols-[48px_1fr_minmax(120px,1fr)_80px_80px_80px_80px]"
            }`}
          >
            <div>#</div>
            <div>User</div>
            {!isFiltered && <div className="hidden md:block">University</div>}
            <div className="text-right">Total</div>
            <div className="text-right hidden sm:block">Month</div>
            <div className="text-right">
              <Flame className="w-4 h-4 inline" />
            </div>
            <div className="text-right hidden sm:block">Best</div>
          </div>

          {/* Table Body */}
          {sortedData.length === 0 ? (
            <div className="px-4 py-12 text-center text-muted-foreground">
              No verified users found for this university.
            </div>
          ) : (
            sortedData.map((user, index) => (
              <div
                key={user.uid}
                onClick={() => handleRowClick(user.leetcodeUsername)}
                className={`grid gap-4 px-4 py-4 border-b border-border last:border-0 hover:bg-card-hover transition-colors cursor-pointer group ${
                  isFiltered
                    ? "grid-cols-[48px_1fr_80px_80px_80px_80px]"
                    : "grid-cols-[48px_1fr_minmax(120px,1fr)_80px_80px_80px_80px]"
                }`}
              >
                {/* Rank */}
                <div className="flex items-center">
                  {getRankDisplay(index + 1)}
                </div>

                {/* User */}
                <div className="flex items-center gap-3 min-w-0">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.displayName}
                      className="w-8 h-8 rounded-full flex-shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
                      {user.displayName[0]}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate group-hover:text-primary transition-colors">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      @{user.leetcodeUsername}
                    </p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </div>

                {/* University (only in global view) */}
                {!isFiltered && (
                  <div className="hidden md:flex items-center text-sm text-muted-foreground truncate">
                    {user.universityName}
                  </div>
                )}

                {/* Total Solved */}
                <div className="flex items-center justify-end font-medium">
                  {user.totalSolved}
                </div>

                {/* Solved This Month */}
                <div className="hidden sm:flex items-center justify-end text-muted-foreground">
                  {user.solvedThisMonth}
                </div>

                {/* Current Streak */}
                <div className="flex items-center justify-end gap-1 text-primary font-medium">
                  {user.currentStreak}
                </div>

                {/* Longest Streak */}
                <div className="hidden sm:flex items-center justify-end text-muted-foreground">
                  {user.longestStreak}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
};

export default Leaderboard;
