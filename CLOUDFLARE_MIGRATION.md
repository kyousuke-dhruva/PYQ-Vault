# Cloudflare migration notes

This branch is a migration workspace. Do not point production DNS at it until the remaining routes and deployment checks are complete.

## Pages build

- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Functions directory: `functions/`
- Wrangler config: `wrangler.toml`

## Required Pages environment variables

Set these for both Preview and Production as appropriate:

| Name | Type | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | Secret | GitHub Contents API access (public catalogue only after D1 cutover) |
| `GITHUB_OWNER` | Variable | GitHub owner, currently `kyousuke-dhruva` |
| `GITHUB_REPO` | Variable | Repository, currently `PYQ-Vault` |
| `GITHUB_BRANCH` | Variable | Use `cloudflare-migration` for preview |
| `SESSION_SECRET` | Secret | Random secret of at least 32 characters |
| `INITIAL_ADMIN_EMAIL` | Variable | Optional bootstrap Super Admin email |
| `INITIAL_ADMIN_PASSWORD` | Secret | Optional bootstrap Super Admin password |
| `INITIAL_ADMIN_NAME` | Variable | Optional bootstrap Super Admin display name |
| `GOOGLE_OAUTH_CLIENT_ID` | Variable | Google OAuth client ID |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Secret | Google OAuth client secret |
| `GOOGLE_OAUTH_REDIRECT_URI` | Variable | Exact OAuth callback URL |
| `GOOGLE_DRIVE_ROOT_FOLDER_ID` | Variable | Existing Google Drive root folder ID |
| `RESEND_API_KEY` | Secret | Contact-form email delivery |

Do not put secrets in `vite.config`, `VITE_*` variables, source files, or committed JSON.

## Private application data on Cloudflare D1

Private application JSON records are now routed to a D1 binding named `PRIVATE_DB`. The helper fails closed if the binding is missing; it does not fall back to GitHub.

1. Create a D1 database named `bu-exam-vault-private`.
2. Apply `migrations/0001_create_private_json_records.sql`.
3. Bind that database to the Pages project using binding name `PRIVATE_DB`.
4. Import the existing JSON records using `scripts/migrate-private-json-to-d1.mjs`.
5. Verify record counts and test login, contribution, moderation, administrator management and audit-log reads before removing any source files.

The importer copies `admins.json`, `submissions.json`, `audit-log.json`, `papers.json` and `departments.json`. It does not delete source files or print record contents. Run it locally with `GITHUB_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID` and `CLOUDFLARE_API_TOKEN` set in your shell. Never commit those values.

D1 database binding: `PRIVATE_DB`. Migration file: `migrations/0001_create_private_json_records.sql`.

**Important:** do not enable the Pages API against a new, empty D1 database before importing records. An empty D1 would make the existing admin accounts and application records appear missing.

## Google OAuth token storage

The migrated callback does not return the refresh token to the browser. It encrypts the token with AES-GCM and stores the ciphertext in a Cloudflare KV namespace.

Before enabling Google Drive OAuth:

1. Create a Cloudflare Workers KV namespace.
2. Bind it to the Pages project as `GOOGLE_OAUTH_KV`.
3. Add `GOOGLE_TOKEN_ENCRYPTION_KEY` as a secret (use a long random value).
4. Configure the Google OAuth redirect URI to `https://YOUR_DOMAIN/api/google/callback`.
5. Configure the same OAuth client ID, client secret and redirect URI in Pages.

The legacy Vercel callback returned a refresh token in its JSON response. The migrated callback intentionally does not preserve that unsafe behaviour.

## Migration status

Migrated Pages Functions in this branch:

- `GET/POST/DELETE /api/auth`
- `GET /api/health`
- `GET /api/papers`
- `GET /api/departments`
- `POST /api/contribute`
- `POST /api/contact`
- `GET /api/paper-file`
- `GET /api/review-file`
- `GET /api/google/auth`
- `GET /api/google/callback`

Shared Cloudflare helpers:

- `functions/_lib/http.js`
- `functions/_lib/auth.js`
- `functions/_lib/github.js`
- `functions/_lib/drive.js`
- `functions/_lib/catalog.js`
- `functions/_lib/naming.js`

Still to migrate or verify:

- `/api/admin` and its multipart PDF upload, review, admin-management and audit actions
- Scheduled rejected-submission cleanup (use a separate scheduled Worker/Cron Trigger)
- Any remaining frontend API assumptions and CORS requirements
- D1 provisioning, private record import and end-to-end verification
- Full local build, Pages preview, auth, upload, PDF, OAuth and end-to-end tests

## Data privacy warning

The repository is currently public. The existing `data/admins.json`, `data/submissions.json` and `data/audit-log.json` are public in the GitHub repository and its Git history. The Pages API now uses D1 for private JSON records, but you must complete the D1 import before deploying it. This code change does not erase previously committed copies or remove their exposure from repository history. Consider rotating administrator passwords and reviewing access logs. Do not commit private data again.

## Deployment rule

Do not switch the custom domain or production traffic to this branch until the outstanding items above are complete and tested. Keep the production `master` branch untouched during migration.
