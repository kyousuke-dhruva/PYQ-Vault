import { json, method } from "../_lib/http.js";
import { readJson, writeJson } from "../_lib/github.js";
import { deleteFile } from "../_lib/drive.js";

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.authorization || "";

  return Boolean(
    secret &&
    header === `Bearer ${secret}`
  );
}

export default async function handler(req, res) {
  if (!method(req, res, ["GET"])) return;

  if (!authorized(req)) {
    return json(res, 401, {
      error: "Unauthorized."
    });
  }

  try {
    const submissions = await readJson(
      "data/submissions.json",
      []
    );

    const now = Date.now();
    let cleaned = 0;
    let skipped = 0;

    for (const item of submissions) {
      if (item.status !== "rejected") {
        continue;
      }

      if (item.cleanup_deleted_at) {
        skipped++;
        continue;
      }

      if (!item.reviewed_at || !item.drive_file_id) {
        skipped++;
        continue;
      }

      const rejectedAt = new Date(item.reviewed_at).getTime();

      if (!Number.isFinite(rejectedAt)) {
        skipped++;
        continue;
      }

      if (now - rejectedAt < RETENTION_MS) {
        continue;
      }

      try {
        await deleteFile(item.drive_file_id);

        item.cleanup_deleted_at = new Date().toISOString();
        item.cleanup_status = "deleted";
        item.updated_at = item.cleanup_deleted_at;

        cleaned++;
      } catch (error) {
        item.cleanup_status = "failed";
        item.cleanup_error = error.message;
        item.updated_at = new Date().toISOString();

        console.error(
          `Failed to clean rejected submission ${item.id}:`,
          error
        );
      }
    }

    if (cleaned > 0) {
      await writeJson(
        "data/submissions.json",
        submissions,
        `Cleanup rejected submissions older than 7 days`
      );
    }

    return json(res, 200, {
      message: "Rejected submission cleanup completed.",
      cleaned,
      skipped
    });
  } catch (error) {
    console.error("Rejected submission cleanup failed:", error);

    return json(res, 500, {
      error: error.message
    });
  }
}
