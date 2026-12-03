#!/usr/bin/env node
/**
 * Import private JSON files into Cloudflare D1.
 *
 * Run from the repository root after creating the D1 database and applying
 * migrations/0001_create_private_json_records.sql:
 *
 *   npx wrangler d1 execute bu-exam-vault-private --remote \
 *     --file migrations/0001_create_private_json_records.sql
 *
 * Then import with a GitHub token that can read this repository:
 *
 *   GITHUB_TOKEN=... node scripts/migrate-private-json-to-d1.mjs
 *
 * Optional:
 *   D1_DATABASE=bu-exam-vault-private
 *   GITHUB_REF=cloudflare-migration
 *
 * This script never prints record contents, email addresses or password hashes.
 * It does not delete or modify the source JSON files.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const owner = "kyousuke-dhruva";
const repo = "PYQ-Vault";
const ref = process.env.GITHUB_REF || "cloudflare-migration";
const database = process.env.D1_DATABASE || "bu-exam-vault-private";
const token = process.env.GITHUB_TOKEN;

const files = [
  "data/admins.json",
  "data/submissions.json",
  "data/audit-log.json",
];

if (!token) {
  console.error("Missing GITHUB_TOKEN. Provide it through the environment; do not commit it.");
  process.exit(1);
}

async function fetchJson(path) {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) {
    throw new Error(`Unable to read ${path}: GitHub returned HTTP ${response.status}.`);
  }
  const result = await response.json();
  const binary = atob(String(result.content || "").replace(/\\s/g, ""));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

const records = [];
for (const path of files) {
  const value = await fetchJson(path);
  records.push({ key: path, json: JSON.stringify(value) });
  console.log(`Prepared ${path}: ${Array.isArray(value) ? value.length : "non-array"} records`);
}

const statements = records.map(({ key, json }) => ({
  sql: `INSERT INTO private_json_records (record_key, json_value, updated_at)
    VALUES (?1, ?2, CURRENT_TIMESTAMP)
    ON CONFLICT(record_key) DO UPDATE SET
      json_value = excluded.json_value,
      updated_at = CURRENT_TIMESTAMP`,
  params: [key, json],
}));

const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${process.env.CLOUDFLARE_D1_DATABASE_ID}/query`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql: "SELECT 1" }),
  },
);

if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_D1_DATABASE_ID || !process.env.CLOUDFLARE_API_TOKEN) {
  console.error("Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID and CLOUDFLARE_API_TOKEN.");
  process.exit(1);
}
if (!response.ok) {
  console.error(`Cloudflare API preflight failed: HTTP ${response.status}`);
  process.exit(1);
}

for (const statement of statements) {
  const result = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${process.env.CLOUDFLARE_D1_DATABASE_ID}/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(statement),
    },
  );
  const payload = await result.json();
  if (!result.ok || !payload.success) {
    throw new Error(`D1 import failed for a private record group (HTTP ${result.status}).`);
  }
  console.log("Imported one private record group.");
}

console.log(`Import completed into D1 database "${database}". Source files were not changed.`);
