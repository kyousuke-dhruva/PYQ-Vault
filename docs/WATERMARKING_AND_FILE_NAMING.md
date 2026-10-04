# BHATTADEVEXAMVAULT — File Naming & PDF Watermarking

## 1. Canonical upload filename

When a contributor submits a paper, the filename is generated from trusted metadata:

```text
<DEPARTMENT_CODE>-<SUBJECT_OR_COURSE>-<ORDINAL_SEM>sem-<YEAR>.pdf
```

Examples:

```text
CSE-Data-Structures-3rdsem-2025.pdf
CSE-Database-Management-Systems-4thsem-2025.pdf
BOT-Plant-Physiology-2ndsem-2024.pdf
COM-Financial-Accounting-1stsem-2025.pdf
```

### Department codes

| Department | Code |
|---|---|
| Botany | BOT |
| Chemistry | CHM |
| Computer Science & Engineering | CSE |
| Mathematics | MAT |
| Physics | PHY |
| Statistics | STA |
| Zoology | ZOO |
| Economics | ECO |
| Education | EDU |
| Geography | GGY |
| History | HIS |
| Mass Communication & Journalism | MCJ |
| Philosophy | PHI |
| Sociology | SOC |
| Political Science | POL |
| Commerce | COM |
| Assamese | ASM |
| English | ENG |
| Sanskrit | SKT |

The frontend shows a filename preview, but the backend **must recalculate the filename** from validated metadata. Never trust a client-supplied filename for storage.

The filename uses the **paper/subject name**, not the department's full name. The department is represented by its canonical code. The paper name identifies the actual course/paper within that department and semester.

Recommended normalization for the subject/course portion:
- lowercase
- spaces and punctuation become `-`
- Unicode accents are normalized
- `.pdf` is appended by the server

The frontend utility `buildPaperFilename()` resolves the department name/id to its canonical code and uses `subject`, falling back to `title` or `course` only when needed.

## 2. Recommended Drive layout

```text
BHATTADEVEXAMVAULT/
├── pending/
├── approved/
├── rejected/
└── watermarked/
```

The original contributor file remains private. After approval, keep the approved source private as well and expose only the API's watermarked file endpoint.

## 3. Watermark requirement

The production API should return a **server-watermarked PDF** for both viewing and downloading. A CSS overlay is included in the frontend as a visual fallback, but it is **not a security mechanism** and cannot watermark a downloaded file.

Recommended watermark text:

```text
BHATTADEVEXAMVAULT • <Department Code> • <Subject> • Semester <N> • <Year> • For Educational Use Only
```

Place it diagonally across every PDF page with enough transparency that the paper remains readable.

## 4. API endpoints

```text
GET /papers/:id/file
GET /papers/:id/file?download=true
```

Both endpoints should return the same watermarked PDF bytes. The only difference should be the HTTP `Content-Disposition` header:

- `inline` for browser viewing
- `attachment; filename="CSE-Data-Structures-3rdsem-2025.pdf"` for downloads

Do **not** return the private Google Drive URL directly to the browser.

## 5. Watermark generation

A Node backend can use `pdf-lib` (or another server-side PDF processor) to:

1. Read the approved source PDF from private Drive storage.
2. Load every page.
3. Draw the watermark text diagonally on each page.
4. Save the generated PDF.
5. Cache the result in the `watermarked/` Drive folder or object storage.
6. Return the watermarked bytes through the API.

Cache the generated result using the paper ID + source file version/hash so the PDF does not have to be regenerated on every request.

## 6. Security

- Google Drive credentials stay on the backend.
- The frontend must never receive service-account credentials.
- Do not expose the original Drive file ID as a public download URL.
- Approval status must be enforced server-side.
- Recalculate filename and watermark metadata server-side.
- Rate-limit public PDF endpoints.
- Validate the PDF MIME type and file size during contribution.

## 7. Why the frontend alone is not enough

An HTML/CSS watermark over an `<iframe>` only changes what the visitor sees. It does not modify the underlying PDF. Therefore, a downloaded file would not contain that watermark. The API must generate the actual watermarked PDF if the downloaded file must also carry that watermark.
