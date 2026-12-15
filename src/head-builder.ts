/**
 * @file head-builder.ts
 * @description 各HTMLにheadタグを注入するViteプラグイン
 */

import { relative } from "path";
import type { Plugin } from "vite";
import {
  headSiteConfig,
  pagesHeadConfig,
  type PageHeadConfig,
} from "./head-config";
import type { PageKey } from "./site-config";

function escapeAttr(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function resolvePageKey(
  filename?: string,
  rootDir: string = process.cwd(),
): PageKey {
  if (!filename) return "main";
  const rel = relative(rootDir, filename).replace(/\\/g, "/");
  if (!rel || rel === "index.html") return "main";
  const match = rel.match(/^(.+?)[/]index\.html$/);
  return match ? match[1] : "main";
}

function resolvePageHead(pageKey: PageKey): PageHeadConfig {
  if (pagesHeadConfig[pageKey]) {
    return pagesHeadConfig[pageKey];
  }
  const normalizedPath = `${pageKey.replace(/^\/+|\/+$/g, "")}/`;
  return {
    path: normalizedPath,
    title: headSiteConfig.siteName,
    description: pagesHeadConfig.main?.description || "",
    extraHeadTags: [],
  };
}

function getRelPrefix(pageKey: PageKey, base: string = "./"): string {
  if (base.startsWith("/")) return base;
  if (pageKey === "main") return "./";
  const depth = pageKey.split("/").filter(Boolean).length;
  return "../".repeat(depth);
}

function applyPrefix(tag: string, prefix: string): string {
  return String(tag).replace(/\{prefix\}/g, prefix);
}

function buildWebSiteJsonLd(): string {
  // NOTE: 検索エンジンのサイト名判定仕様上、urlにはドメイン直下を指定
  const domainUrl = new URL("/", headSiteConfig.siteUrl).toString();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: headSiteConfig.siteName,
    url: domainUrl,
  };
  const safeJson = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  return `    <script type="application/ld+json">${safeJson}</script>`;
}

function buildHeadTags(pageKey: PageKey, base: string): string {
  const page = resolvePageHead(pageKey);
  const prefix = getRelPrefix(pageKey, base);
  const ogUrl = new URL(page.path, headSiteConfig.siteUrl).toString();
  const ogImage = page.ogImage || headSiteConfig.defaultOgImage;

  const customCommonTags = (headSiteConfig.commonHeadTags || []).map(
    (t) => `    ${applyPrefix(t, prefix)}`,
  );
  const customPageTags = (page.extraHeadTags || []).map(
    (t) => `    ${applyPrefix(t, prefix)}`,
  );

  const tags = [
    ...customCommonTags,
    `    <title>${escapeHtml(page.title)}</title>`,
    `    <meta name="description" content="${escapeAttr(page.description)}" />`,
    `    <meta property="og:title" content="${escapeAttr(page.title)}" />`,
    `    <meta property="og:description" content="${escapeAttr(page.description)}" />`,
    `    <meta property="og:site_name" content="${escapeAttr(headSiteConfig.siteName)}" />`,
    `    <meta property="og:image" content="${escapeAttr(ogImage)}" />`,
    `    <meta property="og:url" content="${escapeAttr(ogUrl)}" />`,
    `    <meta name="twitter:card" content="${escapeAttr(headSiteConfig.twitterCard)}" />`,
    ...(pageKey === "main" ? [buildWebSiteJsonLd()] : []),
    ...customPageTags,
  ];

  return tags.join("\n");
}

export function createSeoHeadPlugin(): Plugin {
  let rootDir = process.cwd();
  let base = "./";

  return {
    name: "seo-head-plugin",
    configResolved(config) {
      rootDir = config.root;
      base = config.base;
    },
    transformIndexHtml(html, ctx) {
      const pageKey = resolvePageKey(ctx?.filename, rootDir);
      const tags = buildHeadTags(pageKey, base);
      return html.replace("</head>", `${tags}\n  </head>`);
    },
  };
}
