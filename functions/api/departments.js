import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import { getDepartments, getPapers } from "../_lib/catalog.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  try {
    const [departments, papers] = await Promise.all([
      getDepartments(env),
      getPapers(env),
    ]);

    // Counts reflect approved catalogue records in D1. Google Drive
    // availability is checked by the individual paper-file endpoint.
    const counts = {};
    for (const paper of papers) {
      if ((paper.status || "approved") !== "approved") continue;
      const code = paper.department_code || paper.department;
      if (!code) continue;
      counts[code] = (counts[code] || 0) + 1;
    }

    return jsonResponse({
      departments: departments.map((department) => ({
        ...department,
        paper_count: counts[department.code] || 0,
        count: counts[department.code] || 0,
      })),
    });
  } catch (error) {
    console.error("DEPARTMENTS API ERROR:", error);
    return jsonResponse({ error: "Unable to load departments right now." }, 500);
  }
}
