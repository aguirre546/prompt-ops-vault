import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const ROOTS = [
  { prefix: "/src/", dir: path.join(__dirname, "src") },
  { prefix: "/prompts/", dir: path.join(__dirname, "prompts") },
  { prefix: "/", dir: path.join(__dirname, "public") },
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(requestPath).replace(/^\/+/, "");
  const resolved = path.normalize(path.join(root, decoded));
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (resolved !== root && !resolved.startsWith(rootWithSep)) return null;
  return resolved;
}

function resolveFile(urlPath) {
  const pathname = decodeURIComponent((urlPath.split("?")[0] || "/"));
  for (const root of ROOTS) {
    if (root.prefix !== "/" && !pathname.startsWith(root.prefix)) continue;
    const relative =
      root.prefix === "/"
        ? pathname === "/"
          ? "index.html"
          : pathname
        : pathname.slice(root.prefix.length);
    if (!relative) return { status: 404 };
    const filePath = safeJoin(root.dir, relative);
    if (!filePath) return { status: 403 };
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return { status: 200, filePath };
    }
    if (root.prefix !== "/") return { status: 404 };
  }
  return { status: 404 };
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end("Method Not Allowed");
    return;
  }

  const resolved = resolveFile(req.url || "/");
  if (resolved.status !== 200) {
    res.writeHead(resolved.status, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(resolved.status === 403 ? "Forbidden" : "Not Found");
    return;
  }

  const ext = path.extname(resolved.filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const stream = fs.createReadStream(resolved.filePath);
  res.writeHead(200, {
    "Content-Type": type,
    "Cache-Control": "no-cache",
  });
  if (req.method === "HEAD") {
    res.end();
    stream.destroy();
    return;
  }
  stream.pipe(res);
  stream.on("error", () => {
    if (!res.headersSent) res.writeHead(500);
    res.end("Server Error");
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Prompt Ops Vault running at http://127.0.0.1:${PORT}`);
});
