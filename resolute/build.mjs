import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import { marked } from "marked";
import matter from "gray-matter";
import nunjucks from "nunjucks";
import process from "node:process";

const __filename = fileURLToPath(import.meta.url);
const resoluteDir = path.dirname(__filename);
const contentDir = path.join(resoluteDir, "content");
const catalogsDir = path.join(resoluteDir, "catalogs");
const assetsDir = path.join(resoluteDir, "assets");
const templatesDir = path.join(resoluteDir, "templates");
export const resoluteWatchDirs = [contentDir, catalogsDir, assetsDir, templatesDir];
const siteUrl = (process.env.RESOLUTE_URL || "https://resolute.corvux.me").replace(/\/+$/, "");

const catalogSections = new Set([
  "species",
  "classes",
  "archetypes",
  "backgrounds",
  "feats",
  "maneuvers",
  "fighting_styles",
  "fighting_masteries",
  "lightsaber_forms",
  "weapon_focus",
  "weapon_supremacies",
  "class_improvements",
  "multiclass_improvements",
  "splashclass_improvements",
  "weapons",
  "armor",
  "adventuring",
  "consumables",
  "item_modifications",
  "droid_customizations",
  "cybernetic_augmentation",
  "enhanced_items",
  "tech_powers",
  "force_powers",
]);

const nunjucksEnv = new nunjucks.Environment(
  new nunjucks.FileSystemLoader(templatesDir),
  { autoescape: true }
);

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function renderToFile(outputPath, templateName, context) {
  const output = nunjucksEnv.render(templateName, context);
  await ensureDir(path.dirname(outputPath));
  const tempPath = `${outputPath}.tmp`;
  await fs.writeFile(tempPath, output, "utf8");
  await fs.rename(tempPath, outputPath);
}

async function listMarkdownFiles(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listMarkdownFiles(entryPath));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      files.push(entryPath);
    }
  }

  return files;
}

function getMarkdownPage(markdown, sourcePath) {
  const lines = markdown.split(/\r?\n/);
  const firstContentLine = lines.findIndex((line) => line.trim());
  let title = path.basename(sourcePath, ".md").replaceAll("_", " ");
  let content = markdown;

  if (firstContentLine >= 0 && /^#\s+/.test(lines[firstContentLine])) {
    title = lines[firstContentLine].replace(/^#\s+/, "").trim();
    lines.splice(firstContentLine, 1);
    content = lines.join("\n");
  }

  return { title, html: marked.parse(content) };
}

function getMarkdownPageOutput(sourcePath, outputDir) {
  const relativePath = path.relative(contentDir, sourcePath);
  const withoutExtension = relativePath.slice(0, -".md".length);
  const isIndex = path.basename(withoutExtension) === "index";
  const pagePath = isIndex ? path.dirname(withoutExtension) : withoutExtension;
  const urlPath = pagePath === "." ? "" : `${pagePath.split(path.sep).join("/")}/`;

  return {
    output: path.join(outputDir, pagePath, "index.html"),
    url: `/${urlPath}`,
  };
}

function formatCatalogValue(value) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (Array.isArray(value)) {
    return value.map(formatCatalogValue).join(", ");
  }
  if (value && typeof value === "object") {
    return JSON.stringify(value);
  }
  return value == null ? "" : String(value);
}

function formatCatalogLabel(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function getImageUrl(imagePath, sourcePath) {
  if (imagePath == null || imagePath === "") {
    return "";
  }
  if (typeof imagePath !== "string") {
    throw new Error(`Catalog image must be an HTTPS URL or relative path under resolute/assets: ${sourcePath}`);
  }

  if (/^[a-z][a-z\d+.-]*:/i.test(imagePath)) {
    const imageUrl = new URL(imagePath);
    if (imageUrl.protocol !== "https:" || !imageUrl.hostname || imageUrl.username || imageUrl.password) {
      throw new Error(`External catalog images must use an HTTPS URL without credentials: ${sourcePath}`);
    }
    return imageUrl.href;
  }

  if (path.isAbsolute(imagePath) || imagePath.includes("\\")) {
    throw new Error(`Catalog image must be relative to resolute/assets: ${sourcePath}`);
  }

  const imageFile = path.resolve(assetsDir, imagePath);
  const relativePath = path.relative(assetsDir, imageFile);
  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error(`Catalog image must be inside resolute/assets: ${sourcePath}`);
  }

  const imageStat = await fs.stat(imageFile);
  if (!imageStat.isFile()) {
    throw new Error(`Catalog image is not a file: ${imageFile}`);
  }

  const encodedPath = relativePath
    .split(path.sep)
    .map(encodeURIComponent)
    .join("/");
  return `/assets/${encodedPath}`;
}

