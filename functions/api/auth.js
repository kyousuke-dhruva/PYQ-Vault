import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import {
  clearSessionCookie,
  getSession,
  sessionCookie,
  verifyPassword,
} from "../_lib/auth.js";
import { readJson, writeJson } from "../_lib/github.js";

const ADMINS_FILE = "data/admins.json";

function jsonWithCookie(data, status, cookie) {
  return jsonResponse(data, status, { "Set-Cookie": cookie });
}

function bootstrapAdmin(env) {
  const email = String(env.INITIAL_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = env.INITIAL_ADMIN_PASSWORD;

  if (!email || !password) return null;

  return {
    id: "bootstrap-super-admin",
    email,
    name: env.INITIAL_ADMIN_NAME || "Super Admin",
    tier: "super_admin",
    is_active: true,
    bootstrap: true,
  };
}

export async function onRequest({ request, env }) {
  try {
    if (request.method === "GET") {
      const session = getSession(request, env);
      return jsonResponse({ user: session ? { ...session } : null });
    }

    if (request.method === "DELETE") {
      return jsonWithCookie({ ok: true }, 200, clearSessionCookie());
    }

    if (request.method !== "POST") {
      return methodNotAllowed(["GET", "POST", "DELETE"]);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "A valid JSON body is required." }, 400);
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return jsonResponse({ error: "Email and password are required." }, 400);
    }

    const bootstrap = bootstrapAdmin(env);

    if (
      bootstrap &&
      email === bootstrap.email &&
      password === String(env.INITIAL_ADMIN_PASSWORD)
    ) {
      const admins = await readJson(ADMINS_FILE, [], env);
      const saved = admins.find(
        (admin) =>
          admin.email?.toLowerCase() === email &&
          admin.is_active !== false
      );

      const user = saved
        ? {
            id: saved.id,
            email: saved.email,
            name: saved.name,
            tier: saved.tier,
            is_active: true,
          }
        : bootstrap;

      return jsonWithCookie(
        { user },
        200,
        sessionCookie(user, env)
      );
    }

    const admins = await readJson(ADMINS_FILE, [], env);
    const admin = admins.find(
      (item) =>
        item.email?.toLowerCase() === email &&
        item.is_active !== false
    );

    if (!admin || !verifyPassword(password, admin)) {
      return jsonResponse(
        { error: "Invalid email or password." },
        401
      );
    }

    const user = {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      tier: admin.tier,
      is_active: true,
    };

    admin.last_login_at = new Date().toISOString();

    await writeJson(
      ADMINS_FILE,
      admins,
      `Update last login for ${admin.email}`,
      env
    );

    return jsonWithCookie(
      { user },
      200,
      sessionCookie(user, env)
    );
  } catch (error) {
    console.error("AUTH API ERROR:", error);
    return jsonResponse(
      { error: "Authentication is temporarily unavailable." },
      500
    );
  }
}
