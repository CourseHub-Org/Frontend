
import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8000;
const API_HOST = "coursehub-app.runasp.net";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".pdf": "application/pdf",
};

function proxyRequest(req, res) {
  const options = {
    hostname: API_HOST,
    port: 443,
    path: req.url,
    method: req.method,
    headers: {
      ...req.headers,
      host: API_HOST,
    },
  };

  // The browser talks to localhost, but the proxy
  // forwards requests to the real production API.
  delete options.headers.connection;

  const proxy = https.request(options, (apiRes) => {
    const headers = { ...apiRes.headers };

    // Rewrite upstream cookies for localhost.
    // The original API cookie domain cannot be used locally.
    if (headers["set-cookie"]) {
      headers["set-cookie"] = headers["set-cookie"].map(cookie =>
        cookie.replace(/;\s*Domain=[^;]*/i, "")
      );
    }

    res.writeHead(apiRes.statusCode, headers);
    apiRes.pipe(res);
  });

  proxy.on("error", (error) => {
    console.error("Proxy error:", error.message);

    if (!res.headersSent) {
      res.writeHead(502, {
        "Content-Type": "application/json",
      });
      res.end(JSON.stringify({
        error: "Local proxy could not reach production API",
      }));
    }
  });

  req.pipe(proxy);
}

function serveStatic(req, res) {
  let pathname;

  try {
    pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname
    );
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }

  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.resolve(ROOT, "." + requestedPath);

  if (
    filePath !== ROOT &&
    !filePath.startsWith(ROOT + path.sep)
  ) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404);
      return res.end("File not found");
    }

    const contentType =
      mimeTypes[path.extname(filePath).toLowerCase()] ||
      "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
    });

    if (req.method === "HEAD") return res.end();

    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;

  if (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/health" ||
    pathname.startsWith("/health/")
  ) {
    return proxyRequest(req, res);
  }

  serveStatic(req, res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Frontend + API proxy: http://127.0.0.1:${PORT}`);
  console.log(`API upstream: https://${API_HOST}`);
});
