# BHATTADEVEXAMVAULT — Admin Access Control

## Tiers

| Tier | Read | Review | Trusted upload | Manage admins |
|---|---|---|---|---|
| Viewer | Yes | No | No | No |
| Moderator | Yes | Yes | No | No |
| Admin | Yes | Yes | Yes | No |
| Super Admin | Yes | Yes | Yes | Yes |

Authorization is checked in the Vercel backend. The frontend only hides unavailable navigation for usability; it is not the security boundary.

## Authentication

Admin login uses the Vercel API and an HttpOnly session cookie. Passwords for stored administrator accounts are salted and hashed with Node's `scrypt` implementation. The initial Super Admin is configured through server-side environment variables.

## Administrator management

Super Admin can create accounts, assign tiers, and disable accounts. Account state is stored in `data/admins.json` through the GitHub Contents API.

## Secrets

Never commit:

- `SESSION_SECRET`
- `INITIAL_ADMIN_PASSWORD`
- `GOOGLE_SERVICE_ACCOUNT_JSON`
- `GITHUB_TOKEN`

These are Vercel environment variables only.
