# Endpoint Output Reference

Concrete examples of every LeetBoard API endpoint deployed at `https://leetboard-ccvm.onrender.com`. All examples below target the `misbahan` profile so you can quickly compare payloads.

> Render free tier apps spin down when idle, so expect the first request after a quiet period to take ~30 seconds as the service cold starts. Subsequent calls are fast.

## Calling the API

- Send the required `x-api-key` header with your secret (value omitted here on purpose).
- Substitute any LeetCode username you want to inspect, though `misbahan` matches these samples.

```bash
curl -H "x-api-key: <your-api-key>" https://leetboard-ccvm.onrender.com/misbahan
```

---

## `/:username` - Profile Summary

```bash
curl -H "x-api-key: <your-api-key>" https://leetboard-ccvm.onrender.com/misbahan
```

```json
{
  "username": "misbahan",
  "name": "Misbah Ahmed Nauman",
  "birthday": "5/23/2005",
  "avatar": "https://assets.leetcode.com/users/misbahan/avatar_1740070728.png",
  "ranking": 415159,
  "reputation": 2,
  "gitHub": "https://github.com/MisbahAN",
  "twitter": "https://x.com/Misbah65533272",
  "linkedIN": "https://linkedin.com/in/misbahan",
  "website": ["https://misbahan.com/"],
  "country": "Canada",
  "company": null,
  "school": "University of Alberta",
  "skillTags": [],
  "about": "Year 3 Software Engineer"
}
```

---

## `/:username/profile` - Full Profile Snapshot

```bash
curl -H "x-api-key: <your-api-key>" https://leetboard-ccvm.onrender.com/misbahan/profile
```

```json
{
  "totalSolved": 300,
  "totalSubmissions": [
    { "difficulty": "All", "count": 300, "submissions": 687 },
    { "difficulty": "Easy", "count": 111, "submissions": 273 },
    { "difficulty": "Medium", "count": 171, "submissions": 385 },
    { "difficulty": "Hard", "count": 18, "submissions": 29 }
  ],
  "totalQuestions": 3778,
  "easySolved": 111,
  "totalEasy": 917,
  "mediumSolved": 171,
  "totalMedium": 1969,
  "hardSolved": 18,
  "totalHard": 892,
  "ranking": 415159,
  "contributionPoint": 389,
  "reputation": 2,
  "submissionCalendar": {
    "1741824000": 5,
    "1742601600": 3,
    "1742688000": 1,
    "1742774400": 2,
    "1746662400": 1
  },
  "recentSubmissions": [
    {
      "title": "Array Partition",
      "titleSlug": "array-partition",
      "timestamp": "1765457337",
      "statusDisplay": "Accepted",
      "lang": "python3"
    },
    {
      "title": "Two Sum",
      "titleSlug": "two-sum",
      "timestamp": "1765448268",
      "statusDisplay": "Accepted",
      "lang": "python3"
    },
    {
      "title": "Count Odd Numbers in an Interval Range",
      "titleSlug": "count-odd-numbers-in-an-interval-range",
      "timestamp": "1765373210",
      "statusDisplay": "Accepted",
      "lang": "python3"
    }
  ]
}
```

_Only the first few `submissionCalendar` keys and `recentSubmissions` entries are shown here; the live response includes the entire datasets._

---

## `/:username/badges` - Earned & Upcoming Badges

```bash
curl -H "x-api-key: <your-api-key>" https://leetboard-ccvm.onrender.com/misbahan/badges
```

```json
{
  "badgesCount": 2,
  "badges": [
    {
      "id": "7893545",
      "displayName": "100 Days Badge 2025",
      "icon": "https://assets.leetcode.com/static_assets/others/lg25100.png",
      "creationDate": "2025-08-22"
    },
    {
      "id": "7383820",
      "displayName": "50 Days Badge 2025",
      "icon": "https://assets.leetcode.com/static_assets/others/lg2550.png",
      "creationDate": "2025-06-29"
    }
  ],
  "upcomingBadges": [
    {
      "name": "Dec LeetCoding Challenge",
      "icon": "/static/images/badges/dcc-2025-12.png"
    },
    {
      "name": "Jan LeetCoding Challenge",
      "icon": "/static/images/badges/dcc-2026-1.png"
    },
    {
      "name": "Feb LeetCoding Challenge",
      "icon": "/static/images/badges/dcc-2026-2.png"
    }
  ],
  "activeBadge": {
    "id": "7383820",
    "displayName": "50 Days Badge 2025",
    "icon": "https://assets.leetcode.com/static_assets/others/lg2550.png",
    "creationDate": "2025-06-29"
  }
}
```

