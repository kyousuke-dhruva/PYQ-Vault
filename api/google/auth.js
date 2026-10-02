import { json } from "../_lib/http.js";

export default function handler(req, res) {
  if (req.method !== "GET") {
    return json(res, 405, { error: "Method not allowed." });
  }

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return json(res, 500, {
      error: "Google OAuth is not configured."
    });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: "https://www.googleapis.com/auth/drive"
  });

  res.statusCode = 302;
  res.setHeader(
    "Location",
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
  res.end();
}
