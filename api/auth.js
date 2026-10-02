import { json, method, readJsonBody } from './_lib/http.js';
import { clearSession, getSession, hashPassword, setSession, verifyPassword } from './_lib/auth.js';
import { readJson, writeJson } from './_lib/github.js';

const FILE = 'data/admins.json';
const bootstrap = () => process.env.INITIAL_ADMIN_EMAIL && process.env.INITIAL_ADMIN_PASSWORD ? { id: 'bootstrap-super-admin', email: process.env.INITIAL_ADMIN_EMAIL.toLowerCase(), name: process.env.INITIAL_ADMIN_NAME || 'Super Admin', tier: 'super_admin', is_active: true, bootstrap: true } : null;

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const session = getSession(req);
      return json(res, 200, { user: session ? { ...session } : null }, req);
    }
    if (!method(req, res, ['POST','DELETE'])) return;
    if (req.method === 'DELETE') { clearSession(res); return json(res, 200, { ok: true }, req); }
    const body = await readJsonBody(req); const email = String(body.email || '').trim().toLowerCase(); const password = String(body.password || '');
    if (!email || !password) return json(res, 400, { error: 'Email and password are required.' }, req);
    const b = bootstrap();
    if (b && email === b.email && password === process.env.INITIAL_ADMIN_PASSWORD) { const admins = await readJson(FILE, []); const saved = admins.find(a => a.email?.toLowerCase() === email && a.is_active !== false); if (saved) { const user = { id: saved.id, email: saved.email, name: saved.name, tier: saved.tier, is_active: true }; setSession(res, user); return json(res, 200, { user }, req); } setSession(res, b); return json(res, 200, { user: b }, req); }
    const admins = await readJson(FILE, []);
    const admin = admins.find(a => a.email?.toLowerCase() === email && a.is_active !== false);
    if (!admin || !verifyPassword(password, admin)) return json(res, 401, { error: 'Invalid email or password.' }, req);
    const user = { id: admin.id, email: admin.email, name: admin.name, tier: admin.tier, is_active: true };
    admin.last_login_at = new Date().toISOString();
    await writeJson(FILE, admins, `Update last login for ${admin.email}`);
    setSession(res, user); return json(res, 200, { user }, req);
  } catch (error) { return json(res, 500, { error: error.message || 'Authentication failed.' }, req); }
}


