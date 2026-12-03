import { jsonResponse, methodNotAllowed } from "../_lib/http.js";

/**
 * Temporary migration smoke-test endpoint.
 * Once deployed, GET /api/health should return { ok: true }.
 */
export function onRequest(context) {
  if (context.request.method !== "GET") {
    return methodNotAllowed(["GET"]);
  }

  return jsonResponse({
    ok: true,
    service: "pyq-vault-api",
    runtime: "cloudflare-pages-functions",
  });
}
