import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Trophy, Flame, Code2 } from "lucide-react";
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
import AppLayout from "@/components/layout/AppLayout";
import UniversityRankingCard from "@/components/universityStandings/UniversityRankingCard";
import RecordCard from "@/components/universityStandings/RecordCard";
import "./UniversityStandings.css";

type SortOption = "totalSolved" | "totalSolvedLast30" | "avgPerStudent" | "activeStudents";

interface RecordHolder {
  value: number;
  userId: string;
  displayName: string;
  leetcodeUsername: string | null;
  avatar: string | null;
  isPublic: boolean;
}

interface UniversityData {
  rank: number;
  universityName: string;
  universityLogo: string;
  totalSolved: number;
  totalSolvedLast30: number;
  activeStudentCount: number;
  avgSolvedPerActiveStudent: number;
  longestStreakRecord: RecordHolder;
  currentStreakLeader: RecordHolder;
  individualTotalSolvedRecord: RecordHolder;
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "totalSolved", label: "Total problems solved" },
  { value: "totalSolvedLast30", label: "Solved this month" },
  { value: "avgPerStudent", label: "Average per student" },
  { value: "activeStudents", label: "Active students" },
];

// Map sort options to actual property names in UniversityData
const SORT_TO_PROPERTY_MAP: Record<SortOption, keyof UniversityData> = {
  totalSolved: "totalSolved",
  totalSolvedLast30: "totalSolvedLast30",
  avgPerStudent: "avgSolvedPerActiveStudent",
  activeStudents: "activeStudentCount",
};

