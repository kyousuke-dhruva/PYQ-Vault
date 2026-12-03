# Cloudflare migration runbook

This branch is the migration workspace. The production `master` branch and custom domain have not been changed.

## Pages build settings

- Framework: Vite
- Build command: `npm ci && npm run build`
- Build output: `dist`
- Functions directory: `functions/`
- Wrangler config: `wrangler.toml`

## 1. Create the private D1 database

Create a Cloudflare D1 database named `bu-exam-vault-private`.

Apply the schema:

```bash
npx wrangler d1 execute bu-exam-vault-private --remote --file migrations/0001_create_private_json_records.sql
```

In the Cloudflare Pages project, add a D1 database binding:

- Variable name: `PRIVATE_DB`
- Database: `bu-exam-vault-private`

Add the same `PRIVATE_DB` binding to the separate scheduled cleanup Worker.

**Do not deploy the Pages Functions before importing the existing records.** The storage helper intentionally fails closed when the D1 binding is missing. An empty D1 database makes existing accounts and catalogue data appear absent.

## 2. Import the existing JSON records

The migration script copies these records from the `cloudflare-migration` branch:

| Source file | Current record count at audit |
| --- | ---: |
| `data/admins.json` | 3 |
| `data/submissions.json` | 14 |
| `data/audit-log.json` | 300 |
| `data/papers.json` | 252 |
| `data/departments.json` | Read at migration time |

Run locally from the repository root. Use a GitHub token with read access to this repository and a Cloudflare API token scoped to D1 database edit/query for the target account/database.

PowerShell example:

```powershell
$env:GITHUB_TOKEN = "YOUR_GITHUB_READ_TOKEN"
$env:CLOUDFLARE_ACCOUNT_ID = "YOUR_CLOUDFLARE_ACCOUNT_ID"
$env:CLOUDFLARE_D1_DATABASE_ID = "YOUR_D1_DATABASE_ID"
$env:CLOUDFLARE_API_TOKEN = "YOUR_SCOPED_CLOUDFLARE_API_TOKEN"
$env:GITHUB_REF = "cloudflare-migration"
node scripts/migrate-private-json-to-d1.mjs
```

The script prints record group names/counts only, not personal data or password hashes. It is repeatable: it upserts the records. It does not modify or delete the source JSON files.

After import, verify counts using the D1 console:

```sql
SELECT record_key, json_valid(json_value) AS valid_json,
       length(json_value) AS bytes, updated_at
FROM private_json_records
ORDER BY record_key;
```

Then test authentication, contribution submission, review queue, approve/reject, admin management, audit log, paper catalogue and department catalogue against a Pages preview before considering removal of source JSON files from the branch.

## 3. Pages environment variables and secrets

Set these in both Preview and Production only when appropriate:

| Name | Type | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | Secret | Random secret of at least 32 characters |
| `INITIAL_ADMIN_EMAIL` | Variable | Optional bootstrap Super Admin email |
| `INITIAL_ADMIN_PASSWORD` | Secret | Optional bootstrap Super Admin password |
| `INITIAL_ADMIN_NAME` | Variable | Optional bootstrap Super Admin display name |
| `GOOGLE_OAUTH_CLIENT_ID` | Variable | Google OAuth client ID |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Secret | Google OAuth client secret |
| `GOOGLE_OAUTH_REDIRECT_URI` | Variable | Exact OAuth callback URL |
| `GOOGLE_DRIVE_ROOT_FOLDER_ID` | Variable | Existing Google Drive root folder ID |
| `RESEND_API_KEY` | Secret | Contact-form email delivery |

Do not put secrets in `vite.config`, `VITE_*` variables, source files, or committed JSON. The new private record helper does not use the GitHub Contents API for runtime JSON storage.

## 4. Google OAuth token storage

The migrated callback encrypts the refresh token with AES-GCM and stores ciphertext in Cloudflare KV. It does not return the refresh token to the browser.

1. Create a Workers KV namespace.
2. Bind it as `GOOGLE_OAUTH_KV` to Pages.
3. Add `GOOGLE_TOKEN_ENCRYPTION_KEY` as a secret (long random value).
4. Configure the Google OAuth redirect URI to `https://YOUR_DOMAIN/api/google/callback`.
5. Configure the OAuth client ID, secret and redirect URI in Pages.

## 5. Scheduled cleanup Worker

Deploy from the repository root:

```bash
npx wrangler deploy --config workers/wrangler.toml
```

Bind the same D1 database as `PRIVATE_DB` and configure the Google Drive credentials/refresh-token storage bindings needed by the Drive helper. Verify the Cron Trigger is listed in the Cloudflare dashboard.

## 6. Current migration status

Cloudflare Pages Functions exist for the main auth, catalogue, contribution, contact, admin, PDF and Google OAuth endpoints. The shared JSON helper now uses D1 exclusively and deliberately has no public GitHub JSON fallback.

The cleanup Worker uses the same D1-backed storage helper.

CI checks JavaScript syntax for Functions, Workers and the importer, then runs the Vite production build.

## 7. Public repository exposure — urgent

The repository is public. Existing commits contain administrator password hashes/salts, contributor email addresses, submission details and audit records. Moving runtime storage to D1 does **not** remove those historical copies from Git history or invalidate credentials.

Before production:
- Rotate administrator passwords and review admin accounts.
- Treat previously committed personal data as disclosed.
- Consider removing the private JSON files from the current migration branch only after a successful D1 import and verification.
- If you need the sensitive data removed from Git history, perform a coordinated history rewrite and revoke old clones/tokens as appropriate. This is a separate destructive operation and has not been performed.

## Production safety

Do not change the custom domain, production DNS, or `master` until the D1 import is verified and all critical preview tests pass. The repository remains public and production remains on its existing deployment.