---

## `/:username/solved` - Solved & Submission Counts

```bash
curl -H "x-api-key: <your-api-key>" https://leetboard-ccvm.onrender.com/misbahan/solved
```

```json
{
  "solvedProblem": 300,
  "easySolved": 111,
  "mediumSolved": 171,
  "hardSolved": 18,
  "totalSubmissionNum": [
    { "difficulty": "All", "count": 300, "submissions": 687 },
    { "difficulty": "Easy", "count": 111, "submissions": 273 },
    { "difficulty": "Medium", "count": 171, "submissions": 385 },
    { "difficulty": "Hard", "count": 18, "submissions": 29 }
  ],
  "acSubmissionNum": [
    { "difficulty": "All", "count": 300, "submissions": 606 },
    { "difficulty": "Easy", "count": 111, "submissions": 241 },
    { "difficulty": "Medium", "count": 171, "submissions": 339 },
    { "difficulty": "Hard", "count": 18, "submissions": 26 }
  ]
}
```

---

## `/:username/acSubmission` - Recent Accepted Submissions

Add the optional `?limit=` query to cap the list (defaults to 20).

```bash
curl -H "x-api-key: <your-api-key>" "https://leetboard-ccvm.onrender.com/misbahan/acSubmission?limit=10"
```

```json
{
  "count": 10,
  "submission": [
    {
      "title": "Array Partition",
      "titleSlug": "array-partition",
      "timestamp": "1765457337",
      "statusDisplay": "Accepted",
      "lang": "python3"
    },
    {
      "title": "Two Sum",
      "titleSlug": "two-sum",
      "timestamp": "1765448268",
      "statusDisplay": "Accepted",
      "lang": "python3"
    },
    {
      "title": "Count Odd Numbers in an Interval Range",
      "titleSlug": "count-odd-numbers-in-an-interval-range",
      "timestamp": "1765373210",
      "statusDisplay": "Accepted",
      "lang": "python3"
    },
    {
      "title": "Kth Largest Element in an Array",
      "titleSlug": "kth-largest-element-in-an-array",
      "timestamp": "1765154854",
      "statusDisplay": "Accepted",
      "lang": "python3"
    },
    {
      "title": "Best Time to Buy and Sell Stock",
      "titleSlug": "best-time-to-buy-and-sell-stock",
      "timestamp": "1765154553",
      "statusDisplay": "Accepted",
      "lang": "python3"
    }
  ]
}
```

---

## `/:username/contest` - Contest Overview

```bash
curl -H "x-api-key: <your-api-key>" https://leetboard-ccvm.onrender.com/misbahan/contest
```

```json
{
  "contestParticipation": []
}
```

Misbah hasn’t entered any contests yet, so ranking and rating fields are absent. Once a user participates, you’ll also see `contestAttend`, `contestRating`, `contestGlobalRanking`, and related stats.

---

## `/:username/contest/history` - All Contest History

```bash
curl -H "x-api-key: <your-api-key>" https://leetboard-ccvm.onrender.com/misbahan/contest/history
```

```json
{
  "count": 636,
  "contestHistory": [
    {
      "attended": false,
      "rating": 1500,
      "ranking": 0,
      "trendDirection": "NONE",
      "problemsSolved": 0,
      "totalProblems": 3,
      "finishTimeInSeconds": 0,
      "contest": {
        "title": "Weekly Contest 2",
        "startTime": 1472347800
      }
    },
    {
      "attended": false,
      "rating": 1500,
      "ranking": 0,
      "trendDirection": "NONE",
      "problemsSolved": 0,
      "totalProblems": 4,
      "finishTimeInSeconds": 0,
      "contest": {
        "title": "Weekly Contest 3",
        "startTime": 1472990400
      }
    }
  ]
}
```

The actual response includes the full chronological list of 636 contests.

---

## `/:username/calendar` - Submission Calendar

Specify `?year=` to inspect another time period (defaults to the current year).

```bash
curl -H "x-api-key: <your-api-key>" "https://leetboard-ccvm.onrender.com/misbahan/calendar?year=2025"
```

```json
{
  "activeYears": [2025],
  "streak": 49,
  "totalActiveDays": 164,
  "dccBadges": [],
  "submissionCalendar": "{\"1741824000\": 5, \"1742601600\": 3, \"1742688000\": 1, \"1742774400\": 2, \"1746662400\": 1, \"1747180800\": 1}"
}
```

`submissionCalendar` is returned as a JSON string (matching LeetCode’s GraphQL response). Run `JSON.parse`/`JSON.parse()` on it if you need the timestamp-to-count map as an object.
