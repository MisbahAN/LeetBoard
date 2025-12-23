# LeetBoard Frontend

React + Vite frontend for LeetBoard, a university-only LeetCode leaderboard that features streak tracking, submission heatmaps, private rooms, and per-university rankings.

## Getting Started

```bash
npm install
npm run dev
```

The dev server runs on http://localhost:5173 by default. Update `.env` or Vite config if you need to point to a different API.

## Available Scripts

| Script        | Description                                    |
| ------------- | ---------------------------------------------- |
| `npm run dev` | Start the Vite dev server with hot reloading.  |
| `npm run lint`| Run ESLint across the project.                 |
| `npm run build` | Generate a production build in `dist/`.     |
| `npm run preview` | Preview the production build locally.      |

## Tech Stack

- Vite + React + TypeScript
- Tailwind CSS + shadcn/ui components
- Radix UI primitives
- React Router & TanStack Query

## Deployment

Build artifacts are produced via `npm run build` and can be deployed to Vercel or any static hosting provider. For Vercel, point the project to this directory, keep the default build command (`npm run build`), and set the output directory to `dist`.
