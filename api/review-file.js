import { json } from './_lib/http.js';
import { requirePermission } from './_lib/auth.js';
import { readJson } from './_lib/github.js';
import { downloadFile } from './_lib/drive.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(res, 405, { error: 'Method not allowed' });
  }

  const user = requirePermission(req, res, 'review_submissions');
  if (!user) return;

  try {
    const url = new URL(req.url, `https://${req.headers.host}`);
    const id = url.searchParams.get('id');

    if (!id) {
      return json(res, 400, { error: 'Submission ID is required' });
    }

    const submissions = await readJson('data/submissions.json', []);
    const item = submissions.find(
      submission => submission.id === id && submission.status === 'pending'
    );

    if (!item || !item.drive_file_id) {
      return json(res, 404, { error: 'Pending submission or PDF not found' });
    }

    const bytes = await downloadFile(item.drive_file_id);
    const filename = String(item.filename || 'submission.pdf')
      .replace(/["\\\r\n]/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Content-Length', bytes.byteLength);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    return res.end(Buffer.from(bytes));
  } catch (error) {
    console.error('REVIEW PDF PREVIEW ERROR:', error);
    return json(res, 500, { error: 'Unable to load the submission PDF' });
  }
}