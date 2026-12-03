const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
const ACCESS_TOKEN_SKEW_MS = 60_000;
const FILE_EXISTS_CACHE_TTL = 60_000;

const tokenCache = new Map();
const fileExistsCache = new Map();

function required(env, key) {
  const value = env?.[key];
  if (!value) throw new Error(`${key} is missing from Cloudflare environment variables.`);
  return value;
}

async function accessToken(env) {
  const clientId = required(env, "GOOGLE_OAUTH_CLIENT_ID");
  const clientSecret = required(env, "GOOGLE_OAUTH_CLIENT_SECRET");
  let refreshToken = env?.GOOGLE_OAUTH_REFRESH_TOKEN || "";
  if (!refreshToken && env?.GOOGLE_OAUTH_KV && env?.GOOGLE_TOKEN_ENCRYPTION_KEY) {
    const stored = await env.GOOGLE_OAUTH_KV.get("google_drive_refresh_token");
    if (stored) {
      const binary = atob(stored);
      const payload = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      const iv = payload.slice(0, 12);
      const ciphertext = payload.slice(12);
      const keyBytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(env.GOOGLE_TOKEN_ENCRYPTION_KEY),
      );
      const key = await crypto.subtle.importKey(
        "raw", keyBytes, { name: "AES-GCM" }, false, ["decrypt"],
      );
      const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv }, key, ciphertext,
      );
      refreshToken = new TextDecoder().decode(plaintext);
    }
  }
  if (!refreshToken) {
    throw new Error("Google Drive refresh token is not configured. Complete the secure Google OAuth connection.");
  }
  const cacheKey = clientId;

  const cached = tokenCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.value;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error_description || data.error || "Unable to obtain Google Drive access token.");
  }

  const value = data.access_token;
  const expiresAt = Date.now() + Math.max(
    ACCESS_TOKEN_SKEW_MS,
    ((Number(data.expires_in) || 3600) * 1000) - ACCESS_TOKEN_SKEW_MS,
  );

  tokenCache.set(cacheKey, { value, expiresAt });
  return value;
}

async function request(path, env, init = {}) {
  const token = await accessToken(env);
  const response = await fetch(`${DRIVE_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Drive error ${response.status}: ${detail.slice(0, 500)}`);
  }

  return response;
}

function escapeQuery(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function viewUrl(id) {
  return `https://drive.google.com/file/d/${id}/view`;
}

export async function findChildFolder(name, parentId, env) {
  const q = encodeURIComponent(
    `'${parentId}' in parents and name = '${escapeQuery(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
  );
  const response = await request(`/files?q=${q}&pageSize=10&fields=files(id,name)&spaces=drive`, env);
  const data = await response.json();
  return data.files?.[0] || null;
}

export async function ensureFolder(name, parentId, env) {
  const existing = await findChildFolder(name, parentId, env);
  if (existing) return existing.id;

  const response = await request("/files", env, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId],
    }),
  });
  const data = await response.json();
  return data.id;
}

export async function ensurePath(rootFolderId, parts, env) {
  let parent = rootFolderId;
  for (const part of parts.filter(Boolean)) {
    parent = await ensureFolder(part, parent, env);
  }
  return parent;
}

export async function uploadPdf(bytes, filename, parentId, env) {
  if (!bytes) throw new Error("Upload failed: PDF file data is missing.");

  const fileBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const metadata = {
    name: filename,
    mimeType: "application/pdf",
    parents: [parentId],
  };

  const boundary = `pyqvault-${crypto.randomUUID()}`;
  const encoder = new TextEncoder();
  const first = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`,
  );
  const last = encoder.encode(`\r\n--${boundary}--\r\n`);
  const body = new Uint8Array(first.length + fileBytes.length + last.length);
  body.set(first, 0);
  body.set(fileBytes, first.length);
  body.set(last, first.length + fileBytes.length);

  async function send() {
    const token = await accessToken(env);
    return fetch(
      `${UPLOAD_API}/files?uploadType=multipart&fields=id,name,size,webViewLink,parents`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    );
  }

  let response = await send();
  if (response.status === 401) {
    tokenCache.clear();
    response = await send();
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || `Google Drive upload failed (${response.status}).`);
  }
  return data;
}

export async function deleteFile(fileId, env) {
  if (!fileId) return false;
  await request(`/files/${encodeURIComponent(fileId)}`, env, { method: "DELETE" });
  fileExistsCache.delete(fileId);
  return true;
}

export async function fileExists(fileId, env) {
  if (!fileId) return false;
  try {
    const response = await request(
      `/files/${encodeURIComponent(fileId)}?fields=id,name,trashed`,
      env,
    );
    const data = await response.json();
    return Boolean(data.id) && data.trashed !== true;
  } catch {
    return false;
  }
}

export async function fileExistsCached(fileId, env) {
  if (!fileId) return false;
  const cached = fileExistsCache.get(fileId);
  if (cached && Date.now() - cached.checkedAt < FILE_EXISTS_CACHE_TTL) {
    return cached.exists;
  }

  const exists = await fileExists(fileId, env);
  fileExistsCache.set(fileId, { exists, checkedAt: Date.now() });
  return exists;
}

export async function moveFile(fileId, parentId, previousParentId, env) {
  const params = new URLSearchParams({
    addParents: parentId,
    fields: "id,name,parents,webViewLink",
  });
  if (previousParentId) params.set("removeParents", previousParentId);

  const response = await request(
    `/files/${encodeURIComponent(fileId)}?${params.toString()}`,
    env,
    { method: "PATCH" },
  );
  return response.json();
}

export async function downloadFile(fileId, env) {
  const token = await accessToken(env);
  const response = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } },
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Drive download failed: ${detail.slice(0, 500)}`);
  }

  return new Uint8Array(await response.arrayBuffer());
}

export async function listChildren(parentId, env) {
  const files = [];
  let pageToken = "";

  do {
    const params = new URLSearchParams({
      q: `'${parentId}' in parents and trashed = false`,
      pageSize: "100",
      fields: "nextPageToken,files(id,name,mimeType,size,createdTime,webViewLink,parents)",
      spaces: "drive",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const response = await request(`/files?${params.toString()}`, env);
    const data = await response.json();
    files.push(...(data.files || []));
    pageToken = data.nextPageToken || "";
  } while (pageToken);

  return files;
}

export function rootId(env) {
  return required(env, "GOOGLE_DRIVE_ROOT_FOLDER_ID");
}
