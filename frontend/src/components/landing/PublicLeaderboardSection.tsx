import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink, Flame, Trophy, TrendingUp, Award } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type SortOption = "currentStreak" | "totalSolved" | "solvedLast30" | "longestStreak";

interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  totalSolved: number;
  solvedLast30: number;
  currentStreak: number;
  longestStreak: number;
  leetcodeUsername: string | null;
}

const SORT_TABS = [
  { value: "currentStreak" as SortOption, label: "Current Streak", icon: Flame },
  { value: "totalSolved" as SortOption, label: "Total Solved", icon: Trophy },
  { value: "solvedLast30" as SortOption, label: "Solved this Month", icon: TrendingUp },
  { value: "longestStreak" as SortOption, label: "Longest Streak", icon: Award },
];

const PublicLeaderboardSection = () => {
  const navigate = useNavigate();
  const [sortBy, setSortBy] = useState<SortOption>("currentStreak");
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const cacheDoc = await getDoc(
          doc(db, "leaderboardCache", `public-${sortBy}`)
        );

        if (cacheDoc.exists()) {
          const data = cacheDoc.data();
          const users = data?.users || [];
          // Limit to 10 users for preview
          setLeaderboardData(users.slice(0, 10));
        } else {
          setLeaderboardData([]);
        }
      } catch (err) {
        console.error("Error fetching leaderboard:", err);
        setLeaderboardData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [sortBy]);

  const getMetricValue = (user: LeaderboardUser) => {
    switch (sortBy) {
      case "currentStreak":
        return user.currentStreak;
      case "totalSolved":
        return user.totalSolved;
      case "solvedLast30":
        return user.solvedLast30;
      case "longestStreak":
        return user.longestStreak;
    }
  };

  const getMetricLabel = () => {
    switch (sortBy) {
      case "currentStreak":
        return "Streak";
      case "totalSolved":
        return "Total Solved";
      case "solvedLast30":
        return "Solved this Month";
      case "longestStreak":
        return "Longest Streak";
    }
  };

  const handleRowClick = (leetcodeUsername: string | null) => {
    if (leetcodeUsername) {
      window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
    }
  };

  return (
    <section id="public-leaderboard" className="py-20 px-4 bg-background-secondary">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">
            public leaderboard
          </h2>
          <p className="text-muted-foreground">
            top 10 students with most Aura
          </p>
        </div>

        <Tabs value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)} className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            {SORT_TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger key={tab.value} value={tab.value} className="gap-2">
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {SORT_TABS.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              <div className="bg-card rounded-xl border border-border overflow-hidden">
                {/* Header */}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
                  <div className="hidden sm:block col-span-1">#</div>
                  <div className="col-span-1 sm:col-span-4">User</div>
                  <div className="col-span-3 hidden md:block">University</div>
                  <div className="col-span-1 sm:col-span-4 md:col-span-2 text-right">{getMetricLabel()}</div>
                </div>

                {/* Loading state */}
                {loading && (
                  <div className="px-4 py-12 text-center text-muted-foreground">
                    Loading leaderboard...
                  </div>
                )}

                {/* Empty state */}
                {!loading && leaderboardData.length === 0 && (
                  <div className="px-4 py-12 text-center text-muted-foreground">
                    No users found. Be the first!
                  </div>
                )}

                {/* Rows */}
                {!loading && leaderboardData.map((user) => {
                  const isClickable = user.leetcodeUsername !== null;

                  return (
                    <div
                      key={user.uid}
                      onClick={() => handleRowClick(user.leetcodeUsername)}
                      className={`grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-12 gap-4 px-4 py-4 border-b border-border last:border-0 transition-colors ${
                        isClickable ? "cursor-pointer hover:bg-card-hover group" : ""
                      }`}
                    >
                      {/* Rank */}
                      <div className="hidden sm:flex col-span-1 items-center">
                        {user.rank <= 3 ? (
                          <Trophy
                            className={`w-5 h-5 ${
                              user.rank === 1
                                ? "text-primary"
                                : user.rank === 2
                                ? "text-muted-foreground"
                                : "text-medium"
                            }`}
                          />
                        ) : (
                          <span className="text-muted-foreground">{user.rank}</span>
                        )}
                      </div>

                      {/* User */}
                      <div className="col-span-1 sm:col-span-4 flex items-center gap-3 min-w-0">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.displayName}
                            className="w-8 h-8 rounded-full flex-shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
                            {user.displayName[0] || "?"}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className={`font-medium truncate ${isClickable ? "group-hover:text-primary" : ""} transition-colors`}>
                            {user.displayName}
                          </p>
                          {user.leetcodeUsername ? (
                            <p className="text-xs text-muted-foreground truncate">
                              @{user.leetcodeUsername}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground truncate italic">
                              Private profile
                            </p>
                          )}
                        </div>
                        {isClickable && (
                          <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                        )}
                      </div>

                      {/* University */}
                      <div className="col-span-3 hidden md:flex items-center text-sm text-muted-foreground truncate">
                        {user.university}
                      </div>

                      {/* Metric */}
                      <div className={`col-span-1 sm:col-span-4 md:col-span-2 flex items-center justify-end font-medium ${
                        sortBy === "currentStreak" || sortBy === "longestStreak" ? "text-primary" : ""
                      }`}>
                        {sortBy === "currentStreak" && <Flame className="w-4 h-4 mr-1" />}
                        {sortBy === "longestStreak" && <Award className="w-4 h-4 mr-1" />}
                        {getMetricValue(user)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <p className="text-muted-foreground text-sm text-center mt-6">
          Sign in to view the full leaderboard with filters by university, program, and more.
        </p>
      </div>
    </section>
  );
};

export default PublicLeaderboardSection;
