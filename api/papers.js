import { json, method } from './_lib/http.js';
import { getPapers, mapPaper } from './_lib/catalog.js';

export default async function handler(req, res) {
  if (!method(req, res, ['GET'])) return;

  try {
    const papers = await getPapers();

    const approved = papers
      .filter(p => (p.status || 'approved') === 'approved')
      .map(mapPaper);

    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');

    return json(res, 200, {
      papers: approved
    });
  } catch (e) {
    return json(res, 500, {
      error: e.message
    });
  }
}
