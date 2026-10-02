import crypto from 'node:crypto';

const COOKIE = 'pyq_session';
const SECRET = process.env.SESSION_SECRET || 'development-only-change-me';
const MAX_AGE = 60 * 60 * 8;

function b64(value) { return Buffer.from(value).toString('base64url'); }
function unb64(value) { return Buffer.from(value, 'base64url').toString('utf8'); }
function sign(input) { return crypto.createHmac('sha256', SECRET).update(input).digest('base64url'); }

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, record) {
  if (!record?.salt || !record?.password_hash) return false;
  const actual = crypto.scryptSync(password, record.salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(record.password_hash, 'hex'));
}

export function makeSession(user) {
  const payload = { sub: user.id, email: user.email, name: user.name, tier: user.tier, iat: Date.now(), exp: Date.now() + MAX_AGE * 1000 };
  const body = b64(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function getSession(req) {
  const header = req.headers.cookie || '';
  const cookies = Object.fromEntries(header.split(';').map(v => v.trim().split('=').map(decodeURIComponent)).filter(x => x.length === 2));
  const token = cookies[COOKIE];
  if (!token) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  const expected = sign(body);
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(unb64(body));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

export function setSession(res, user) {
  const token = makeSession(user);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure}`);
}

export function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function requireSession(req, res) {
  const session = getSession(req);
  if (!session) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Authentication required.' }));
    return null;
  }
  return session;
}

const rank = { viewer: 0, moderator: 1, admin: 2, super_admin: 3 };
export function hasTier(tier, required) { return (rank[tier] ?? -1) >= (rank[required] ?? 99); }
export function hasPermission(tier, permission) {
  const permissions = {
    viewer: ['read_papers'],
    moderator: ['read_papers', 'review_submissions', 'view_drive_stats', 'view_audit_log'],
    admin: ['read_papers', 'review_submissions', 'publish_papers', 'manage_papers', 'view_drive_stats', 'view_audit_log'],
    super_admin: ['read_papers', 'review_submissions', 'publish_papers', 'manage_papers', 'manage_departments', 'manage_admins', 'manage_settings', 'view_drive_stats', 'view_audit_log'],
  };
  return (permissions[tier] || []).includes(permission);
}
export function requirePermission(req, res, permission) {
  const user = requireSession(req, res);
  if (!user) return null;
  if (!hasPermission(user.tier, permission)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'You do not have permission to perform this action.' }));
    return null;
  }
  return user;
}
