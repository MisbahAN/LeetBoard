import { Request } from 'express';

export type FetchUserDataRequest = Request<
  { username: string },
  unknown,
  { username?: string; limit?: number; year?: number },
  { limit?: number; year?: number }
>;

export type TransformedUserDataRequest = Request<
  Record<string, never>,
  unknown,
  { username: string; limit?: number; year?: number }
>;

export interface Badge {
  name: string;
  icon: string;
}

interface SubmissionStat {
  difficulty: string;
  count: number;
  submissions: number;
}

export interface Submission {
  title: string;
  titleSlug: string;
  timestamp: string;
  statusDisplay: string;
  lang: string;
}

export interface UserProfileData {
  matchedUser: {
    username: string;
    profile: {
      realName: string;
      userAvatar: string;
      birthday?: string;
      ranking: number;
      reputation: number;
      websites: string[];
      countryName?: string;
      company?: string;
      school?: string;
      skillTags: string[];
      aboutMe?: string;
    };
    badges: Badge[];
    upcomingBadges: Badge[];
    activeBadge: Badge | null;
    githubUrl?: string;
    twitterUrl?: string;
    linkedinUrl?: string;
    submitStats: {
      totalSubmissionNum: SubmissionStat[];
      acSubmissionNum: SubmissionStat[];
    };
  };
  recentSubmissionList: Submission[];
}

export interface ContestData {
  userContestRanking: {
    attendedContestsCount: number;
    rating: number;
    globalRanking: number;
    totalParticipants: number;
    topPercentage: number;
    badge?: Badge;
  } | null;
  userContestRankingHistory: Array<{
    attended: boolean;
    rating: number;
    ranking: number;
    trendDirection: string;
    problemsSolved: number;
    totalProblems: number;
    finishTimeInSeconds: number;
    contest: {
      title: string;
      startTime: number;
    };
  }>;
}

export interface CalendarData {
  matchedUser: {
    userCalendar: {
      activeYears: number[];
      streak: number;
      totalActiveDays: number;
      dccBadges: Array<{
        timestamp: number;
        badge: Badge;
      }>;
      submissionCalendar: string;
    };
  };
}

export interface AcSubmissionData {
  recentAcSubmissionList: Submission[];
}
