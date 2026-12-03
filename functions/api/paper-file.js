import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import { getPapers } from "../_lib/catalog.js";
import { downloadFile } from "../_lib/drive.js";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";

const WATERMARK_CACHE_TTL = 5 * 60 * 1000;
const WATERMARK_CACHE_MAX = 20;
const watermarkCache = new Map();

function cacheKey(paper) {
  return `${paper.drive_file_id}:${paper.filename || "paper.pdf"}`;
}

function getCached(key) {
  const item = watermarkCache.get(key);
  if (!item) return null;
  if (Date.now() - item.timestamp >= WATERMARK_CACHE_TTL) {
    watermarkCache.delete(key);
    return null;
  }
  return item.bytes;
}

function setCached(key, bytes) {
  if (watermarkCache.size >= WATERMARK_CACHE_MAX) {
    const oldest = watermarkCache.keys().next().value;
    if (oldest) watermarkCache.delete(oldest);
  }
  watermarkCache.set(key, { bytes, timestamp: Date.now() });
}

async function addWatermark(bytes) {
  const pdf = await PDFDocument.load(bytes);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);

  for (const page of pdf.getPages()) {
    const { width, height } = page.getSize();
    const text = "BHATTADEVEXAMVAULT";
    const fontSize = Math.max(20, Math.min(width, height) * 0.045);
    const textWidth = font.widthOfTextAtSize(text, fontSize);
    const centerX = width / 2 - textWidth / 2;
    const centerY = height / 2 - fontSize / 2;

    page.drawText(text, {
      x: centerX, y: centerY, size: fontSize, font,
      color: rgb(0.45, 0.45, 0.45), opacity: 0.22, rotate: degrees(35),
    });
    page.drawText(text, {
      x: centerX - width * 0.35, y: centerY + height * 0.28,
      size: fontSize, font, color: rgb(0.45, 0.45, 0.45),
      opacity: 0.16, rotate: degrees(35),
    });
    page.drawText(text, {
      x: centerX + width * 0.2, y: centerY - height * 0.28,
      size: fontSize, font, color: rgb(0.45, 0.45, 0.45),
      opacity: 0.16, rotate: degrees(35),
    });
  }

  return pdf.save();
}

function isDriveNotFound(error) {
  return /Google Drive error 404|File not found|not found/i.test(String(error?.message || ""));
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const download = url.searchParams.get("download") === "true";

    if (!id) return jsonResponse({ error: "Paper ID is required." }, 400);

    const papers = await getPapers(env);
    const paper = papers.find(
      (item) => item.id === id && (!item.status || item.status === "approved"),
    );

    if (!paper) return jsonResponse({ error: "Paper not found." }, 404);

    if (!paper.drive_file_id) {
      return jsonResponse({ error: "Paper file is not available in Google Drive." }, 404);
    }

    let bytes;

    if (download) {
      const key = cacheKey(paper);
      bytes = getCached(key);

      if (!bytes) {
        try {
          const original = await downloadFile(paper.drive_file_id, env);
          bytes = await addWatermark(original);
          setCached(key, bytes);
        } catch (error) {
          if (isDriveNotFound(error)) {
            return jsonResponse({ error: "Paper file is no longer available in Google Drive." }, 404);
          }
          throw error;
        }
      }
    } else {
      try {
        bytes = await downloadFile(paper.drive_file_id, env);
      } catch (error) {
        if (isDriveNotFound(error)) {
          return jsonResponse({ error: "Paper file is no longer available in Google Drive." }, 404);
        }
        throw error;
      }
    }

    const filename = String(paper.filename || "paper.pdf").replace(/["\\\r\n]/g, "_");
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
        "Cache-Control": download ? "private, max-age=300" : "public, s-maxage=60, stale-while-revalidate=120",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("PAPER FILE API ERROR:", error);
    return jsonResponse({ error: "Unable to load paper right now." }, 500);
  }
}
