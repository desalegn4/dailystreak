# DailyStreak

A responsive habit-tracking and challenge dashboard built with React, Vite, Tailwind CSS, Framer Motion, and Lucide React.

## Run locally

```bash
npm install
npm run dev
```

Create a production build with `npm run build`, or preview it using `npm run preview`.

## What's included

- Dashboard with streaks, XP, daily check-in, and a challenge trail
- Challenge browsing, joining, completion, proof notes, and image previews
- Community reactions and comments, groups, league rankings, and profile achievements
- Sign-in/sign-up mock flows, responsive navigation, empty and not-found states
- Preferences and activity state saved locally in the browser

## Feature status

This is a frontend-only demo. Authentication is simulated and no account is created. Challenge, community, leaderboard, and group content is mock data in `src/data/mockData.js`; interactions update local component state and are not shared with other users. User progress is stored in this browser's `localStorage`. There is no API, server persistence, Firebase, or Supabase integration. Image previews use local object URLs and are not uploaded.
