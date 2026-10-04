# BHATTADEVEXAMVAULT Architecture

## Stack

- **GitHub** — source code and small JSON state files.
- **Vercel** — React frontend and server-side API functions.
- **Google Drive** — permanent PDF storage and folder organization.

```text
Browser
  ↓
React/Vite
  ↓
Vercel API
  ├── GitHub JSON state
  └── Google Drive API
```

The browser never receives Google credentials or privileged GitHub credentials.

## State files

`data/papers.json`, `data/submissions.json`, `data/admins.json`, and `data/audit-log.json` are persisted through the GitHub Contents API in deployed environments. This is deliberately lightweight for a student project with low write volume.
