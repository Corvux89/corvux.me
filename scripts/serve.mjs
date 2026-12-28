import { createReadStream } from "node:fs";
import { promises as fs } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(__filename), "..");
const distDir = path.join(projectRoot, "dist");
const resoluteDir = path.join(distDir, "resolute");
const resoluteHost = (process.env.RESOLUTE_HOST || "resolute.corvux.me").toLowerCase();
const port = Number(process.env.PORT || 8080);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT: ${process.env.PORT}`);
}

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".xml", "application/xml; charset=utf-8"],
  [".webp", "image/webp"],
]);

function requestHost(request) {
  return (request.headers.host || "").replace(/:\d+$/, "").toLowerCase();
}

function isInsideRoot(root, candidate) {
  const relativePath = path.relative(root, candidate);
  return relativePath === "" || (!relativePath.startsWith("..") && !path.isAbsolute(relativePath));
}

async function findFile(root, requestPath) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(requestPath);
  } catch {
    return { badRequest: true };
  }

  const candidate = path.resolve(root, `.${decodedPath}`);
  if (!isInsideRoot(root, candidate)) {
    return { forbidden: true };
  }

  const candidates = requestPath.endsWith("/")
    ? [path.join(candidate, "index.html")]
    : [candidate, ...(path.extname(candidate) ? [] : [path.join(candidate, "index.html"), `${candidate}.html`])];

  for (const filePath of candidates) {
    try {
      const stat = await fs.stat(filePath);
      if (stat.isFile() && isInsideRoot(root, filePath)) {
        return { filePath };
      }
    } catch (error) {
      if (error?.code !== "ENOENT" && error?.code !== "ENOTDIR") {
        throw error;
      }
    }
  }

  return {};
}

async function serve(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  const host = requestHost(request);
  const isResolute = host === resoluteHost;
  const url = new URL(request.url || "/", `http://${host || "localhost"}`);
  const isSharedStaticAsset = isResolute && url.pathname.startsWith("/static/");
  const root = isResolute && !isSharedStaticAsset ? resoluteDir : distDir;
  const result = await findFile(root, url.pathname);

  if (result.badRequest) {
    response.writeHead(400);
    response.end("Bad Request");
    return;
  }
  if (result.forbidden) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  if (!result.filePath) {
    const notFoundPath = path.join(root, "404.html");
    response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    if (request.method === "HEAD") {
      response.end();
    } else {
      createReadStream(notFoundPath).pipe(response);
    }
    return;
  }

  const contentType = contentTypes.get(path.extname(result.filePath).toLowerCase()) || "application/octet-stream";
  response.writeHead(200, {
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
  });
  if (request.method === "HEAD") {
    response.end();
  } else {
    createReadStream(result.filePath).pipe(response);
  }
}

const server = http.createServer((request, response) => {
  serve(request, response).catch((error) => {
    console.error("[server] request failed", error);
    if (!response.headersSent) {
      response.writeHead(500);
    }
    response.end("Internal Server Error");
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`[server] listening on port ${port}; ${resoluteHost} serves the Resolute site`);
});
