import { json, method } from './_lib/http.js';
import { getPapers, mapPaper } from './_lib/catalog.js';
import { fileExistsCached } from './_lib/drive.js';

export default async function handler(req, res) {
  if (!method(req, res, ['GET'])) return;

  try {
    const papers = await getPapers();

    const approved = papers
      .filter(p => (p.status || 'approved') === 'approved');

    const available = await Promise.all(
      approved.map(async paper => {
        const exists = await fileExistsCached(paper.drive_file_id);
        return exists ? mapPaper(paper) : null;
      })
    );

    res.setHeader(
      'Cache-Control',
      'public, s-maxage=30, stale-while-revalidate=60'
    );

    return json(res, 200, {
      papers: available.filter(Boolean)
    });
  } catch (e) {
    return json(res, 500, {
      error: e.message
    });
  }
}
