/**
 * Utility functions for leaderboard caching and sorting
 */

export type SortMetric = 'currentStreak' | 'totalSolved' | 'solvedLast30' | 'longestStreak';

export interface RawLeaderboardUser {
  uid: string;
  displayName?: string;
  avatar?: string | null;
  university?: string;
  totalSolved?: number;
  solvedLast30?: number;
  currentStreak?: number;
  longestStreak?: number;
  leetcodeProfilePublic?: boolean;
  username?: string;
  degreeLevel?: string;
  program?: string;
  graduationYear?: number;
  [key: string]: any; // Allow additional properties from Firestore
}

export interface LeaderboardUser {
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
  leetcodeUsername: string | null; // null if leetcodeProfilePublic is false
  degreeLevel?: string;
  program?: string;
  graduationYear?: number;
}

export const UNIVERSITY_LOGOS: Record<string, string> = {
  'University of Alberta': '/university-logos/ualberta.png',
  'University of Calgary': '/university-logos/ucalgary.jpeg',
  'University of Waterloo': '/university-logos/uwaterloo.webp',
  'University of Toronto': '/university-logos/utoronto.png',
  'University of British Columbia': '/university-logos/ubc.png',
  'Simon Fraser University': '/university-logos/sfu.png',
  'York University': '/university-logos/yorku.png',
  'University of Ottawa': '/university-logos/uottawa.svg',
  'Ontario Tech University': '/university-logos/ontariotechu.png',
  'Toronto Metropolitan University': '/university-logos/tmu.png',
  'McGill University': '/university-logos/mcgill.svg',
  'McMaster University': '/university-logos/mcmaster.svg',
};

/**
 * Utility to split array into chunks
 */
export function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

/**
 * Utility to sleep for specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Build sorted leaderboard from users array
 * Assigns ranks with tie-breaking (same metric = same rank)
 */
export function buildSortedLeaderboard(
  users: RawLeaderboardUser[],
  metric: SortMetric
): LeaderboardUser[] {
  // Sort by metric (descending), then by displayName (ascending) for ties
  const sorted = users.sort((a, b) => {
    const metricDiff = (b[metric] || 0) - (a[metric] || 0);
    if (metricDiff !== 0) return metricDiff;
    return (a.displayName || '').localeCompare(b.displayName || '');
  });

  // Assign ranks (ties get same rank, next rank skips)
  let currentRank = 1;
  const rankedUsers: LeaderboardUser[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const user = sorted[i];

    // Check if this user's metric is different from previous
    if (i > 0 && user[metric] !== sorted[i - 1][metric]) {
      currentRank = i + 1;
    }

    rankedUsers.push({
      rank: currentRank,
      uid: user.uid,
      displayName: user.displayName || 'Unknown',
      avatar: user.avatar || null,
      university: user.university || 'Unknown',
      universityLogo: user.university ? (UNIVERSITY_LOGOS[user.university] || null) : null,
      totalSolved: user.totalSolved || 0,
      solvedLast30: user.solvedLast30 || 0,
      currentStreak: user.currentStreak || 0,
      longestStreak: user.longestStreak || 0,
      leetcodeUsername: user.leetcodeProfilePublic ? (user.username || null) : null,
      degreeLevel: user.degreeLevel,
      program: user.program,
      graduationYear: user.graduationYear,
    });
  }

  return rankedUsers;
}