const UniversityStandings = () => {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const [sortBy, setSortBy] = useState<SortOption>("totalSolved");
  const [searchQuery, setSearchQuery] = useState("");
  const [standingsData, setStandingsData] = useState<UniversityData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedRecords, setExpandedRecords] = useState<Record<string, boolean>>({});

  // Redirect to onboarding if user hasn't completed it
  useEffect(() => {
    if (userProfile && !userProfile.onboardingComplete) {
      navigate("/onboarding", { replace: true });
    }
  }, [userProfile, navigate]);

  const fetchStandingsData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const cacheDoc = await getDoc(
        doc(db, "universityStandingsCache", `main-${sortBy}`)
      );

      if (cacheDoc.exists()) {
        const data = cacheDoc.data();
        const universities = data?.universities;

        if (Array.isArray(universities)) {
          setStandingsData(universities);
        } else {
          console.error("Invalid standings data format:", data);
          setError("Standings data is malformed. Please try again later.");
          setStandingsData([]);
        }
      } else {
        setError("Standings data not available. Please try again later.");
        setStandingsData([]);
      }
    } catch (err) {
      console.error("Error fetching standings:", err);
      setError("Failed to load standings. Please try again later.");
      setStandingsData([]);
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  // Fetch standings data on mount or sort change
  useEffect(() => {
    fetchStandingsData();
  }, [fetchStandingsData]);

  // Client-side search filtering
  const filteredData = useMemo(() => {
    if (!Array.isArray(standingsData)) {
      return [];
    }

    if (!searchQuery || searchQuery.length < 2) {
      return standingsData;
    }

    const query = searchQuery.toLowerCase();
    return standingsData.filter(u =>
      u.universityName.toLowerCase().includes(query)
    );
  }, [standingsData, searchQuery]);

  const toggleRecordCard = (cardId: string) => {
    setExpandedRecords((prev) => ({
      ...prev,
      [cardId]: !prev[cardId],
    }));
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
      <div className="standings-header">
        <div className="standings-container">
          <h1 className="standings-title">University Standings</h1>
          <p className="standings-description">
            Compare universities across the platform
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="standings-controls">
        <div className="standings-container">
          <div className="controls-group">
            {/* Sort dropdown */}
            <div className="sort-control">
              <span className="sort-label">Sort by:</span>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                <SelectTrigger className="w-[220px] bg-card">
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

            {/* Search bar */}
            <div className="search-container">
              <Input
                type="text"
                placeholder="Search universities..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
              {searchQuery && filteredData.length > 0 && (
                <p className="search-hint">
                  Showing {filteredData.length} of {standingsData.length} universities
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="standings-list">
          <div className="standings-container">
            <div className="standings-grid">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton-item">
                  <div className="skeleton-content">
                    {/* Rank placeholder */}
                    <div className="skeleton-badge" />
                    {/* Logo placeholder */}
                    <div className="skeleton-logo" />
                    {/* Content placeholder */}
                    <div className="skeleton-text">
                      <div className="skeleton-line wide" />
                      <div className="skeleton-line" style={{ width: "60%" }} />
                    </div>
                    {/* Metric placeholder */}
                    <div style={{ marginLeft: "auto" }}>
                      <div className="skeleton-metric" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="standings-list">
          <div className="standings-container">
            <div className="error-state">
              <p className="error-text">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Rankings Section */}
      {!loading && !error && (
        <div className="standings-list">
          <div className="standings-container">
            {filteredData.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state-text">No universities found.</p>
              </div>
            ) : (
              <>
                {/* Podium for Top 3 */}
                {filteredData.length >= 3 && (
                  <div className="podium-section">
                    <h3 className="podium-title">Top 3 Universities</h3>
                    <div className="podium-container">
                      {filteredData.slice(0, 3).map((university) => {
                        const propertyName = SORT_TO_PROPERTY_MAP[sortBy];
                        const primaryMetric = {
                          label: SORT_OPTIONS.find(opt => opt.value === sortBy)?.label || "Metric",
                          value: university[propertyName],
                        };

                        const getPodiumPosition = (rank: number) => {
                          if (rank === 1) return { order: 2, height: "h-48" };
                          if (rank === 2) return { order: 1, height: "h-40" };
                          if (rank === 3) return { order: 3, height: "h-32" };
                          return { order: rank, height: "h-24" };
                        };

                        const getTrophyColor = (rank: number) => {
                          if (rank === 1) return "text-primary";
                          if (rank === 2) return "text-muted-foreground";
                          if (rank === 3) return "text-yellow-600";
                          return "text-muted-foreground";
                        };

                        const { order, height } = getPodiumPosition(university.rank);

                        return (
                          <div
                            key={university.universityName}
                            className="podium-item"
                            style={{ order }}
                            data-rank={university.rank}
                          >
                            <Trophy className={`podium-trophy ${getTrophyColor(university.rank)}`} />

                            <div className={`podium-card ${height}`}>
                              <img
                                src={university.universityLogo}
                                alt={university.universityName}
                                className="podium-logo"
                              />
                              <p className="podium-name">{university.universityName}</p>
                              <p className="podium-value">
                                {primaryMetric.value.toLocaleString()}
                              </p>
                              <p className="podium-label">{primaryMetric.label}</p>
                            </div>

                            <div className="podium-rank">
                              <span>#{university.rank}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Rest of Rankings - Vertical Stack */}
                {filteredData.length > 3 && (
                  <div className="rest-rankings-section">
                    <h3 className="rest-rankings-title">Full Rankings</h3>
                    <div className="rest-rankings-grid">
                      {filteredData.slice(3).map((university) => {
                        const propertyName = SORT_TO_PROPERTY_MAP[sortBy];
                        const primaryMetric = {
                          label: SORT_OPTIONS.find(opt => opt.value === sortBy)?.label || "Metric",
                          value: university[propertyName],
                        };

                        return (
                          <UniversityRankingCard
                            key={university.universityName}
                            rank={university.rank}
                            universityName={university.universityName}
                            universityLogo={university.universityLogo}
                            primaryMetric={primaryMetric}
                            stats={{
                              activeStudents: university.activeStudentCount,
                              totalLast30: university.totalSolvedLast30,
                              avgPerUser: university.avgSolvedPerActiveStudent,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Show all as cards if only 1-3 results */}
                {filteredData.length <= 3 && (
                  <div className="standings-grid">
                    {filteredData.map((university) => {
                      const propertyName = SORT_TO_PROPERTY_MAP[sortBy];
                      const primaryMetric = {
                        label: SORT_OPTIONS.find(opt => opt.value === sortBy)?.label || "Metric",
                        value: university[propertyName],
                      };

                      return (
                        <UniversityRankingCard
                          key={university.universityName}
                          rank={university.rank}
                          universityName={university.universityName}
                          universityLogo={university.universityLogo}
                          primaryMetric={primaryMetric}
                          stats={{
                            activeStudents: university.activeStudentCount,
                            totalLast30: university.totalSolvedLast30,
                            avgPerUser: university.avgSolvedPerActiveStudent,
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Records Section */}
      {!loading && !error && standingsData.length > 0 && (
        <div className="records-section">
          <div className="standings-container">
            <h2 className="records-title">Records</h2>
            <div className="records-grid">
              {/* Longest Streak Record */}
              {(() => {
                const champion = standingsData.reduce((max, u) =>
                  u.longestStreakRecord.value > max.longestStreakRecord.value ? u : max
                );
                const cardId = "longest-streak";
                return (
                  <RecordCard
                    key="longest-streak"
                    title="Longest Streak"
                    recordHolder={champion.longestStreakRecord}
                    universityName={champion.universityName}
                    universityLogo={champion.universityLogo}
                    icon={Trophy}
                    valueUnit="days"
                    isExpanded={!!expandedRecords[cardId]}
                    onToggle={() => toggleRecordCard(cardId)}
                  />
                );
              })()}

              {/* Current Streak Record */}
              {(() => {
                const champion = standingsData.reduce((max, u) =>
                  u.currentStreakLeader.value > max.currentStreakLeader.value ? u : max
                );
                const cardId = "current-streak";
                return (
                  <RecordCard
                    key="current-streak"
                    title="Current Streak"
                    recordHolder={champion.currentStreakLeader}
                    universityName={champion.universityName}
                    universityLogo={champion.universityLogo}
                    icon={Flame}
                    valueUnit="days"
                    isExpanded={!!expandedRecords[cardId]}
                    onToggle={() => toggleRecordCard(cardId)}
                  />
                );
              })()}

              {/* Total Solved Record */}
              {(() => {
                const champion = standingsData.reduce((max, u) =>
                  u.individualTotalSolvedRecord.value > max.individualTotalSolvedRecord.value ? u : max
                );
                const cardId = "total-solved";
                return (
                  <RecordCard
                    key="total-solved"
                    title="Total Solved"
                    recordHolder={champion.individualTotalSolvedRecord}
                    universityName={champion.universityName}
                    universityLogo={champion.universityLogo}
                    icon={Code2}
                    isExpanded={!!expandedRecords[cardId]}
                    onToggle={() => toggleRecordCard(cardId)}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default UniversityStandings;
