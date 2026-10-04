import { getQuery, json } from './_lib/http.js';
import { getPapers } from './_lib/catalog.js';
import { downloadFile } from './_lib/drive.js';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';

const WATERMARK_CACHE_TTL = 5 * 60 * 1000;
const WATERMARK_CACHE_MAX = 20;

const watermarkCache = new Map();

function getCacheKey(paper) {
  return `${paper.drive_file_id}:${paper.filename || 'paper.pdf'}`;
}

function getCachedWatermark(key) {
  const cached = watermarkCache.get(key);

  if (!cached) return null;

  if (Date.now() - cached.timestamp >= WATERMARK_CACHE_TTL) {
    watermarkCache.delete(key);
    return null;
  }

  return cached.bytes;
}

function setCachedWatermark(key, bytes) {
  if (watermarkCache.size >= WATERMARK_CACHE_MAX) {
    const oldestKey = watermarkCache.keys().next().value;

    if (oldestKey) {
      watermarkCache.delete(oldestKey);
    }
  }

  watermarkCache.set(key, {
    bytes,
    timestamp: Date.now()
  });
}

async function addWatermark(bytes) {
  const pdfDoc = await PDFDocument.load(bytes);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  for (const page of pdfDoc.getPages()) {
    const { width, height } = page.getSize();

    const text = 'BHATTADEVEXAMVAULT';
    const fontSize = Math.max(
      20,
      Math.min(width, height) * 0.045
    );

    const textWidth = font.widthOfTextAtSize(
      text,
      fontSize
    );

    const centerX = width / 2 - textWidth / 2;
    const centerY = height / 2 - fontSize / 2;

    page.drawText(text, {
      x: centerX,
      y: centerY,
      size: fontSize,
      font,
      color: rgb(0.45, 0.45, 0.45),
      opacity: 0.22,
      rotate: degrees(35)
    });

    page.drawText(text, {
      x: centerX - width * 0.35,
      y: centerY + height * 0.28,
      size: fontSize,
      font,
      color: rgb(0.45, 0.45, 0.45),
      opacity: 0.16,
      rotate: degrees(35)
    });

    page.drawText(text, {
      x: centerX + width * 0.20,
      y: centerY - height * 0.28,
      size: fontSize,
      font,
      color: rgb(0.45, 0.45, 0.45),
      opacity: 0.16,
      rotate: degrees(35)
    });
  }

  return await pdfDoc.save();
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'GET') {
      return json(res, 405, {
        error: 'Method not allowed.'
      });
    }

    const id = getQuery(req, 'id');
    const download = getQuery(req, 'download') === 'true';

    const paper = (await getPapers()).find(
      p =>
        p.id === id &&
        (!p.status || p.status === 'approved')
    );

    if (!paper) {
      return json(res, 404, {
        error: 'Paper not found.'
      });
    }

    if (paper.file && !paper.drive_file_id) {
      const local = path.join(
        process.cwd(),
        'public',
        paper.file.replace(/^\//, '')
      );

      if (!fs.existsSync(local)) {
        return json(res, 404, {
          error: 'Paper file not found.'
        });
      }

      res.setHeader(
        'Content-Type',
        'application/pdf'
      );

      res.setHeader(
        'Content-Disposition',
        `${download ? 'attachment' : 'inline'}; filename="${paper.filename || path.basename(local)}"`
      );

      return fs.createReadStream(local).pipe(res);
    }

    let bytes;

    if (download) {
      const cacheKey = getCacheKey(paper);

      bytes = getCachedWatermark(cacheKey);

      if (!bytes) {
        try {
          const originalBytes = await downloadFile(
            paper.drive_file_id
          );

          bytes = await addWatermark(originalBytes);

          setCachedWatermark(cacheKey, bytes);
        } catch (e) {
          if (
            String(e.message || '').includes('code": 404') ||
            String(e.message || '').includes('File not found')
          ) {
            return json(res, 404, {
              error:
                'Paper file is no longer available in Google Drive.'
            });
          }

          throw e;
        }
      }
    } else {
      try {
        bytes = await downloadFile(
          paper.drive_file_id
        );
      } catch (e) {
        if (
          String(e.message || '').includes('code": 404') ||
          String(e.message || '').includes('File not found')
        ) {
          return json(res, 404, {
            error:
              'Paper file is no longer available in Google Drive.'
          });
        }

        throw e;
      }
    }

    res.setHeader(
      'Content-Type',
      'application/pdf'
    );

    res.setHeader(
      'Content-Length',
      String(bytes.length)
    );

    res.setHeader(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${paper.filename || 'paper.pdf'}"`
    );

    if (download) {
      res.setHeader(
        'Cache-Control',
        'private, max-age=300'
      );
    } else {
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=60, stale-while-revalidate=120'
      );
    }

    res.end(bytes);
  } catch (e) {
    return json(res, 500, {
      error: e.message || 'Unable to load paper.'
    });
  }
}