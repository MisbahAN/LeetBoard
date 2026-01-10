import { Trophy } from "lucide-react";

interface UniversityRankingCardProps {
  rank: number;
  universityName: string;
  universityLogo: string;
  primaryMetric: {
    label: string;
    value: number;
  };
  stats: {
    activeStudents: number;
    totalLast30: number;
    avgPerUser: number;
  };
}

const UniversityRankingCard = ({
  rank,
  universityName,
  universityLogo,
  primaryMetric,
  stats,
}: UniversityRankingCardProps) => {
  const getRankDisplay = () => {
    if (rank === 1) {
      return (
        <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
          <Trophy className="w-6 h-6 text-primary" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
          <Trophy className="w-6 h-6 text-muted-foreground" />
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-12 h-12 rounded-full bg-medium/20 flex items-center justify-center">
          <Trophy className="w-6 h-6 text-medium" />
        </div>
      );
    }
    return (
      <div className="w-12 h-12 flex items-center justify-center text-2xl font-bold text-muted-foreground">
        {rank}
      </div>
    );
  };

  return (
    <div className="bg-card rounded-xl border border-border p-6 hover:border-primary/50 transition-colors">
      {/* Header: Rank + University */}
      <div className="flex items-center gap-4 mb-6">
        {getRankDisplay()}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {universityLogo && (
            <img
              src={universityLogo}
              alt={universityName}
              className="w-10 h-10 object-contain flex-shrink-0"
            />
          )}
          <h3 className="text-lg font-semibold truncate">{universityName}</h3>
        </div>
      </div>

      {/* Primary Metric */}
      <div className="text-center mb-6">
        <p className="text-4xl font-bold text-primary mb-1">
          {primaryMetric.value.toLocaleString()}
        </p>
        <p className="text-sm text-muted-foreground">{primaryMetric.label}</p>
      </div>

      {/* Supplementary Stats */}
      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
        <div className="text-center">
          <p className="text-lg font-semibold">{stats.activeStudents}</p>
          <p className="text-xs text-muted-foreground">Active Students</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold">{stats.totalLast30}</p>
          <p className="text-xs text-muted-foreground">This Month</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold">{stats.avgPerUser}</p>
          <p className="text-xs text-muted-foreground">Avg/Student</p>
        </div>
      </div>
    </div>
  );
};

export default UniversityRankingCard;