async function buildCatalogEntries(section, outputPaths, outputDir) {
  const catalogDir = path.join(catalogsDir, section);
  let markdownFiles;
  try {
    markdownFiles = (await listMarkdownFiles(catalogDir)).sort();
  } catch (error) {
    if (error?.code === "ENOENT") {
      return { entries: [], columns: [], hasSummary: false };
    }
    throw error;
  }

  const entries = [];
  const fieldKeys = new Set();
  let hasSummary = false;

  for (const sourcePath of markdownFiles) {
    const relativePath = path.relative(catalogDir, sourcePath);
    const slugParts = relativePath.slice(0, -".md".length).split(path.sep);
    if (slugParts.some((part) => !/^[a-z0-9][a-z0-9_-]*$/.test(part))) {
      throw new Error(`Invalid catalog entry path: ${relativePath}`);
    }

    const parsed = matter(await fs.readFile(sourcePath, "utf8"));
    const data = parsed.data;
    if (!data || Array.isArray(data) || typeof data !== "object") {
      throw new Error(`Catalog entry must have YAML frontmatter: ${sourcePath}`);
    }

    const name = typeof data.name === "string" ? data.name.trim() : "";
    if (!name) {
      throw new Error(`Catalog entry must include a non-empty "name": ${sourcePath}`);
    }

    const summary = formatCatalogValue(data.summary);
    const imageUrl = await getImageUrl(data.image, sourcePath);
    hasSummary ||= Boolean(summary);
    const fields = {};
    const metadata = [];

    for (const [key, value] of Object.entries(data)) {
      if (key === "name" || key === "summary" || key === "image") {
        continue;
      }
      const displayValue = formatCatalogValue(value);
      fields[key] = displayValue;
      metadata.push({ label: formatCatalogLabel(key), value: displayValue });
      fieldKeys.add(key);
    }

    const encodedSlug = slugParts.map(encodeURIComponent).join("/");
    const url = `/${section}/${encodedSlug}/`;
    const outputPath = path.join(outputDir, section, ...slugParts, "index.html");
    if (outputPaths.has(outputPath)) {
      throw new Error(`Multiple Markdown files resolve to ${url}`);
    }
    outputPaths.add(outputPath);

    entries.push({ name, summary, fields, metadata, url, imageUrl });
    await renderToFile(outputPath, "entry.html", {
      title: name,
      summary,
      imageUrl,
      html: marked.parse(parsed.content),
      metadata,
      section,
      sectionTitle: formatCatalogLabel(section),
    });
  }

  entries.sort((left, right) => left.name.localeCompare(right.name));
  const columns = [...fieldKeys]
    .sort()
    .map((key) => ({ key, label: formatCatalogLabel(key) }));
  return {
    entries,
    columns,
    hasImage: entries.some((entry) => entry.imageUrl),
    hasSummary,
  };
}

async function copyAssets(outputDir) {
  await fs.cp(assetsDir, path.join(outputDir, "assets"), {
    recursive: true,
    filter: (sourcePath) => path.basename(sourcePath) !== ".gitkeep",
  });
}

export async function buildResoluteSite(outputDir) {
  await fs.rm(outputDir, { recursive: true, force: true });
  await ensureDir(outputDir);
  const markdownFiles = (await listMarkdownFiles(contentDir)).sort();
  const pages = [];
  const outputPaths = new Set();

  for (const sourcePath of markdownFiles) {
    const markdown = await fs.readFile(sourcePath, "utf8");
    const pageContent = getMarkdownPage(markdown, sourcePath);
    const pageOutput = getMarkdownPageOutput(sourcePath, outputDir);
    const section = pageOutput.url.replace(/^\/|\/$/g, "");
    if (outputPaths.has(pageOutput.output)) {
      throw new Error(`Multiple Markdown files resolve to ${pageOutput.url}`);
    }
    outputPaths.add(pageOutput.output);
    pages.push({ ...pageContent, ...pageOutput });

    if (catalogSections.has(section)) {
      const catalog = await buildCatalogEntries(section, outputPaths, outputDir);
      pages.push(...catalog.entries.map((entry) => ({
        title: entry.name,
        url: entry.url,
      })));
      await renderToFile(pageOutput.output, "catalog.html", {
        ...pageContent,
        ...catalog,
        section,
        columnCount: 1 + Number(catalog.hasSummary) + catalog.columns.length,
      });
    } else {
      await renderToFile(pageOutput.output, "page.html", pageContent);
    }
  }

  await renderToFile(path.join(outputDir, "404.html"), "404.html", { pages });
  await renderToFile(path.join(outputDir, "sitemap.xml"), "sitemap.xml", {
    pages: pages.map((page) => ({ loc: `${siteUrl}${page.url}` })),
  });
  await copyAssets(outputDir);
}
