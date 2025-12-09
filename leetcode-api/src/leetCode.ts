import { Response } from 'express';
import fetchUserDetails from './controllers/fetchUserDetails';
import * as queries from './gql';
import * as formatters from './utils/formatters';
import { TransformedUserDataRequest } from './types';

export const userData = (req: TransformedUserDataRequest, res: Response) => {
  fetchUserDetails(
    { username: req.body.username },
    res,
    queries.userProfileQuery,
    formatters.formatUserData,
  );
};

export const userBadges = (req: TransformedUserDataRequest, res: Response) => {
  fetchUserDetails(
    { username: req.body.username },
    res,
    queries.userProfileQuery,
    formatters.formatBadgesData,
  );
};

export const solvedProblem = (
  req: TransformedUserDataRequest,
  res: Response,
) => {
  fetchUserDetails(
    { username: req.body.username },
    res,
    queries.userProfileQuery,
    formatters.formatSolvedProblemsData,
  );
};

export const userContest = (req: TransformedUserDataRequest, res: Response) => {
  fetchUserDetails(
    { username: req.body.username },
    res,
    queries.contestQuery,
    formatters.formatContestData,
  );
};

export const userContestHistory = (
  req: TransformedUserDataRequest,
  res: Response,
) => {
  fetchUserDetails(
    { username: req.body.username },
    res,
    queries.contestQuery,
    formatters.formatContestHistoryData,
  );
};

export const acSubmission = (
  req: TransformedUserDataRequest,
  res: Response,
) => {
  const limit = req.body.limit ?? 20;

  fetchUserDetails(
    { username: req.body.username, limit },
    res,
    queries.acSubmissionQuery,
    formatters.formatAcSubmissionData,
  );
};

export const calendar = (req: TransformedUserDataRequest, res: Response) => {
  const year = req.body.year ?? new Date().getFullYear();

  fetchUserDetails(
    { username: req.body.username, year },
    res,
    queries.userProfileCalendarQuery,
    formatters.formatSubmissionCalendarData,
  );
};

export const userProfile = (req: TransformedUserDataRequest, res: Response) => {
  fetchUserDetails(
    { username: req.body.username },
    res,
    queries.getUserProfileQuery,
    formatters.formatUserProfileData,
  );
};
