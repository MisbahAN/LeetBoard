import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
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
import { SUPPORTED_UNIVERSITIES } from "@/config/universities";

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
  degreeLevel?: string;
  program?: string;
  graduationYear?: number;
}

const SORT_OPTIONS: { value: SortOption; label: string; shortLabel: string }[] = [
  { value: "currentStreak", label: "Current streak", shortLabel: "Current Streak" },
  { value: "totalSolved", label: "Total solved", shortLabel: "Total Solved" },
  { value: "solvedLast30", label: "Solved this month", shortLabel: "Solved This Month" },
  { value: "longestStreak", label: "Longest streak", shortLabel: "Longest Streak" },
];

const UNIVERSITIES = [
  { value: "all", label: "All universities" },
  ...SUPPORTED_UNIVERSITIES.map(uni => ({ value: uni.name, label: uni.name })),
];

const USERS_PER_PAGE = 50;

const Leaderboard = () => {
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>("currentStreak");
  const [universityFilter, setUniversityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Redirect to onboarding if user hasn't completed it
  useEffect(() => {
    if (userProfile && !userProfile.onboardingComplete) {
      navigate("/onboarding", { replace: true });
    }
  }, [userProfile, navigate]);

  const fetchLeaderboardData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const cacheDoc = await getDoc(
        doc(db, "leaderboardCache", `main-${sortBy}`)
      );

      if (cacheDoc.exists()) {
        const data = cacheDoc.data();
        const users = data?.users;

        // Validate that users is an array
        if (Array.isArray(users)) {
          setLeaderboardData(users);
        } else {
          console.error("Invalid leaderboard data format:", data);
          setError("Something went wrong. Try again.");
          setLeaderboardData([]);
        }
      } else {
        setError("Couldn't load leaderboard. Try again.");
        setLeaderboardData([]);
      }
    } catch (err) {
      console.error("Error fetching leaderboard:", err);
      setError("Couldn't load leaderboard. Try again.");
      setLeaderboardData([]);
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  // Fetch leaderboard data on mount or sort change
  useEffect(() => {
    fetchLeaderboardData();
  }, [fetchLeaderboardData]);

  const isFiltered = universityFilter !== "all";

  // Client-side university filtering
  const filteredData = useMemo(() => {
    // Ensure leaderboardData is always an array
    if (!Array.isArray(leaderboardData)) {
      return [];
    }

    let filtered = [...leaderboardData];

    // Apply university filter
    if (universityFilter !== "all") {
      filtered = filtered.filter(u => u?.university === universityFilter);

      // Recalculate ranks for filtered data based on current sort option
      let currentRank = 1;
      filtered = filtered.map((user, index) => {
        // Defensive: ensure previous user and current user have the sort field
        const prevUser = filtered[index - 1];
        if (index > 0 && prevUser && user[sortBy] !== prevUser[sortBy]) {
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
  }, [leaderboardData, universityFilter, currentPage, sortBy]);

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

    // Scroll to and highlight the user row with glow effect
    setTimeout(() => {
      const element = document.getElementById(`user-${selectedUser.uid}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });

        // Add glow animation (3 pulses)
        element.style.animation = 'none';
        setTimeout(() => {
          element.style.animation = 'glow-pulse 0.6s ease-in-out 3';
        }, 50);
      }
    }, 100);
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

  const renderRow = (userData: LeaderboardUser, isCurrentUser: boolean) => {
    const isClickable = userData.leetcodeUsername !== null;

    // Get the current metric value
    const getMetricValue = () => {
      switch (sortBy) {
        case "currentStreak":
          return userData.currentStreak;
        case "totalSolved":
          return userData.totalSolved;
        case "solvedLast30":
          return userData.solvedLast30;
        case "longestStreak":
          return userData.longestStreak;
        default:
          return 0;
      }
    };

    // Dynamic grid based on filter
    const gridCols = isFiltered
      ? "grid-cols-[60px_minmax(200px,2fr)_minmax(120px,1fr)_minmax(120px,1fr)_110px_130px]" // Filtered: Rank, User, Degree, Program, Grad Year, Metric
      : "grid-cols-[60px_minmax(200px,2fr)_minmax(180px,1.5fr)_minmax(150px,1fr)_110px_130px]"; // All: Rank, User, University, Program, Grad Year, Metric

    return (
      <div
        key={userData.uid}
        id={`user-${userData.uid}`}
        onClick={() => handleRowClick(userData.leetcodeUsername)}
        className={`grid gap-4 px-4 py-4 border-b border-border last:border-0 transition-colors ${gridCols} ${
          isClickable ? "cursor-pointer hover:bg-card-hover group" : ""
        } ${isCurrentUser ? "bg-primary/10" : ""}`}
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
              {userData.displayName?.[0] || '?'}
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

        {isFiltered ? (
          <>
            {/* Degree Level (filtered view only) */}
            <div className="hidden md:flex items-center text-sm text-muted-foreground min-w-0">
              <span className="truncate">
                {userData.degreeLevel
                  ? userData.degreeLevel.charAt(0).toUpperCase() + userData.degreeLevel.slice(1)
                  : "—"}
              </span>
            </div>

            {/* Program (filtered view) */}
            <div className="hidden md:flex items-center text-sm text-muted-foreground min-w-0">
              <span className="truncate" title={userData.program || undefined}>{userData.program || "—"}</span>
            </div>
          </>
        ) : (
          <>
            {/* University (all universities view) */}
            <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground min-w-0">
              {userData.universityLogo && (
                <img
                  src={userData.universityLogo}
                  alt={userData.university}
                  className="w-6 h-6 flex-shrink-0 object-contain"
                />
              )}
              <span className="truncate" title={userData.university || undefined}>{userData.university}</span>
            </div>

            {/* Program (all universities view) */}
            <div className="hidden md:flex items-center text-sm text-muted-foreground min-w-0">
              <span className="truncate" title={userData.program || undefined}>{userData.program || "—"}</span>
            </div>
          </>
        )}

        {/* Graduation Year */}
        <div className="hidden md:flex items-center justify-end text-sm text-muted-foreground">
          {userData.graduationYear || "—"}
        </div>

        {/* Dynamic Metric based on sortBy */}
        <div className={`flex items-center justify-end font-medium ${sortBy === "currentStreak" ? "text-primary" : ""}`}>
          {getMetricValue()}
        </div>
      </div>
    );
  };

  return (
    <AppLayout
      isLoggedIn={!!user}
      user={userProfile ? {
        displayName: userProfile.displayName,
        firstName: userProfile.firstName || '',
        lastName: userProfile.lastName || '',
        leetcodeAvatar: userProfile.leetcodeAvatar ?? null,
        googleAvatar: userProfile.photoURL ?? null
      } : undefined}
    >
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold">leaderboard</h1>
        <p className="text-sm text-muted-foreground">
          12 universities. Real students. Updated hourly.
        </p>
      </div>

      {/* Controls */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Sort dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Sort by:</span>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                <SelectTrigger className="w-fit sm:w-[180px] bg-card">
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
                <SelectTrigger className="w-fit sm:w-[220px] bg-card">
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

          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by name or LeetCode username..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-card"
            />

            {/* Search autocomplete dropdown */}
            {searchResults.length > 0 && (
              <div className="absolute top-full mt-2 w-full bg-popover border border-border rounded-lg shadow-lg z-50 max-h-[300px] overflow-y-auto">
                {searchResults.map((result) => (
                  <button
                    key={result.uid}
                    onClick={() => handleSearchSelect(result)}
                    className="w-full px-4 py-3 text-left hover:bg-card-hover transition-colors flex items-center gap-3 border-b border-border last:border-0"
                  >
                    {result.avatar ? (
                      <img
                        src={result.avatar}
                        alt={result.displayName}
                        className="w-8 h-8 rounded-full flex-shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
                        {result.displayName?.[0] || '?'}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{result.displayName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {result.leetcodeUsername ? `@${result.leetcodeUsername}` : "Private profile"} • Rank #{result.rank}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="bg-card rounded-xl border border-border p-12 text-center">
            <p className="text-muted-foreground">Loading leaderboard...</p>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="bg-card rounded-xl border border-border p-12 text-center">
            <p className="text-destructive">{error}</p>
          </div>
        </div>
      )}

      {/* Leaderboard Table */}
      {!loading && !error && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[820px]">
                {/* Table Header */}
                <div
                  className={`grid gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground ${
                    isFiltered
                      ? "grid-cols-[60px_minmax(200px,2fr)_minmax(120px,1fr)_minmax(120px,1fr)_110px_130px]"
                      : "grid-cols-[60px_minmax(200px,2fr)_minmax(180px,1.5fr)_minmax(150px,1fr)_110px_130px]"
                  }`}
                >
                  <div>#</div>
                  <div>User</div>
                  {isFiltered ? (
                    <>
                      <div className="hidden md:block">Degree</div>
                      <div className="hidden md:block">Program</div>
                    </>
                  ) : (
                    <>
                      <div className="hidden md:block">University</div>
                      <div className="hidden md:block">Program</div>
                    </>
                  )}
                  <div className="text-right hidden md:block">Grad Year</div>
                  <div className="text-right">
                    {SORT_OPTIONS.find(opt => opt.value === sortBy)?.shortLabel || "Metric"}
                    {sortBy === "currentStreak" && <Flame className="w-4 h-4 inline ml-1" />}
                  </div>
                </div>

                {/* Table Body */}
                {filteredData.length === 0 ? (
                  <div className="px-4 py-12 text-center text-muted-foreground">
                    {universityFilter === "all"
                      ? "No verified users found."
                      : "No verified users at this school yet."}
                  </div>
                ) : (
                  <>
                    {paginatedData.map((userData) =>
                      renderRow(userData, userData.uid === user?.uid)
                    )}

                    {/* Current user pinned row (only on page 1 if outside top N) */}
                    {currentPage === 1 &&
                      currentUserData &&
                      !isCurrentUserInTopN &&
                      !isCurrentUserOnCurrentPage && (
                        <>
                          {/* Separator */}
                          <div className="px-4 py-2 bg-background-secondary border-b border-border">
                            <p className="text-xs text-muted-foreground text-center">
                              {currentUserData.rank - USERS_PER_PAGE - 1} users between ranks
                            </p>
                          </div>

                          {/* Current user row */}
                          {renderRow(currentUserData, true)}
                        </>
                      )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </Button>

              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }

                  return (
                    <Button
                      key={pageNum}
                      variant={currentPage === pageNum ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCurrentPage(pageNum)}
                      className="w-10"
                    >
                      {pageNum}
                    </Button>
                  );
                })}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
};

export default Leaderboard;
