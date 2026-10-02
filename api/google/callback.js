import { json } from "../_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return json(res, 405, { error: "Method not allowed." });
  }

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error) {
    return json(res, 400, { error });
  }

  if (!code) {
    return json(res, 400, { error: "Missing OAuth authorization code." });
  }

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    return json(res, 500, {
      error: "Google OAuth is not configured."
    });
  }

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return json(res, 500, {
        error: data.error_description || data.error || "OAuth token exchange failed."
      });
    }

    if (!data.refresh_token) {
      return json(res, 500, {
        error: "Google did not return a refresh token. Revoke the previous authorization and try again."
      });
    }

    return json(res, 200, {
      message: "Google Drive authorization successful.",
      refreshToken: data.refresh_token,
      scope: data.scope,
      tokenType: data.token_type
    });
  } catch (error) {
    return json(res, 500, {
      error: error.message || "OAuth callback failed."
    });
  }
}
