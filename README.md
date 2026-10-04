# BHATTADEVEXAMVAULT Frontend

Responsive React + Vite implementation of the BHATTADEVEXAMVAULT design. The current product model is department-first and includes a moderated contribution flow.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Routes

- `/` — home
- `/departments` — university departments
- `/papers` — searchable/filterable papers
- `/paper/:id` — paper viewer
- `/contribute` — submit a paper for review
- `/about` — about page
- `/subjects` — redirects to `/departments` for compatibility
- `/years` — redirects to `/papers` because Years has been replaced in the header by Contribute

## Main architecture

- `src/data/departments.js` — 19 university departments
- `src/data/papers.js` — paper metadata
- `src/services/paperService.js` — paper retrieval/filtering boundary
- `src/services/contributionService.js` — contribution API client
- `src/pages/Contribute/` — moderated upload form
- `src/components/common/Header.jsx` — navigation + dark mode
- `src/components/pdf/` — PDF viewer and loading states
- `docs/GOOGLE_DRIVE_API_SETUP.md` — complete Drive/API/approval setup
- `docs/CONTRIBUTION_WORKFLOW.md` — admin review rules
- `README_DATABASE_API.md` — short step-by-step API connection guide

## Backend connection

Copy `.env.example` to `.env.local` and set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

The frontend expects `POST /submissions` for contributions. Public paper endpoints should return approved records only. Keep Google credentials on the backend.

## UI changes

- Footer removed.
- Header now contains Home, Departments, Contribute and About.
- Years has been removed from the main navigation.
- Dark/light mode toggle is built into the header and persists with `localStorage`.
- Contributions are explicitly described as pending until admin approval.

## PDF storage model

Use Google Drive as the PDF storage layer and keep approval metadata in the backend's record store. A Drive file ID should be stored rather than relying on fragile public URLs. See `docs/GOOGLE_DRIVE_API_SETUP.md`.

## Admin profile and tiered control centre

The admin area uses Supabase Auth and the `profiles.tier` column with four tiers: **Viewer**, **Moderator**, **Admin**, and **Super Admin**. Route guards are backed by the same permission model used by the Edge Functions and RLS.

### Included

- Admin profile with tier/access summary.
- Drive statistics: files, folders, storage, monthly uploads, last upload, failed uploads and department counts.
- Trusted PDF upload for Super Admin/Admin/Reviewer; these uploads bypass the ordinary contributor review queue.
- Automatic Drive folder expectation: `BHATTADEVEXAMVAULT/<department>/<semester>/<year>/PDF`.
- Standardized server-generated paper filename.
- Contributor review queue with approve/reject actions.
- Super Admin administrator creation, tier changes and disabling.
- Session-aware admin shortcut in the site header.

### Protected API expected by the dashboard

```text
GET  /auth/admin/me
GET  /admin/stats
GET  /admin/drive/stats
GET  /admin/submissions?status=pending
POST /admin/submissions/:id/approve
POST /admin/submissions/:id/reject
POST /admin/papers/upload
GET  /admin/admins
POST /admin/admins
PATCH /admin/admins/:id
DELETE /admin/admins/:id
```

## Backend architecture (1.6)

BHATTADEVEXAMVAULT no longer requires Supabase. The current architecture is **GitHub + Vercel + Google Drive**. Vercel runs the React app and server-side API functions, GitHub stores small JSON state (`data/*.json`), and Google Drive stores PDFs. See `README_BACKEND.md` for environment variables and Google Drive setup.
