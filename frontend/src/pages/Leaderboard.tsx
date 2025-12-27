import { useState, useMemo, useEffect } from "react";
import { ExternalLink, Flame, Trophy, Search } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import AppLayout from "@/components/layout/AppLayout";

type SortOption = "currentStreak" | "totalSolved" | "solvedLast30" | "longestStreak";

interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  universityLogo: string | null;
  totalSolved: number;
  solvedLast30: number;
  currentStreak: number;
  longestStreak: number;
  leetcodeUsername: string | null;
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "currentStreak", label: "Current streak" },
  { value: "totalSolved", label: "Total solved" },
  { value: "solvedLast30", label: "Solved this month" },
  { value: "longestStreak", label: "Longest streak" },
];

const UNIVERSITIES = [
  { value: "all", label: "All universities" },
  { value: "University of Alberta", label: "University of Alberta" },
  { value: "University of Calgary", label: "University of Calgary" },
  { value: "University of Waterloo", label: "University of Waterloo" },
  { value: "University of Toronto", label: "University of Toronto" },
  { value: "University of British Columbia", label: "University of British Columbia" },
];

const USERS_PER_PAGE = 50;

const Leaderboard = () => {
  const { user } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>("currentStreak");
  const [universityFilter, setUniversityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch leaderboard data on mount or sort change
  useEffect(() => {
    fetchLeaderboardData();
  }, [sortBy]);

  async function fetchLeaderboardData() {
    setLoading(true);
    setError(null);

    try {
      const cacheDoc = await getDoc(
        doc(db, "leaderboardCache", `main-${sortBy}`)
      );

      if (cacheDoc.exists()) {
        const data = cacheDoc.data();
        setLeaderboardData(data.users || []);
      } else {
        setError("Leaderboard data not available. Please try again later.");
      }
    } catch (err) {
      console.error("Error fetching leaderboard:", err);
      setError("Failed to load leaderboard. Please try again later.");
    } finally {
      setLoading(false);
    }
  }

  const isFiltered = universityFilter !== "all";

  // Client-side university filtering
  const filteredData = useMemo(() => {
    let filtered = [...leaderboardData];

    // Apply university filter
    if (universityFilter !== "all") {
      filtered = filtered.filter(u => u.university === universityFilter);

      // Recalculate ranks for filtered data
      let currentRank = 1;
      filtered = filtered.map((user, index) => {
        if (index > 0 && user.currentStreak !== filtered[index - 1].currentStreak) {
          currentRank = index + 1;
        }
        return { ...user, rank: currentRank };
      });
    }

    // Reset to page 1 when filter changes
    if (currentPage > 1 && filtered.length <= USERS_PER_PAGE) {
      setCurrentPage(1);
    }

    return filtered;
  }, [leaderboardData, universityFilter]);

  // Search autocomplete
  const searchResults = useMemo(() => {
    if (!searchQuery || searchQuery.length < 2) return [];

    const query = searchQuery.toLowerCase();
    return filteredData
      .filter(u => {
        const nameMatch = u.displayName.toLowerCase().includes(query);
        const usernameMatch = u.leetcodeUsername?.toLowerCase().includes(query);
        return nameMatch || (usernameMatch && u.leetcodeUsername !== null);
      })
      .slice(0, 10); // Max 10 suggestions
  }, [filteredData, searchQuery]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / USERS_PER_PAGE);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * USERS_PER_PAGE;
    return filteredData.slice(start, start + USERS_PER_PAGE);
  }, [filteredData, currentPage]);

  // Current user detection
  const currentUserData = useMemo(() => {
    if (!user) return null;
    return filteredData.find(u => u.uid === user.uid);
  }, [filteredData, user]);

  const isCurrentUserInTopN = currentUserData && currentUserData.rank <= USERS_PER_PAGE;
  const isCurrentUserOnCurrentPage = paginatedData.some(u => u.uid === user?.uid);

  const handleRowClick = (leetcodeUsername: string | null) => {
    if (leetcodeUsername) {
      window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
    }
  };

  const handleSearchSelect = (selectedUser: LeaderboardUser) => {
    const pageNumber = Math.ceil(selectedUser.rank / USERS_PER_PAGE);
    setCurrentPage(pageNumber);
    setSearchQuery("");

    // Scroll to top and highlight the user row
    setTimeout(() => {
      const element = document.getElementById(`user-${selectedUser.uid}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  };

  const isFiltered = universityFilter !== "all";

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

  const renderRow = (userData: LeaderboardUser, isCurrentUser: boolean) => {
    const isClickable = userData.leetcodeUsername !== null;

    return (
      <div
        key={userData.uid}
        id={`user-${userData.uid}`}
        onClick={() => handleRowClick(userData.leetcodeUsername)}
        className={`grid gap-4 px-4 py-4 border-b border-border last:border-0 transition-colors ${
          isClickable ? "cursor-pointer hover:bg-card-hover group" : ""
        } ${isCurrentUser ? "bg-primary/10" : ""} ${
          isFiltered
            ? "grid-cols-[48px_1fr_80px_80px_80px_80px]"
            : "grid-cols-[48px_1fr_minmax(120px,1fr)_80px_80px_80px_80px]"
        }`}
      >
        {/* Rank */}
        <div className="flex items-center">
          {getRankDisplay(userData.rank)}
        </div>

        {/* User */}
        <div className="flex items-center gap-3 min-w-0">
          {userData.avatar ? (
            <img
              src={userData.avatar}
              alt={userData.displayName}
              className="w-8 h-8 rounded-full flex-shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
              {userData.displayName[0]}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className={`font-medium truncate ${isClickable ? "group-hover:text-primary" : ""} transition-colors`}>
              {userData.displayName}
            </p>
            {userData.leetcodeUsername ? (
              <p className="text-xs text-muted-foreground truncate">
                @{userData.leetcodeUsername}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground truncate italic">
                Private profile
              </p>
            )}
          </div>
          {isClickable && (
            <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
          )}
        </div>

        {/* University (only in global view) */}
        {!isFiltered && (
          <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground min-w-0">
            {userData.universityLogo && (
              <img
                src={userData.universityLogo}
                alt={userData.university}
                className="w-6 h-6 flex-shrink-0 object-contain"
              />
            )}
            <span className="truncate">{userData.university}</span>
          </div>
        )}

        {/* Total Solved */}
        <div className="flex items-center justify-end font-medium">
          {userData.totalSolved}
        </div>

        {/* Solved This Month */}
        <div className="hidden sm:flex items-center justify-end text-muted-foreground">
          {userData.solvedLast30}
        </div>

        {/* Current Streak */}
        <div className="flex items-center justify-end gap-1 text-primary font-medium">
          {userData.currentStreak}
        </div>

        {/* Longest Streak */}
        <div className="hidden sm:flex items-center justify-end text-muted-foreground">
          {userData.longestStreak}
        </div>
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
