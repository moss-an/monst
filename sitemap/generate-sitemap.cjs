const fs = require("node:fs");
const path = require("node:path");

const SITE_CONFIG_FILE = path.resolve("src/site-config.ts");
const DIST_DIR = path.resolve("dist");
const OUT_FILE = path.join(DIST_DIR, "sitemap.xml");
const EXCLUDE_PREFIXES = []; // 例: ["/draft/"]

function getSiteOriginFromSiteConfig() {
  const content = fs.readFileSync(SITE_CONFIG_FILE, "utf8");
  const match = content.match(/siteUrl:\s*["'`]([^"'`]+)["'`]/);
  if (!match) {
    throw new Error("siteUrl not found in src/site-config.ts");
  }
  return match[1].replace(/\/+$/, "");
}

function collectIndexHtml(dir, base = "") {
  const urls = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relPath = path.posix.join(base, entry.name);
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      urls.push(...collectIndexHtml(fullPath, relPath));
    } else if (entry.name === "index.html") {
      const routePath = base === "" ? "/" : `/${base}/`;
      if (EXCLUDE_PREFIXES.some((prefix) => routePath.startsWith(prefix))) {
        continue;
      }
      urls.push(routePath);
    }
  }
  return urls;
}

const siteOrigin = getSiteOriginFromSiteConfig();
const urls = collectIndexHtml(DIST_DIR)
  .map((routePath) => `${siteOrigin}${routePath}`)
  .sort();
const today = new Date().toISOString().slice(0, 10);

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(
    (loc) =>
      `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`,
  ),
  "</urlset>",
  "",
].join("\n");

fs.writeFileSync(OUT_FILE, xml, "utf8");
console.log(
  `Generated ${OUT_FILE} with ${urls.length} URLs from ${siteOrigin}.`,
);
