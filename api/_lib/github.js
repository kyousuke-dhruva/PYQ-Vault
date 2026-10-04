import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const localPath = file => path.join(root, file);

const READ_CACHE_TTL = 30_000;
const readCache = new Map();

function configured() {
  return Boolean(
    process.env.GITHUB_TOKEN &&
    process.env.GITHUB_OWNER &&
    process.env.GITHUB_REPO
  );
}

function headers() {
  return {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json'
  };
}

function url(file) {
  return `https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/contents/${file}`;
}

export async function readJson(file, fallback = []) {
  if (!configured()) {
    try {
      return JSON.parse(await fs.readFile(localPath(file), 'utf8'));
    } catch {
      return fallback;
    }
  }

  const cached = readCache.get(file);

  if (cached && Date.now() - cached.timestamp < READ_CACHE_TTL) {
    return cached.value;
  }

  const response = await fetch(
    `${url(file)}?ref=${encodeURIComponent(process.env.GITHUB_BRANCH || 'main')}`,
    { headers: headers() }
  );

  if (response.status === 404) return fallback;

  if (!response.ok) {
    throw new Error(`GitHub read failed (${response.status}).`);
  }

  const data = await response.json();

  const value = JSON.parse(
    Buffer.from(
      data.content.replace(/\n/g, ''),
      'base64'
    ).toString('utf8')
  );

  readCache.set(file, {
    value,
    timestamp: Date.now()
  });

  return value;
}

export async function writeJson(file, value, message) {
  const content = JSON.stringify(value, null, 2) + '\n';

  if (!configured()) {
    await fs.mkdir(path.dirname(localPath(file)), { recursive: true });
    await fs.writeFile(localPath(file), content);

    readCache.delete(file);

    return { local: true };
  }

  const branch = process.env.GITHUB_BRANCH || 'main';

  const existing = await fetch(
    `${url(file)}?ref=${encodeURIComponent(branch)}`,
    { headers: headers() }
  );

  let sha;

  if (existing.ok) {
    sha = (await existing.json()).sha;
  }

  const response = await fetch(url(file), {
    method: 'PUT',
    headers: headers(),
    body: JSON.stringify({
      message,
      content: Buffer.from(content).toString('base64'),
      branch,
      ...(sha ? { sha } : {})
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `GitHub write failed (${response.status}): ${body.slice(0, 300)}`
    );
  }

  readCache.delete(file);

  return response.json();
}