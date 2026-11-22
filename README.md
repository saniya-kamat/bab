# bab
CSCI 0320 Final Project: 25Live upgraded



## First-time setup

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
   ```

   Only the public anon key goes here. Never put the Supabase service key in the frontend or in git.

## Running things

- Run the backend tests from the repo root: `npm test`
- Run the frontend: `cd frontend && npm run dev`
- Lint the frontend: `cd frontend && npm run lint`

## Data policy

All reservation data checked into this repo is invented (see `backend/src/mocks`). Real room and reservation data lives only in `data/private/` on each person's machine. If the pre-commit hook blocks a commit, unstage the file with `git restore --staged <file>`.

## Agent use

We use the 0320 agent as required. We also used Gemini to parse and clean the Google Calendar room list, with our professor's specific permission for our group, but. our decisions about scope, the stack, and which rooms to include or exclude were made by us!