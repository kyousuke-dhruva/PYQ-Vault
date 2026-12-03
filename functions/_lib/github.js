/**
 * Cloudflare-compatible JSON storage using the GitHub Contents API.
 *
 * Required Cloudflare bindings:
 * - GITHUB_TOKEN (secret)
 * - GITHUB_OWNER
 * - GITHUB_REPO
 * - GITHUB_BRANCH
 *
 * The branch is deliberately required: staging must not silently write to
 * the production branch.
 */

const API_BASE = "https://api.github.com";
const READ_CACHE_TTL = 30_000;
const readCache = new Map();

function getConfig(env) {
  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH } = env || {};

  if (
    !GITHUB_TOKEN ||
    !GITHUB_OWNER ||
    !GITHUB_REPO ||
    !GITHUB_BRANCH
  ) {
    throw new Error(
      "GitHub storage is not configured. Set GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO and GITHUB_BRANCH."
    );
  }

  return { token: GITHUB_TOKEN, owner: GITHUB_OWNER, repo: GITHUB_REPO, branch: GITHUB_BRANCH };
}

function apiUrl(file, config) {
  const safePath = String(file)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return `${API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${safePath}`;
}

function requestHeaders(config) {
  return {
    Authorization: `Bearer ${config.token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
}

function decodeBase64Utf8(value) {
  const binary = atob(value.replace(/\\s/g, ""));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodeBase64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";

  // Chunking avoids exceeding the argument limit of String.fromCharCode.
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }

  return btoa(binary);
}

export async function readJson(file, fallback = [], env) {
  const config = getConfig(env);
  const cached = readCache.get(file);

  if (cached && Date.now() - cached.timestamp < READ_CACHE_TTL) {
    return cached.value;
  }

  const response = await fetch(
    `${apiUrl(file, config)}?ref=${encodeURIComponent(config.branch)}`,
    {
      headers: requestHeaders(config),
      cf: { cacheTtl: 0, cacheEverything: false },
    },
  );

  if (response.status === 404) {
    return fallback;
  }

  if (!response.ok) {
    throw new Error(`GitHub read failed (${response.status}).`);
  }

  const data = await response.json();

  if (typeof data.content !== "string") {
    throw new Error(`GitHub returned no file content for ${file}.`);
  }

  let value;
  try {
    value = JSON.parse(decodeBase64Utf8(data.content));
  } catch {
    throw new Error(`GitHub file ${file} does not contain valid JSON.`);
  }

  readCache.set(file, { value, timestamp: Date.now() });
  return value;
}

export async function writeJson(file, value, message, env) {
  const config = getConfig(env);
  const content = JSON.stringify(value, null, 2) + "\\n";
  const fileUrl = apiUrl(file, config);

  const existing = await fetch(
    `${fileUrl}?ref=${encodeURIComponent(config.branch)}`,
    { headers: requestHeaders(config) },
  );

  let sha;

  if (existing.ok) {
    const existingData = await existing.json();
    sha = existingData.sha;
  } else if (existing.status !== 404) {
    throw new Error(`GitHub pre-write check failed (${existing.status}).`);
  }

  const response = await fetch(fileUrl, {
    method: "PUT",
    headers: requestHeaders(config),
    body: JSON.stringify({
      message: message || `Update ${file}`,
      content: encodeBase64Utf8(content),
      branch: config.branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    const detail = body.slice(0, 300);

    if (response.status === 409 || response.status === 422) {
      throw new Error(
        `GitHub write conflict for ${file}. Another update may have changed this file; reload the latest data and retry. ${detail}`
      );
    }

    throw new Error(`GitHub write failed (${response.status}): ${detail}`);
  }

  readCache.delete(file);
  return response.json();
}
