import {
  AcSubmissionData,
  CalendarData,
  ContestData,
  UserProfileData,
} from '../types';

export const formatUserData = (data: UserProfileData) => ({
  username: data.matchedUser.username,
  name: data.matchedUser.profile.realName,
  birthday: data.matchedUser.profile.birthday,
  avatar: data.matchedUser.profile.userAvatar,
  ranking: data.matchedUser.profile.ranking,
  reputation: data.matchedUser.profile.reputation,
  gitHub: data.matchedUser.githubUrl,
  twitter: data.matchedUser.twitterUrl,
  linkedIN: data.matchedUser.linkedinUrl,
  website: data.matchedUser.profile.websites,
  country: data.matchedUser.profile.countryName,
  company: data.matchedUser.profile.company,
  school: data.matchedUser.profile.school,
  skillTags: data.matchedUser.profile.skillTags,
  about: data.matchedUser.profile.aboutMe,
});

export const formatBadgesData = (data: UserProfileData) => ({
  badgesCount: data.matchedUser.badges.length,
  badges: data.matchedUser.badges,
  upcomingBadges: data.matchedUser.upcomingBadges,
  activeBadge: data.matchedUser.activeBadge,
});

export const formatContestData = (data: ContestData) => ({
  contestAttend: data.userContestRanking?.attendedContestsCount,
  contestRating: data.userContestRanking?.rating,
  contestGlobalRanking: data.userContestRanking?.globalRanking,
  totalParticipants: data.userContestRanking?.totalParticipants,
  contestTopPercentage: data.userContestRanking?.topPercentage,
  contestBadges: data.userContestRanking?.badge,
  contestParticipation: data.userContestRankingHistory.filter(
    (history) => history.attended,
  ),
});

export const formatContestHistoryData = (data: ContestData) => ({
  count: data.userContestRankingHistory.length,
  contestHistory: data.userContestRankingHistory,
});

export const formatSolvedProblemsData = (data: UserProfileData) => ({
  solvedProblem: data.matchedUser.submitStats.acSubmissionNum[0]?.count,
  easySolved: data.matchedUser.submitStats.acSubmissionNum[1]?.count,
  mediumSolved: data.matchedUser.submitStats.acSubmissionNum[2]?.count,
  hardSolved: data.matchedUser.submitStats.acSubmissionNum[3]?.count,
  totalSubmissionNum: data.matchedUser.submitStats.totalSubmissionNum,
  acSubmissionNum: data.matchedUser.submitStats.acSubmissionNum,
});

export const formatAcSubmissionData = (data: AcSubmissionData) => ({
  count: data.recentAcSubmissionList.length,
  submission: data.recentAcSubmissionList,
});

export const formatSubmissionCalendarData = (data: CalendarData) => ({
  activeYears: data.matchedUser.userCalendar.activeYears,
  streak: data.matchedUser.userCalendar.streak,
  totalActiveDays: data.matchedUser.userCalendar.totalActiveDays,
  dccBadges: data.matchedUser.userCalendar.dccBadges,
  submissionCalendar: data.matchedUser.userCalendar.submissionCalendar,
});

export const formatUserProfileData = (data: any) => ({
  totalSolved: data.matchedUser.submitStats.acSubmissionNum[0]?.count,
  totalSubmissions: data.matchedUser.submitStats.totalSubmissionNum,
  totalQuestions: data.allQuestionsCount[0]?.count,
  easySolved: data.matchedUser.submitStats.acSubmissionNum[1]?.count,
  totalEasy: data.allQuestionsCount[1]?.count,
  mediumSolved: data.matchedUser.submitStats.acSubmissionNum[2]?.count,
  totalMedium: data.allQuestionsCount[2]?.count,
  hardSolved: data.matchedUser.submitStats.acSubmissionNum[3]?.count,
  totalHard: data.allQuestionsCount[3]?.count,
  ranking: data.matchedUser.profile.ranking,
  contributionPoint: data.matchedUser.contributions.points,
  reputation: data.matchedUser.profile.reputation,
  submissionCalendar: JSON.parse(data.matchedUser.submissionCalendar ?? '{}'),
  recentSubmissions: data.recentSubmissionList,
});
