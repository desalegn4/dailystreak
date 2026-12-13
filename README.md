# DailyStreak

A responsive habit tracker built with React, Vite, Tailwind CSS, Framer Motion, and Lucide React. The app includes a Vercel serverless API backed by Neon PostgreSQL for accounts and personal challenge progress.

## Run locally

```bash
npm install
cp .env.example .env
# Set DATABASE_URL in .env to your Neon connection string
npm run dev
```

Apply the initial schema and challenge catalog to your Neon database before signing up:

```bash
psql "$DATABASE_URL" -f db/migrations/001_initial.sql
```

The API routes use Vercel's serverless function runtime. For local end-to-end testing with Neon, install the Vercel CLI and run `vercel dev` after linking the project and setting `DATABASE_URL` in the Vercel project environment. Vite's `npm run dev` runs only the frontend and does not provide `/api` routes.

## Deploy to Vercel

1. Create a Neon project and copy its pooled or direct PostgreSQL connection string.
2. Import this repository into Vercel. The included `vercel.json` builds the Vite frontend and Vercel discovers the functions under `api/`.
3. Add `DATABASE_URL` as a Vercel environment variable for the deployment environments you use. Keep the value private; do not commit it or put it in frontend `VITE_` variables.
4. Run `db/migrations/001_initial.sql` once against the Neon database.
5. Deploy or redeploy on Vercel. The account screens and backend-backed features are available from the Vercel deployment's same-origin `/api` routes.

GitHub Pages is a static frontend host and does not run these API functions. The hosted Pages app therefore remains a browser-local demo until the app is opened from its Vercel deployment.

## Included features

- Dashboard with streaks, XP, daily check-in, and challenge path
- Challenge catalog, joining, creation, progress, and completion
- Email/password sign-up, sign-in, sign-out, and editable account name/username
- Neon-backed profile, challenges, check-in notes, XP, and streaks
- Responsive community feed, groups, league rankings, and achievement UI
- Local image previews, reduced-motion support, keyboard-accessible dialogs, and responsive navigation

## Feature status and limitations

Real accounts use salted Node.js `scrypt` password hashes and opaque, HttpOnly session cookies. The Neon API persists accounts, profile details, challenges, check-in text, XP, and streaks. Apply the migration and configure `DATABASE_URL` before using those features. No external API keys are required.

Community posts, reactions, comments, groups, leaderboard, and achievements are mock/local UI state and are not shared or stored by the backend. Image previews stay in the browser and are not uploaded. When the API is unavailable, the dashboard's sample profile and challenge interactions remain local demo data.

Email verification, password reset, social sign-in, image storage, and shared community features are not implemented. Email address changes are not currently supported.
