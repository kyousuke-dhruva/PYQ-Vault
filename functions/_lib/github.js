/**
 * Private application JSON storage backed by Cloudflare D1.
 *
 * Set a D1 database binding named PRIVATE_DB on the Pages project.
 * The table is created by migrations/0001_create_private_json_records.sql.
 *
 * No fallback to public GitHub JSON is permitted: a missing D1 binding fails
 * closed so private records cannot accidentally be written to a public repo.
 */
function database(env) {
  const db = env?.PRIVATE_DB;
  if (!db || typeof db.prepare !== "function") {
    throw new Error("Private storage is unavailable. Configure the PRIVATE_DB D1 binding before using this API.");
  }
  return db;
}

function validateKey(key) {
  if (typeof key !== "string" || !/^[a-z0-9/_-]+\.json$/i.test(key)) {
    throw new Error("Invalid private record key.");
  }
  return key;
}

export async function readJson(key, fallback = [], env) {
  const db = database(env);
  const recordKey = validateKey(key);
  const result = await db
    .prepare("SELECT json_value FROM private_json_records WHERE record_key = ?1")
    .bind(recordKey)
    .first();

  if (!result) return fallback;

  try {
    return JSON.parse(result.json_value);
  } catch {
    throw new Error(`Private record ${recordKey} contains invalid JSON.`);
  }
}

export async function writeJson(key, value, _message, env) {
  const db = database(env);
  const recordKey = validateKey(key);
  const json = JSON.stringify(value);

  if (typeof json !== "string") {
    throw new Error(`Private record ${recordKey} could not be serialized.`);
  }

  await db
    .prepare(`INSERT INTO private_json_records (record_key, json_value, updated_at)
      VALUES (?1, ?2, CURRENT_TIMESTAMP)
      ON CONFLICT(record_key) DO UPDATE SET
        json_value = excluded.json_value,
        updated_at = CURRENT_TIMESTAMP`)
    .bind(recordKey, json)
    .run();

  return { success: true, key: recordKey };
}
