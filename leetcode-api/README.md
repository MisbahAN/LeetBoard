<h1 align="center">LeetBoard LeetCode API</h1>

<p align="center">
  <strong>Minimal LeetCode profile API that powers the LeetBoard dashboard</strong>
</p>

## About

This service has the eight endpoints used by LeetBoard. Every route proxies LeetCode's public GraphQL API, reformats the response, and exposes just the data the app needs — nothing more.

Production deployments currently run at `https://leetboard-ccvm.onrender.com`, protected by the required `x-api-key` header.

## Run locally ⚙️

```bash
npm install
LEETBOARD_API_SECRET=<your-secret> npm run dev
```

Set `PORT` to override the default `3000`.

### Test with curl

With the dev server running, hit any endpoint by sending the same secret in the `x-api-key` header:

```bash
curl \
  -H "x-api-key: <your-secret>" \
  http://localhost:3000/<username>
```

## Endpoints

| Details               | Endpoint                     | Description                                                      |
| :-------------------- | :--------------------------- | :--------------------------------------------------------------- |
| Profile summary       | `/:username`                 | Basic profile information (name, avatar, socials, location, etc) |
| Full profile snapshot | `/:username/profile`         | Combined stats, submissions, calendar, and ranking               |
| Badges                | `/:username/badges`          | Earned, upcoming, and active badges                              |
| Solved counts         | `/:username/solved`          | Total solved plus per-difficulty breakdown                       |
| Contest overview      | `/:username/contest`         | Current rating, participation count, and ranking                 |
| Contest history       | `/:username/contest/history` | Chronological list of appearances and placements                 |
| Accepted submissions  | `/:username/acSubmission`    | Latest accepted submissions (`?limit=number`, default `20`)      |
| Calendar              | `/:username/calendar`        | Submission calendar (`?year=YYYY`, default current year)         |

## Middleware

- 5-minute in-memory cache (apicache)
- CORS enabled for all origins
- Lightweight request logger

Clone, run, and hit the endpoints locally (e.g. `http://localhost:3000/username`).
