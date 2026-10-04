# BHATTADEVEXAMVAULT 1.6 — Vercel + GitHub + Google Drive backend

Supabase is no longer required.

## Architecture

Browser → Vercel API → Google Drive
                  ↘ GitHub JSON state

GitHub stores source code and small JSON state files. Google Drive stores PDFs. Vercel runs the React frontend and server-side API functions.

## Required Vercel environment variables

- `SESSION_SECRET`
- `INITIAL_ADMIN_EMAIL`
- `INITIAL_ADMIN_PASSWORD`
- `INITIAL_ADMIN_NAME`
- `GOOGLE_SERVICE_ACCOUNT_JSON`
- `GOOGLE_DRIVE_ROOT_FOLDER_ID`
- `GITHUB_TOKEN`
- `GITHUB_OWNER`
- `GITHUB_REPO`
- `GITHUB_BRANCH`

Never put these values in Vite `VITE_*` variables, the frontend, or Git.

## Google Drive setup

1. Create a Google Cloud project and enable Google Drive API.
2. Create a service account.
3. Create/copy its JSON credentials.
4. Share the BHATTADEVEXAMVAULT root folder with the service-account email as Editor.
5. Put the JSON in `GOOGLE_SERVICE_ACCOUNT_JSON` in Vercel.
6. Put the root folder ID in `GOOGLE_DRIVE_ROOT_FOLDER_ID`.

The backend creates these paths automatically:

`Department / Semester N / Year / Paper Type`

Contributor uploads first go to `Pending Submissions`. Approval moves the file into its final folder.

## GitHub JSON state

The backend persists these files through the GitHub Contents API:

- `data/admins.json`
- `data/submissions.json`
- `data/papers.json`
- `data/audit-log.json`

This avoids a separate database for this student project. Because writes are GitHub commits, this is intentionally designed for a low-volume project, not a high-traffic production system.

## Local development

`npm run dev` runs the Vite frontend only.

For the complete Vercel-function stack locally, install Vercel CLI and use:

`npx vercel dev`

Then configure the same environment variables locally in `.env` or through Vercel CLI. Do not commit `.env`.
