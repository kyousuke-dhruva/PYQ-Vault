# Data Model

## Department

```js
{
  id: "computer-science-engineering",
  name: "Computer Science & Engineering",
  faculty: "Natural & Mathematical Sciences"
}
```

## Paper

```js
{
  id: "computer-networks-2025",
  title: "Computer Networks",
  department: "Computer Science & Engineering",
  subject: "Computer Networks",
  course: "BSc",
  semester: 4,
  year: 2025,
  examType: "End Semester",
  file: "/papers/computer-networks/2025.pdf"
}
```

For production, replace the local `file` path with a backend-authorized Drive file URL or delivery endpoint.

## Submission

```js
{
  id: "submission_...",
  status: "pending", // pending | approved | rejected
  department: "Computer Science & Engineering",
  course: "BSc",
  semester: 4,
  year: 2025,
  paperType: "End Semester",
  title: "Computer Networks",
  driveFileId: "...",
  submittedAt: "...",
  review: {
    reviewedAt: null,
    reviewedBy: null,
    reason: null
  }
}
```

Only approved submissions should be returned by public paper APIs.


## Course / Programme categories

The public filters use three broad course categories:

- `BSc`
- `BA`
- `BCom`

A stored paper may contain a more specific legacy programme name (for example `BSc Computer Science`); the frontend course filter treats it as part of the `BSc` category.

## Semester range

The university filter supports Semesters 1 through 8.
