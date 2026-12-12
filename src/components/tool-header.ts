/**
 * @file tool-header.ts
 * @description 下層ツールページ共通のヘッダーを動的に生成
 */

import { TOOLS } from "../tools";

function getPathSegments(path: string): string[] {
  return path.split("/").filter(Boolean);
}

function isPathMatched(
  currentSegments: string[],
  targetSegments: string[],
): boolean {
  if (targetSegments.length === 0) return false;

  const normalizedCurrent =
    currentSegments[currentSegments.length - 1] === "index.html"
      ? currentSegments.slice(0, -1)
      : currentSegments;

  if (normalizedCurrent.length < targetSegments.length) return false;

  // 末尾一致（通常ページ / index.html）
  const tailOffset = normalizedCurrent.length - targetSegments.length;
  let tailMatched = true;
  for (let i = 0; i < targetSegments.length; i++) {
    if (normalizedCurrent[tailOffset + i] !== targetSegments[i]) {
      tailMatched = false;
      break;
    }
  }
  if (tailMatched) return true;

  // 先頭一致（ツール配下の共有URLなど /<tool>/s/<id>）
  for (let i = 0; i < targetSegments.length; i++) {
    if (normalizedCurrent[i] !== targetSegments[i]) {
      return false;
    }
  }
  return true;
}

function findCurrentTool() {
  const currentSegments = getPathSegments(window.location.pathname);

  // パスの深い順（より具体的に一致するもの優先）に検索
  const sortedTools = [...TOOLS].sort(
    (a, b) => getPathSegments(b.path).length - getPathSegments(a.path).length,
  );

  for (const tool of sortedTools) {
    const targetSegments = getPathSegments(tool.path);
    if (isPathMatched(currentSegments, targetSegments)) {
      return tool;
    }
  }

  return null;
}

function initHeader(): void {
  const header = document.querySelector("header");
  if (!header) return;

  const tool = findCurrentTool();
  const title = header.dataset.title || (tool ? `モンスト ${tool.name}` : "");
  const subtitle = header.dataset.subtitle || (tool ? tool.description : "");

  if (!title) return;

  header.className = "w-full text-center px-12 sm:px-14";
  header.innerHTML = `
    <h1
      class="mx-auto max-w-4xl break-keep text-2xl leading-snug font-bold text-amber-300"
    >
      ${title}
    </h1>
    ${
      subtitle
        ? `<p class="mx-auto max-w-2xl text-center text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
      ${subtitle}
    </p>`
        : ""
    }
  `;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHeader);
} else {
  initHeader();
}
