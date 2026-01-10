import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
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
        <h1 className="text-2xl font-bold">University Standings</h1>
        <p className="text-sm text-muted-foreground">
          Compare universities across the platform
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
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search universities..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-card"
            />
            {searchQuery && filteredData.length > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                Showing {filteredData.length} of {standingsData.length} universities
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="bg-card rounded-xl border border-border p-6 animate-pulse"
              >
                <div className="flex items-center gap-4">
                  {/* Rank placeholder */}
                  <div className="w-8 h-8 bg-muted rounded" />
                  {/* Logo placeholder */}
                  <div className="w-12 h-12 bg-muted rounded" />
                  {/* Content placeholder */}
                  <div className="flex-1 space-y-3">
                    <div className="h-5 bg-muted rounded w-1/3" />
                    <div className="flex gap-4">
                      <div className="h-4 bg-muted rounded w-24" />
                      <div className="h-4 bg-muted rounded w-24" />
                      <div className="h-4 bg-muted rounded w-24" />
                    </div>
                  </div>
                  {/* Metric placeholder */}
                  <div className="text-right space-y-2">
                    <div className="h-6 bg-muted rounded w-16 ml-auto" />
                    <div className="h-3 bg-muted rounded w-20 ml-auto" />
                  </div>
                </div>
              </div>
            ))}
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

      {/* Rankings Section */}
      {!loading && !error && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <div className="space-y-4">
            {filteredData.length === 0 ? (
              <div className="bg-card rounded-xl border border-border p-12 text-center">
                <p className="text-muted-foreground">No universities found.</p>
              </div>
            ) : (
              filteredData.map((university) => {
                // Get primary metric value and label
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
              })
            )}
          </div>
        </div>
      )}

      {/* Records Section */}
      {!loading && !error && standingsData.length > 0 && (
        <div className="max-w-5xl mx-auto px-4 pb-8">
          <h2 className="text-xl font-bold mb-4">Records</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Longest Streak Record */}
            {(() => {
              const champion = standingsData.reduce((max, u) =>
                u.longestStreakRecord.value > max.longestStreakRecord.value ? u : max
              );
              return (
                <RecordCard
                  title="Longest Streak"
                  recordHolder={champion.longestStreakRecord}
                  universityName={champion.universityName}
                  universityLogo={champion.universityLogo}
                  icon="flame"
                  valueUnit="days"
                />
              );
            })()}

            {/* Current Streak Record */}
            {(() => {
              const champion = standingsData.reduce((max, u) =>
                u.currentStreakLeader.value > max.currentStreakLeader.value ? u : max
              );
              return (
                <RecordCard
                  title="Current Streak"
                  recordHolder={champion.currentStreakLeader}
                  universityName={champion.universityName}
                  universityLogo={champion.universityLogo}
                  icon="flame"
                  valueUnit="days"
                />
              );
            })()}

            {/* Total Solved Record */}
            {(() => {
              const champion = standingsData.reduce((max, u) =>
                u.individualTotalSolvedRecord.value > max.individualTotalSolvedRecord.value ? u : max
              );
              return (
                <RecordCard
                  title="Total Solved"
                  recordHolder={champion.individualTotalSolvedRecord}
                  universityName={champion.universityName}
                  universityLogo={champion.universityLogo}
                  icon="trophy"
                />
              );
            })()}
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default UniversityStandings;
