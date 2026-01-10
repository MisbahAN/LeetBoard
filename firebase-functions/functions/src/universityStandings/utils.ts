import {SUPPORTED_UNIVERSITIES} from "../constants/universities";

export type SortMetric =
  | "totalSolved"
  | "totalSolvedLast30"
  | "avgPerStudent"
  | "activeStudents";

export interface RecordHolder {
  value: number;
  userId: string;
  displayName: string;
  leetcodeUsername: string | null;
  avatar: string | null;
  isPublic: boolean;
}

export interface UniversityStanding {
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

/**
 * Get university logo from university name
 */
export function getUniversityLogo(universityName: string): string {
  const uni = SUPPORTED_UNIVERSITIES.find(u => u.name === universityName);
  return uni?.logo || "";
}

/**
 * Build sorted leaderboard by metric
 */
export function buildSortedStandings(
  standings: UniversityStanding[],
  metric: SortMetric
): UniversityStanding[] {
  // Map sort metric to actual property name
  const getMetricValue = (standing: UniversityStanding): number => {
    switch (metric) {
      case "avgPerStudent":
        return standing.avgSolvedPerActiveStudent;
      case "activeStudents":
        return standing.activeStudentCount;
      default:
        return standing[metric];
    }
  };

  // Sort descending by metric
  const sorted = [...standings].sort((a, b) => {
    const aValue = getMetricValue(a);
    const bValue = getMetricValue(b);

    if (bValue !== aValue) {
      return bValue - aValue;
    }

    // Tie-breaker: alphabetical by university name
    return a.universityName.localeCompare(b.universityName);
  });

  // Assign ranks (handle ties)
  let currentRank = 1;
  return sorted.map((standing, index) => {
    if (index > 0 && getMetricValue(standing) !== getMetricValue(sorted[index - 1])) {
      currentRank = index + 1;
    }
    return {...standing, rank: currentRank};
  });
}
