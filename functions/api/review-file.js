import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import { requirePermission } from "../_lib/auth.js";
import { readJson } from "../_lib/github.js";
import { downloadFile } from "../_lib/drive.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  const { user, response: authResponse } = requirePermission(
    request,
    env,
    "review_submissions",
  );
  if (authResponse) return authResponse;

  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return jsonResponse({ error: "Submission ID is required." }, 400);

    const submissions = await readJson("data/submissions.json", [], env);
    const item = submissions.find(
      (submission) => submission.id === id && submission.status === "pending",
    );

    if (!item?.drive_file_id) {
      return jsonResponse({ error: "Pending submission or PDF not found." }, 404);
    }

    const bytes = await downloadFile(item.drive_file_id, env);
    const filename = String(item.filename || "submission.pdf").replace(/["\\\r\n]/g, "_");

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("REVIEW PDF PREVIEW ERROR:", error);
    return jsonResponse({ error: "Unable to load the submission PDF." }, 500);
  }
}
