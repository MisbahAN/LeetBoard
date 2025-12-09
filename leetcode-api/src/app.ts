import express, { NextFunction, Response } from "express";
import cors from "cors";
import apicache from "apicache";
import * as leetcode from "./leetCode";
import { FetchUserDataRequest } from "./types";
import requireApiKey from "./middleware/apiKey";

const app = express();
const cache = apicache.middleware;

app.use(cors());
app.use(requireApiKey);
app.use(cache("5 minutes"));
app.use((req: express.Request, _res: Response, next: NextFunction) => {
  console.log("Requested URL:", req.originalUrl);
  next();
});

app.get("/", (_req, res) => {
  res.json({
    apiOverview:
      "LeetBoard LeetCode API exposes the endpoints used by the main app.",
    routes: {
      "/:username": "Get profile basics",
      "/:username/profile": "Get extended profile and stats",
      "/:username/badges": "List badges",
      "/:username/solved": "Solved counts",
      "/:username/contest": "Contest overview",
      "/:username/contest/history": "Contest history",
      "/:username/acSubmission": "Recent accepted submissions (?limit=number)",
      "/:username/calendar": "Submission calendar (?year=YYYY)",
    },
  });
});

app.use(
  "/:username*",
  (req: FetchUserDataRequest, _res: Response, next: NextFunction) => {
    req.body = {
      username: req.params.username,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      year: req.query.year ? Number(req.query.year) : undefined,
    };
    next();
  }
);

app.get("/:username", leetcode.userData);
app.get("/:username/profile", leetcode.userProfile);
app.get("/:username/badges", leetcode.userBadges);
app.get("/:username/solved", leetcode.solvedProblem);
app.get("/:username/calendar", leetcode.calendar);
app.get("/:username/acSubmission", leetcode.acSubmission);
app.get("/:username/contest", leetcode.userContest);
app.get("/:username/contest/history", leetcode.userContestHistory);

export default app;
