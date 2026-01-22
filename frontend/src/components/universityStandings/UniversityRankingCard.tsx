import { Trophy } from "lucide-react";
import "./UniversityRankingCard.css";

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
        <div className="ranking-badge rank-1">
          <Trophy className="w-6 h-6" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="ranking-badge rank-2">
          <Trophy className="w-6 h-6" />
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="ranking-badge rank-3">
          <Trophy className="w-6 h-6" />
        </div>
      );
    }
    return (
      <div className="ranking-badge rank-other">
        {rank}
      </div>
    );
  };

  return (
    <div className="university-ranking-card">
      {/* Gradient border background */}
      <div className="card-glow"></div>

      <div className="card-content">
        {/* Header: Rank + University */}
        <div className="card-header">
          {getRankDisplay()}
          <div className="university-info">
            {universityLogo && (
              <img
                src={universityLogo}
                alt={universityName}
                className="university-logo"
              />
            )}
            <h3 className="university-name">{universityName}</h3>
          </div>
        </div>

        {/* Primary Metric */}
        <div className="primary-metric">
          <p className="metric-value">
            {primaryMetric.value.toLocaleString()}
          </p>
          <p className="metric-label">{primaryMetric.label}</p>
        </div>

        {/* Supplementary Stats */}
        <div className="stats-grid">
          <div className="stat-item">
            <p className="stat-value">{stats.activeStudents}</p>
            <p className="stat-label">Active Students</p>
          </div>
          <div className="stat-item">
            <p className="stat-value">{stats.totalLast30}</p>
            <p className="stat-label">This Month</p>
          </div>
          <div className="stat-item">
            <p className="stat-value">{stats.avgPerUser}</p>
            <p className="stat-label">Avg/Student</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UniversityRankingCard;
