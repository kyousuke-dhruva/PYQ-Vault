import { readJson, writeJson } from "../functions/_lib/github.js";
import { deleteFile } from "../functions/_lib/drive.js";

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export async function cleanupRejected(env) {
  const submissions = await readJson("data/submissions.json", [], env);
  const now = Date.now();
  let cleaned = 0;
  let skipped = 0;

  for (const item of submissions) {
    if (item.status !== "rejected") continue;
    if (item.cleanup_deleted_at || !item.reviewed_at || !item.drive_file_id) {
      skipped += 1;
      continue;
    }

    const rejectedAt = new Date(item.reviewed_at).getTime();
    if (!Number.isFinite(rejectedAt)) {
      skipped += 1;
      continue;
    }
    if (now - rejectedAt < RETENTION_MS) continue;

    try {
      await deleteFile(item.drive_file_id, env);
      item.cleanup_deleted_at = new Date().toISOString();
      item.cleanup_status = "deleted";
      item.updated_at = item.cleanup_deleted_at;
      delete item.cleanup_error;
      cleaned += 1;
    } catch (error) {
      item.cleanup_status = "failed";
      item.cleanup_error = String(error?.message || "Drive deletion failed").slice(0, 300);
      item.updated_at = new Date().toISOString();
      console.error(`Rejected submission cleanup failed for ${item.id}`, error);
    }
  }

  if (cleaned > 0 || submissions.some((item) => item.cleanup_status === "failed" && item.updated_at)) {
    await writeJson(
      "data/submissions.json",
      submissions,
      "Cleanup rejected submissions older than 7 days",
      env,
    );
  }

  return { cleaned, skipped };
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(cleanupRejected(env));
  },
};
