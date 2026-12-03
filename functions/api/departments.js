import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import { getDepartments, getPapers } from "../_lib/catalog.js";
import { fileExistsCached } from "../_lib/drive.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  try {
    const [departments, papers] = await Promise.all([
      getDepartments(env),
      getPapers(env),
    ]);

    const available = await Promise.all(
      papers
        .filter((paper) => (paper.status || "approved") === "approved")
        .map(async (paper) => ({
          paper,
          exists: await fileExistsCached(paper.drive_file_id, env),
        }))
    );

    const counts = {};
    for (const { paper, exists } of available) {
      if (!exists) continue;
      const code = paper.department_code || paper.department;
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
