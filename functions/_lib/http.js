/**
 * Shared HTTP helpers for Cloudflare Pages Functions.
 * Pages Functions use the standard Fetch API, not Node/Vercel req/res objects.
 */

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

export function methodNotAllowed(allowed) {
  return jsonResponse(
    { error: "Method not allowed." },
    405,
    { Allow: allowed.join(", ") },
  );
}
