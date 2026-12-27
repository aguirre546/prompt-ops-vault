import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(requestPath);
  const resolved = path.normalize(path.join(root, decoded));
  if (!resolved.startsWith(root)) return null;
  return resolved;
}

function resolveFile(pathname) {
  if (pathname === "/" || pathname === "/index.html") {
    return path.join(__dirname, "public", "index.html");
  }
  if (pathname.startsWith("/lib/")) {
    return safeJoin(path.join(__dirname, "lib"), pathname.slice("/lib/".length));
  }
  if (pathname.startsWith("/prompts/")) {
    return safeJoin(path.join(__dirname, "prompts"), pathname.slice("/prompts/".length));
  }
  return safeJoin(path.join(__dirname, "public"), pathname.replace(/^\//, ""));
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Cache-Control": "no-cache", ...headers });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Method not allowed", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  let pathname;
  try {
    pathname = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`).pathname;
  } catch {
    send(res, 400, "Bad request", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  const filePath = resolveFile(pathname);
  if (!filePath) {
    send(res, 400, "Bad request", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
      return;
    }
    const type = MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    if (req.method === "HEAD") {
      send(res, 200, "", { "Content-Type": type });
      return;
    }
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        send(res, 500, "Server error", { "Content-Type": "text/plain; charset=utf-8" });
        return;
      }
      send(res, 200, data, { "Content-Type": type });
    });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Prompt Ops Vault running at http://localhost:${PORT}`);
});
