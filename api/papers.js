import { json, method } from './_lib/http.js';
import { getPapers, mapPaper } from './_lib/catalog.js';
import { fileExists } from './_lib/drive.js';

export default async function handler(req, res) {
  if (!method(req, res, ['GET'])) return;

  try {
    const papers = await getPapers();

    const approved = papers.filter(
      p => (p.status || 'approved') === 'approved'
    );

    const available = await Promise.all(
      approved.map(async p => {
        if (!p.drive_file_id) return p;

        return await fileExists(p.drive_file_id)
          ? p
          : null;
      })
    );

    return json(res, 200, {
      papers: available
        .filter(Boolean)
        .map(mapPaper)
    });
  } catch (e) {
    return json(res, 500, {
      error: e.message
    });
  }
}
