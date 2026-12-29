import { createReadStream } from "node:fs";
import { promises as fs } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import nunjucks from "nunjucks";
import { marked } from "marked";

const __filename = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(__filename), "..");
const distDir = path.join(projectRoot, "dist");
const resoluteHost = (process.env.RESOLUTE_HOST || "resolute.corvux.me").toLowerCase();
const port = Number(process.env.PORT || 8080);
const resoluteSiteUrl = (process.env.RESOLUTE_URL || "https://resolute.corvux.me").replace(/\/+$/, "");
const resoluteTemplatesDir = path.join(projectRoot, "resolute", "templates");
const resoluteTemplates = new nunjucks.Environment(
  new nunjucks.FileSystemLoader(resoluteTemplatesDir),
  { autoescape: true }
);
let catalogModule;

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

async function getCatalogModule() {
  if (!catalogModule) {
    const models = await import("../dist/server/resolute/db/models.js");
    const { getDatabasePool } = await import("../resolute/db/pool.mjs");
    const webContent = await import("../resolute/db/web-content.mjs");
    catalogModule = { ...models, getDatabasePool, ...webContent };
  }
  return catalogModule;
}

function sendHtml(response, status, html, method) {
  response.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(method === "HEAD" ? undefined : html);
}

function formatCatalogLabel(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function serveResolute(request, response, url) {
  let segments;
  try {
    segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    sendHtml(response, 400, "Bad Request", request.method);
    return;
  }

  const {
    getCatalogSections,
    getDatabasePool,
    ResoluteCatalogModel,
    findWebContentByKey,
  } = await getCatalogModule();
  const sections = getCatalogSections();

  const webContentPages = new Map([
    ["house_rules", "House Rules"],
    ["errata", "Errata"],
    ["resources", "Resources"],
  ]);
  const webContentTitle = webContentPages.get(segments[0]);
  if (webContentTitle && segments.length === 1) {
    const page = await findWebContentByKey(segments[0]);
    if (!page) {
      sendHtml(response, 404, resoluteTemplates.render("404.html"), request.method);
      return;
    }
    const html = await marked.parse(typeof page.content === "string" ? page.content : "");
    sendHtml(
      response,
      200,
      resoluteTemplates.render("web-content.html", {
        title: webContentTitle,
        html,
      }),
      request.method
    );
    return;
  }

  if (segments.length === 0) {
    sendHtml(
      response,
      200,
      resoluteTemplates.render("index.html", { title: "Resolute", sections }),
      request.method
    );
    return;
  }

  if (url.pathname === "/sitemap.xml") {
    const catalog = new ResoluteCatalogModel(getDatabasePool());
    const pages = [{ url: "/" }];
    for (const section of sections) {
      pages.push({ url: `/${section.key}/` });
      const entries = await catalog.list(section.key);
      pages.push(...entries.map((entry) => ({ url: entry.url })));
    }
    const sitemap = resoluteTemplates.render("sitemap.xml", {
      pages: pages.map((page) => ({ loc: `${resoluteSiteUrl}${page.url}` })),
    });
    response.writeHead(200, {
      "Content-Type": "application/xml; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : sitemap);
    return;
  }

  const section = sections.find((candidate) => candidate.key === segments[0]);
  if (!section || segments.length > 2) {
    sendHtml(response, 404, resoluteTemplates.render("404.html"), request.method);
    return;
  }

  const catalog = new ResoluteCatalogModel(getDatabasePool());
  if (segments.length === 1) {
    const entries = await catalog.list(section.key);
    const table = section.table;
    const columnKeys = table.columns
      ? table.columns
      : [...new Set(entries.flatMap((entry) => Object.keys(entry.fields)))].sort().map((key) => ({
          key,
          label: formatCatalogLabel(key),
        }));
    const renderDetails = async (entry) => {
      const expandableContent = table.expandContent
        ? entry.content.filter((item) => table.expandContent.includes(item.key))
        : entry.content;
      const sectionsHtml = (await Promise.all(expandableContent.map(async (item) => (
        `<section>${await marked.parse(item.markdown)}</section>`
      )))).join("\n");
      const expandableMetadata = table.expandFields
        ? entry.metadata.filter((item) => table.expandFields.includes(item.key))
        : entry.metadata;
      const metadataHtml = expandableMetadata.length
        ? `<dl class="row entry-metadata">${expandableMetadata.map((item) => (
            `<dt class="col-sm-3">${item.label}</dt><dd class="col-sm-9">${item.value}</dd>`
          )).join("")}</dl>`
        : "";
      return `${metadataHtml}${sectionsHtml}`;
    };
    const renderedEntries = table.mode === "expand"
      ? await Promise.all(entries.map(async (entry) => ({
          ...entry,
          detailsHtml: await renderDetails(entry),
        })))
      : entries;
    sendHtml(
      response,
      200,
      resoluteTemplates.render("catalog.html", {
        title: section.label,
        html: "",
        entries: renderedEntries,
        columns: columnKeys,
        hasImage: entries.some((entry) => entry.imageUrl),
        hasSummary: entries.some((entry) => entry.summary),
        expandRows: table.mode === "expand",
        nameLabel: table.nameLabel || "Name",
        summaryLabel: table.summaryLabel || "Summary",
        columnCount: Number(entries.some((entry) => entry.imageUrl)) + 1
          + Number(entries.some((entry) => entry.summary)) + columnKeys.length,
      }),
      request.method
    );
    return;
  }

  const entry = await catalog.find(section.key, segments[1]);
  if (!entry) {
    sendHtml(response, 404, resoluteTemplates.render("404.html"), request.method);
    return;
  }

  const html = (await Promise.all(entry.content.map(async (item) => (
    `<section><h2>${item.label}</h2>${await marked.parse(item.markdown)}</section>`
  )))).join("\n");
  sendHtml(
    response,
    200,
    resoluteTemplates.render("entry.html", {
      title: entry.name,
      summary: entry.summary,
      imageUrl: entry.imageUrl,
      html,
      metadata: entry.metadata,
      section: section.key,
      sectionTitle: section.label,
    }),
    request.method
  );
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
  if (isResolute && !isSharedStaticAsset) {
    await serveResolute(request, response, url);
    return;
  }
  const result = await findFile(distDir, url.pathname);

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
    const notFoundPath = path.join(distDir, "404.html");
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
