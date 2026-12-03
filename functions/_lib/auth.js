import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { Buffer } from "node:buffer";

const COOKIE = "pyq_session";
const MAX_AGE = 60 * 60 * 8;

function getSecret(env) {
  const secret = env?.SESSION_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    throw new Error("SESSION_SECRET must be configured as a Cloudflare secret (at least 32 characters).");
  }
  return secret;
}

function b64(value) {
  return Buffer.from(value).toString("base64url");
}

function unb64(value) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function sign(input, env) {
  return createHmac("sha256", getSecret(env))
    .update(input)
    .digest("base64url");
}

export function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(String(password), salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password, record) {
  const salt = record?.password_salt;
  const expectedHex = record?.password_hash;

  if (
    typeof salt !== "string" ||
    typeof expectedHex !== "string" ||
    !/^[a-f0-9]{128}$/i.test(expectedHex)
  ) {
    return false;
  }

  const actual = scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHex, "hex");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function makeSession(user, env) {
  const now = Date.now();
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    tier: user.tier,
    iat: now,
    exp: now + MAX_AGE * 1000,
  };
  const body = b64(JSON.stringify(payload));
  return `${body}.${sign(body, env)}`;
}

export function getSession(request, env) {
  const header = request.headers.get("Cookie") || "";
  const cookies = new Map();

  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;

    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();

    try {
      cookies.set(name, decodeURIComponent(value));
    } catch {
      // Ignore malformed cookie values.
    }
  }

  const token = cookies.get(COOKIE);
  if (!token) return null;

  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;

  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);

  try {
    const expected = sign(body, env);
    const actualBytes = Buffer.from(signature);
    const expectedBytes = Buffer.from(expected);

    if (
      actualBytes.length !== expectedBytes.length ||
      !timingSafeEqual(actualBytes, expectedBytes)
    ) {
      return null;
    }

    const payload = JSON.parse(unb64(body));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookie(user, env) {
  const token = makeSession(user, env);
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
}

export function clearSessionCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function unauthorizedResponse() {
  return new Response(JSON.stringify({ error: "Authentication required." }), {
    status: 401,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export function forbiddenResponse() {
  return new Response(JSON.stringify({ error: "You do not have permission to perform this action." }), {
    status: 403,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

const rank = { reviewer: 0, admin: 1, super_admin: 2 };

export function hasTier(tier, required) {
  return (rank[tier] ?? -1) >= (rank[required] ?? 99);
}

export function hasPermission(tier, permission) {
  const permissions = {
    reviewer: ["read_papers", "review_submissions", "publish_papers"],
    admin: [
      "read_papers",
      "review_submissions",
      "publish_papers",
      "manage_papers",
      "view_drive_stats",
      "view_audit_log",
    ],
    super_admin: [
      "read_papers",
      "review_submissions",
      "publish_papers",
      "manage_papers",
      "manage_departments",
      "manage_admins",
      "manage_settings",
      "view_drive_stats",
      "view_audit_log",
    ],
  };

  return (permissions[tier] || []).includes(permission);
}

export function requirePermission(request, env, permission) {
  const user = getSession(request, env);

  if (!user) {
    return { user: null, response: unauthorizedResponse() };
  }

  if (!hasPermission(user.tier, permission)) {
    return { user: null, response: forbiddenResponse() };
  }

  return { user, response: null };
}
