# B@B (Booking @ Brown)
CSCI 0320 final project. B@B helps Brown students and staff find campus rooms by filters or map, get room recommendations, and request bookings that approvers accept or reject.

**Live site:** https://bookingatbrown.vercel.app (brown.edu accounts only)

**Stack:** React, TypeScript, Vite, Supabase (Postgres, Auth), Mapbox, Vitest, Vercel

**Team:** Saniya Kamat, Kathy Sun, Ananya Balasubramanya, Sreya Nistala

## First-time setup
You need Node 20.19+ or 22.12+. Docker is only needed for the local database.

1. Turn on the pre-commit hook (once per clone):

   ```
   git config core.hooksPath .githooks
   chmod +x .githooks/pre-commit
   ```

2. Install the backend and root dependencies:

   ```
   npm install
   ```

3. Install the frontend dependencies:

   ```
   cd frontend
   npm install
   ```

4. Create `frontend/.env` with our Supabase project values (ask a teammate; do not commit this file):

   ```
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   VITE_MAPBOX_TOKEN=...
   ```

Only the public Supabase anon key and public Mapbox token go here. Never put the Supabase service key in the frontend or in git.

## Running things

- Run the backend tests from the repo root: `npm test`
- Run the frontend: `cd frontend && npm run dev`
- Lint the frontend: `cd frontend && npm run lint`
- Run the frontend tests: `cd frontend && npm test`
- Start the local database (open Docker first): `npx supabase start`
- Rebuild the local database with mock data: `npx supabase db reset`

## Data policy

All room and reservation data in this repo is invented. The real room list is never committed: it lives in data/private/ on our machines and in our Supabase database, where only signed-in Brown accounts can read it. Bookings shown in the app are mock data or made in B@B. If the pre-commit hook blocks a commit, unstage the file with `git restore --staged <file>`.

## Agent use

We use the 0320 agent as required. We also used Gemini to parse and clean the Google Calendar room list, as well as Claude for certain coding tasks, with our professor's specific permission for our group. Decisions about scope, the stack, and which rooms to include or exclude were made by us.
