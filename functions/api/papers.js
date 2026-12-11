import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import { getPapers, mapPaper } from "../_lib/catalog.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  try {
    const papers = await getPapers(env);
    const approved = papers
      .filter((paper) => (paper.status || "approved") === "approved")
      .map(mapPaper);

    // The catalogue is backed by approved D1 records. Do not make a
    // Google Drive request for every row: transient Drive failures must
    // not hide otherwise valid catalogue entries. File availability is
    // checked when an individual paper is opened.
    return jsonResponse(
      { papers: approved },
      200,
      { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" }
    );
  } catch (error) {
    console.error("PAPERS API ERROR:", error);
    return jsonResponse({ error: "Unable to load papers right now." }, 500);
  }
}
