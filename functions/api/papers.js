import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import { getPapers, mapPaper } from "../_lib/catalog.js";
import { fileExistsCached } from "../_lib/drive.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  try {
    const papers = await getPapers(env);
    const approved = papers.filter(
      (paper) => (paper.status || "approved") === "approved"
    );

    const available = await Promise.all(
      approved.map(async (paper) => {
        const exists = await fileExistsCached(paper.drive_file_id, env);
        return exists ? mapPaper(paper) : null;
      })
    );

    return jsonResponse(
      { papers: available.filter(Boolean) },
      200,
      { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" }
    );
  } catch (error) {
    console.error("PAPERS API ERROR:", error);
    return jsonResponse({ error: "Unable to load papers right now." }, 500);
  }
}
