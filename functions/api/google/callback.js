import { getSession } from "../../_lib/auth.js";
import { jsonResponse, methodNotAllowed } from "../../_lib/http.js";

function readCookie(request, name) {
  for (const part of (request.headers.get("Cookie") || "").split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return "";
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  const session = getSession(request, env);
  if (!session || session.tier !== "super_admin") {
    return jsonResponse({ error: "Super Admin authentication required." }, 401);
  }

  const url = new URL(request.url);
  const state = url.searchParams.get("state") || "";
  const expectedState = readCookie(request, "pyq_oauth_state");

  if (!state || !expectedState || state !== expectedState) {
    return jsonResponse({ error: "Invalid or expired OAuth state. Start the connection again." }, 400, {
      "Set-Cookie": "pyq_oauth_state=; Path=/api/google; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
    });
  }

  const code = url.searchParams.get("code");
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return jsonResponse({ error: oauthError }, 400, {
      "Set-Cookie": "pyq_oauth_state=; Path=/api/google; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
    });
  }
  if (!code) {
    return jsonResponse({ error: "Missing OAuth authorization code." }, 400);
  }

  const { GOOGLE_OAUTH_CLIENT_ID: clientId, GOOGLE_OAUTH_CLIENT_SECRET: clientSecret, GOOGLE_OAUTH_REDIRECT_URI: redirectUri } = env;
  if (!clientId || !clientSecret || !redirectUri) {
    return jsonResponse({ error: "Google OAuth is not configured." }, 500);
  }

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return jsonResponse({ error: data.error_description || data.error || "OAuth token exchange failed." }, 502);
    }

    if (!data.refresh_token) {
      return jsonResponse({ error: "Google did not return a refresh token. Revoke the previous authorization and reconnect." }, 400);
    }

    if (!env.GOOGLE_OAUTH_KV || !env.GOOGLE_TOKEN_ENCRYPTION_KEY) {
      return jsonResponse({ error: "Secure Google token storage is not configured. Add the GOOGLE_OAUTH_KV binding and GOOGLE_TOKEN_ENCRYPTION_KEY secret before connecting Drive." }, 503);
    }

    const encryptionKeyBytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(env.GOOGLE_TOKEN_ENCRYPTION_KEY),
    );
    const encryptionKey = await crypto.subtle.importKey(
      "raw", encryptionKeyBytes, { name: "AES-GCM" }, false, ["encrypt"],
    );
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv }, encryptionKey,
      new TextEncoder().encode(data.refresh_token),
    );
    const payload = new Uint8Array(iv.length + encrypted.byteLength);
    payload.set(iv, 0);
    payload.set(new Uint8Array(encrypted), iv.length);
    let binary = "";
    for (const byte of payload) binary += String.fromCharCode(byte);
    await env.GOOGLE_OAUTH_KV.put("google_drive_refresh_token", btoa(binary));

    return jsonResponse({
      message: "Google Drive authorization completed. The refresh token was encrypted and stored server-side.",
      scope: data.scope,
      tokenType: data.token_type,
    }, 200, {
      "Set-Cookie": "pyq_oauth_state=; Path=/api/google; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
      "Cache-Control": "no-store",
      "Pragma": "no-cache",
    });
  } catch (error) {
    console.error("GOOGLE OAUTH CALLBACK ERROR:", error);
    return jsonResponse({ error: "OAuth callback failed." }, 500);
  }
}
