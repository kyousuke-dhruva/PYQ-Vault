const SCOPE = "https://www.googleapis.com/auth/drive";

const TOKEN_URL = "https://oauth2.googleapis.com/token";

let cachedAccessToken = null;
let cachedAccessTokenExpiresAt = 0;

async function accessToken() {
  if (
    cachedAccessToken &&
    Date.now() < cachedAccessTokenExpiresAt
  ) {
    return cachedAccessToken;
  }

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Google Drive OAuth is not configured. Add GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_OAUTH_REFRESH_TOKEN."
    );
  }

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error_description ||
      data.error ||
      "Unable to obtain Google Drive access token."
    );
  }

  cachedAccessToken = data.access_token;

  cachedAccessTokenExpiresAt =
    Date.now() +
    Math.max(
      60_000,
      ((Number(data.expires_in) || 3600) - 60) * 1000
    );

  return cachedAccessToken;
}

async function request(path, init = {}) {
  const token = await accessToken();

  const response = await fetch(
    `https://www.googleapis.com/drive/v3${path}`,
    {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.headers || {})
      }
    }
  );

  if (!response.ok) {
    const text = await response.text(); console.error("GOOGLE DRIVE ERROR:", response.status, text);

    throw new Error(
      `Google Drive error ${response.status}: ${text}`
    );
  }

  return response;
}

function escapeQuery(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'");
}

export function viewUrl(id) {
  return `https://drive.google.com/file/d/${id}/view`;
}

export async function findChildFolder(name, parentId) {
  const q = encodeURIComponent(
    `'${parentId}' in parents and name = '${escapeQuery(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );

  const response = await request(
    `/files?q=${q}&pageSize=10&fields=files(id,name)&spaces=drive`
  );

  const data = await response.json();

  return data.files?.[0] || null;
}

export async function ensureFolder(name, parentId) {
  const existing = await findChildFolder(name, parentId);

  if (existing) {
    return existing.id;
  }

  const response = await request("/files", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId]
    })
  });

  const data = await response.json();

  return data.id;
}

export async function ensurePath(rootId, parts) {
  let parent = rootId;

  for (const part of parts.filter(Boolean)) {
    parent = await ensureFolder(part, parent);
  }

  return parent;
}

export async function uploadPdf(bytes, filename, parentId) {
  if (!bytes) {
    throw new Error("Upload failed: PDF file data is missing.");
  }

  if (!Buffer.isBuffer(bytes) && !(bytes instanceof Uint8Array)) {
    bytes = Buffer.from(bytes);
  }
  const metadata = {
    name: filename,
    mimeType: "application/pdf",
    parents: [parentId]
  };

  const boundary = `pyqvault-${Date.now()}`;

  const metadataPart =
    `--${boundary}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    JSON.stringify(metadata) +
    "\r\n";

  const filePart =
    `--${boundary}\r\n` +
    "Content-Type: application/pdf\r\n\r\n";

  const closing =
    `\r\n--${boundary}--\r\n`;

  const encoder = new TextEncoder();

  const first =
    encoder.encode(metadataPart + filePart);

  const last =
    encoder.encode(closing);

  const body = new Uint8Array(
    first.length +
    bytes.length +
    last.length
  );

  let offset = 0;

  body.set(first, offset);
  offset += first.length;

  body.set(bytes, offset);
  offset += bytes.length;

  body.set(last, offset);

  async function sendUpload() {
    const token = await accessToken();

    return fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,webViewLink,parents",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type":
            `multipart/related; boundary=${boundary}`
        },
        body
      }
    );
  }

  let response = await sendUpload();

  /*
   * If Google rejects the cached access token,
   * clear it and obtain a fresh one once.
   */
  if (response.status === 401) {
    cachedAccessToken = null;
    cachedAccessTokenExpiresAt = 0;

    response = await sendUpload();
  }

  const data = await response.json();

  if (!response.ok) {
    console.error(
      "GOOGLE DRIVE UPLOAD ERROR:",
      response.status,
      data
    );

    throw new Error(
      data.error?.message ||
      `Google Drive upload failed (${response.status}).`
    );
  }

  return data;
}

export async function deleteFile(fileId) {
  if (!fileId) return false;

  const response = await request(
    `/files/${encodeURIComponent(fileId)}`,
    {
      method: "DELETE"
    }
  );

  return response.ok;
}
const FILE_EXISTS_CACHE_TTL = 60 * 1000;
const fileExistsCache = new Map();

export async function fileExistsCached(fileId) {
  if (!fileId) return false;

  const cached = fileExistsCache.get(fileId);

  if (
    cached &&
    Date.now() - cached.checkedAt < FILE_EXISTS_CACHE_TTL
  ) {
    return cached.exists;
  }

  const exists = await fileExists(fileId);

  fileExistsCache.set(fileId, {
    exists,
    checkedAt: Date.now()
  });

  return exists;
}
export async function moveFile(fileId, parentId) {
  const response = await request(
    `/files/${encodeURIComponent(fileId)}?addParents=${encodeURIComponent(parentId)}&fields=id,name,parents,webViewLink`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      }
    }
  );

  return response.json();
}

export async function fileExists(fileId) {
  if (!fileId) return false;

  const debugIds = new Set([
    '1pc4JgXKdUOFFwIs99wVPsXWMR8muGl39',
    '1IZkSb6zPEtzfsYYn1objEfN_XB5vMmZf',
    '1Y23SPYFBJgoIrgACo1tUjjoGgw3b-HmS',
    '1SmFuOhS4mjygIE-9C_9rBINpYKd0PIF3'
  ]);

  try {
    const response = await request(
      `/files/${encodeURIComponent(fileId)}?fields=id,name,trashed`
    );

    const data = await response.json();
    const exists = Boolean(data.id) && data.trashed !== true;

    if (debugIds.has(fileId)) {
      console.log('DRIVE_FILE_DIAGNOSTIC', {
        fileId,
        exists,
        returnedId: data.id || null,
        name: data.name || null,
        trashed: data.trashed ?? null
      });
    }

    return exists;
  } catch (error) {
    if (debugIds.has(fileId)) {
      console.error('DRIVE_FILE_DIAGNOSTIC_FAILED', {
        fileId,
        error: error.message
      });
    }

    return false;
  }
}

export async function downloadFile(fileId) {
  const token = await accessToken();

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) {
    const text = await response.text(); console.error("GOOGLE DRIVE ERROR:", response.status, text);

    throw new Error(
      `Google Drive download failed: ${text.slice(0, 500)}`
    );
  }

  return new Uint8Array(await response.arrayBuffer());
}

export async function listChildren(parentId) {
  const files = [];
  let pageToken = '';

  do {
    const params = new URLSearchParams({
      q: `'${parentId}' in parents and trashed = false`,
      pageSize: '100',
      fields: 'nextPageToken,files(id,name,mimeType,size,createdTime,webViewLink,parents)',
      spaces: 'drive'
    });

    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const response = await request(
      `/files?${params.toString()}`
    );

    const data = await response.json();

    files.push(...(data.files || []));

    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return files;
}

export function rootId() {
  const id = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;

  if (!id) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is missing.");
  }

  return id;
}










