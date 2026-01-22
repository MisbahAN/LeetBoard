import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Trophy, Flame, Code2, ArrowRight } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import RecordCard from "@/components/universityStandings/RecordCard";
import "./UniversityStandingsPreviewSection.css";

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

const UniversityStandingsPreviewSection = () => {
  const navigate = useNavigate();
  const [topUniversities, setTopUniversities] = useState<UniversityData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const cacheDoc = await getDoc(
          doc(db, "universityStandingsCache", "main-totalSolved")
        );

        if (cacheDoc.exists()) {
          const data = cacheDoc.data();
          const universities = data?.universities || [];
          setTopUniversities(universities.slice(0, 3));
        }
      } catch (err) {
        console.error("Error fetching university standings preview:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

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

  return (
    <section id="university-standings-preview" className="h-screen py-20 px-4 bg-background flex items-center">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">
            university standings
          </h2>
          <p className="text-muted-foreground">
            See which universities dominate the leaderboards
          </p>
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading standings...
          </div>
        ) : topUniversities.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No standings data available
          </div>
        ) : (
          <>
            <div className="mb-16">
              <h3 className="text-xl font-semibold text-center mb-8">Top 3 Universities</h3>
              <div className="podium-container flex items-end justify-center gap-4 md:gap-8">
                {topUniversities.slice(0, 3).map((university) => {
                  const { order, height } = getPodiumPosition(university.rank);

                  return (
                    <div
                      key={university.universityName}
                      className="podium-item flex flex-col items-center"
                      style={{ order }}
                      data-rank={university.rank}
                    >
                      <Trophy className={`podium-trophy w-8 h-8 mb-2 ${getTrophyColor(university.rank)}`} />

                      <div className={`podium-card ${height} rounded-lg border border-border p-4 flex flex-col items-center justify-center w-32 md:w-40`}>
                        <img
                          src={university.universityLogo}
                          alt={university.universityName}
                          className="podium-logo w-12 h-12 object-contain mb-2"
                        />
                        <p className="podium-name text-sm font-medium text-center line-clamp-2 mb-2">
                          {university.universityName}
                        </p>
                        <p className="podium-value text-2xl font-bold text-primary">
                          {university.totalSolved.toLocaleString()}
                        </p>
                        <p className="podium-label text-xs text-muted-foreground">Total Solved</p>
                      </div>

                      <div className="podium-rank bg-card border border-border rounded-lg px-4 py-2 w-32 md:w-40 text-center mt-2">
                        <span className="text-lg font-bold">#{university.rank}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mb-12">
              <h3 className="text-xl font-semibold text-center mb-8">Record Holders</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start justify-items-stretch">
                {(() => {
                  const longestStreakChampion = topUniversities.reduce((max, u) =>
                    u.longestStreakRecord.value > max.longestStreakRecord.value ? u : max
                  , topUniversities[0]);

                  return (
                    <RecordCard
                      key="preview-longest-streak"
                      title="Longest Streak"
                      recordHolder={longestStreakChampion.longestStreakRecord}
                      universityName={longestStreakChampion.universityName}
                      universityLogo={longestStreakChampion.universityLogo}
                      icon={Trophy}
                      valueUnit="days"
                    />
                  );
                })()}

                {(() => {
                  const currentStreakChampion = topUniversities.reduce((max, u) =>
                    u.currentStreakLeader.value > max.currentStreakLeader.value ? u : max
                  , topUniversities[0]);

                  return (
                    <RecordCard
                      key="preview-current-streak"
                      title="Current Streak"
                      recordHolder={currentStreakChampion.currentStreakLeader}
                      universityName={currentStreakChampion.universityName}
                      universityLogo={currentStreakChampion.universityLogo}
                      icon={Flame}
                      valueUnit="days"
                    />
                  );
                })()}

                {(() => {
                  const totalSolvedChampion = topUniversities.reduce((max, u) =>
                    u.individualTotalSolvedRecord.value > max.individualTotalSolvedRecord.value ? u : max
                  , topUniversities[0]);

                  return (
                    <RecordCard
                      key="preview-total-solved"
                      title="Total Solved"
                      recordHolder={totalSolvedChampion.individualTotalSolvedRecord}
                      universityName={totalSolvedChampion.universityName}
                      universityLogo={totalSolvedChampion.universityLogo}
                      icon={Code2}
                    />
                  );
                })()}
              </div>
            </div>

            <div className="text-center">
              <Button
                onClick={() => navigate("/university-standings")}
                size="lg"
                className="gap-2"
              >
                View Full Standings
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default UniversityStandingsPreviewSection;
