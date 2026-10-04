# Backend Reference — Watermarked PDF Endpoint

This project is a Vite frontend, so the real PDF watermarking must happen in your backend/API. The following is the intended contract and a reference implementation shape.

## Install on the backend

```bash
npm install express pdf-lib
```

## Upload naming

```js
function slugify(value = "") {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function ordinalSemester(value) {
  const n = Number(value);
  const mod100 = n % 100;
  const suffix = mod100 >= 11 && mod100 <= 13 ? "th" : ({1:"st",2:"nd",3:"rd"}[n % 10] || "th");
  return `${n}${suffix}`;
}

const departmentCodes = {
  "Botany": "BOT",
  "Chemistry": "CHM",
  "Computer Science & Engineering": "CSE",
  "Mathematics": "MAT",
  "Physics": "PHY",
  "Statistics": "STA",
  "Zoology": "ZOO",
  "Economics": "ECO",
  "Education": "EDU",
  "Geography": "GGY",
  "History": "HIS",
  "Mass Communication & Journalism": "MCJ",
  "Philosophy": "PHI",
  "Sociology": "SOC",
  "Political Science": "POL",
  "Commerce": "COM",
  "Assamese": "ASM",
  "English": "ENG",
  "Sanskrit": "SKT"
};

const departmentCode = departmentCodes[department] || String(department).toUpperCase();
const paperName = subject || title || course;
const filename = `${departmentCode}-${slugify(paperName)}-${ordinalSemester(semester)}sem-${year}.pdf`;
```

Recalculate this on the server after validating the submission. Never preserve the contributor's original filename as the public filename.

## Watermark generation with pdf-lib

Reference logic:

```js
import { PDFDocument, rgb, degrees, StandardFonts } from "pdf-lib";

export async function watermarkPdf(pdfBytes, metadata) {
  const pdf = await PDFDocument.load(pdfBytes);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = `BHATTADEVEXAMVAULT • ${metadata.subject} • Semester ${metadata.semester} • ${metadata.year} • For Educational Use Only`;

  for (const page of pdf.getPages()) {
    const { width, height } = page.getSize();
    const fontSize = Math.max(14, Math.min(22, width / 30));
    const textWidth = font.widthOfTextAtSize(text, fontSize);

    page.drawText(text, {
      x: Math.max(8, (width - textWidth) / 2),
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.15, 0.38, 0.57),
      opacity: 0.16,
      rotate: degrees(-24),
    });
  }

  return pdf.save();
}
```

## API behavior

```text
GET /papers/:id/file
    -> Content-Type: application/pdf
    -> Content-Disposition: inline
    -> body: watermarked PDF

GET /papers/:id/file?download=true
    -> Content-Type: application/pdf
    -> Content-Disposition: attachment; filename="CSE-Data-Structures-2ndsem-2025.pdf"
    -> body: watermarked PDF
```

For performance, cache the generated watermark by the approved Drive file ID plus its version/hash. Do not regenerate it for every request.

## Important

A CSS watermark over the viewer is only a visual fallback. It does not modify the downloaded PDF. The backend-generated PDF is the authoritative watermarked artifact.
