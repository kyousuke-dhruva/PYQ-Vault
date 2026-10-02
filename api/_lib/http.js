export function cors(res, req) {
  const origin = req?.headers?.origin;

  if (origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173") {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else {
    res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  }

  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Vary", "Origin");
}

export function json(res, status, data, req) {
  cors(res, req);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export function method(req, res, allowed) {
  if (req.method === "OPTIONS") {
    cors(res, req);
    res.statusCode = 204;
    res.end();
    return false;
  }

  if (!allowed.includes(req.method)) {
    res.setHeader("Allow", allowed.join(", "));
    json(res, 405, { error: "Method not allowed." }, req);
    return false;
  }

  return true;
}

export function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", chunk => {
      raw += chunk;

      if (raw.length > 1024 * 1024) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });

    req.on("end", () => {
      try {
        raw = raw.replace(/^\uFEFF/, "");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", reject);
  });
}

export function getQuery(req, key) {
  const url = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  return url.searchParams.get(key);
}
