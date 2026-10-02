# Contribution & Admin Review Workflow

## Public contribution

The `/contribute` page collects metadata and a PDF and sends it to the Vercel backend. The backend validates the PDF and places it in the Google Drive `Pending Submissions` folder. Submission metadata is persisted in `data/submissions.json` through GitHub.

## Review states

- `pending` — uploaded, awaiting reviewer action
- `approved` — moved to its final Drive folder and added to the public catalogue
- `rejected` — reviewed but not published

## Approval path

```text
Contributor
   ↓
Vercel API
   ↓
Google Drive / Pending Submissions
   ↓
Reviewer dashboard
   ↓
Approve
   ↓
Vercel API
   ↓
Department / Semester / Year / Paper Type
   ↓
Public catalogue
```

The reviewer never needs to manually navigate Drive. The backend creates missing folders and moves the approved file into the correct destination.

## PDF limit

The browser and server accept PDFs up to 3 MB.

## Review criteria

1. PDF opens and is readable.
2. File is actually a question paper.
3. Department is correct.
4. Course/programme is correct.
5. Semester and year are correct.
6. Paper type is correct.
7. Duplicate paper is not being published.
8. Title and metadata are useful and consistent.
9. No unnecessary personal/private information is being published.
