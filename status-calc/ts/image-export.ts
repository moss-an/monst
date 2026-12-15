/**
 * @file image-export.ts
 * @description 検索条件・検索結果のPNG画像生成・ダウンロード処理
 */

import * as CONSTANTS from "./constants";
import * as FRUITS from "./fruits";
import * as Logic from "./logic";
import { siteConfig } from "../../src/site-config";

export type ExportSortKey = "fruitCount" | "finalHp" | "finalAtk" | "finalSpd";
export type ExportSortOrder = "asc" | "desc";

export interface ExportConditionSummaryInput {
  baseHp: string;
  baseAtk: string;
  baseSpd: string;
  hpMin: string;
  hpMax: string;
  atkMin: string;
  atkMax: string;
  spdMin: string;
  spdMax: string;
  useCount: string;
  maxSlots: number;
  spotLabel: string;
  selectedGrades: FRUITS.FruitGrade[];
  selectedCategories: FRUITS.FruitCategory[];
  allSelectableCategories: FRUITS.FruitCategory[];
}

export interface ExportResultImageParams {
  condition: ExportConditionSummaryInput;
  targetResults: Logic.FruitCombinationResult[];
  totalCount: number;
  rangeStart: number;
  sortKey: ExportSortKey;
  sortOrder: ExportSortOrder;
}

function formatRangeText(minVal: string, maxVal: string, unit = ""): string {
  const hasMin = minVal.trim() !== "";
  const hasMax = maxVal.trim() !== "";
  if (!hasMin && !hasMax) return "指定なし";
  const minStr = hasMin ? `${minVal}${unit}` : "下限なし";
  const maxStr = hasMax ? `${maxVal}${unit}` : "上限なし";
  return `${minStr} 〜 ${maxStr}`;
}

function getSortLabelText(
  sortKey: ExportSortKey,
  sortOrder: ExportSortOrder,
): string {
  const keyLabelMap: Record<ExportSortKey, string> = {
    fruitCount: "実の個数",
    finalHp: "HP",
    finalAtk: "攻撃力",
    finalSpd: "スピード",
  };
  const dirLabel = sortOrder === "asc" ? "昇順" : "降順";
  return `${keyLabelMap[sortKey]}（${dirLabel}）`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  if (!text) return [""];
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let current = "";
    for (const ch of paragraph) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current !== "") {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function buildConditionSummaryLines(
  input: ExportConditionSummaryInput,
): { label: string; value: string }[] {
  const baseHp = input.baseHp.trim() || "0";
  const baseAtk = input.baseAtk.trim() || "0";
  const baseSpd = input.baseSpd.trim() || "0";
  const useCount = input.useCount.trim() || "0";
  const gradesText =
    input.selectedGrades.length > 0
      ? input.selectedGrades.join(" / ")
      : "未選択";

  const totalSelectable = input.allSelectableCategories.length;
  const selectedCount = input.selectedCategories.length;
  let catsText = "すべて選択中";

  if (selectedCount === 0) {
    catsText = "未選択";
  } else if (selectedCount < totalSelectable) {
    const unselected = input.allSelectableCategories.filter(
      (cat) => !input.selectedCategories.includes(cat),
    );
    if (selectedCount > unselected.length) {
      catsText = `${unselected.join("、")} を除く ${selectedCount}/${totalSelectable}種類`;
    } else {
      catsText = `${selectedCount}/${totalSelectable}種類（${input.selectedCategories.join("、")}）`;
    }
  }

  return [
    {
      label: "基礎ステータス",
      value: `HP ${baseHp} / 攻撃 ${baseAtk} / スピード ${baseSpd}`,
    },
    {
      label: "HP許容範囲",
      value: formatRangeText(input.hpMin, input.hpMax),
    },
    {
      label: "攻撃許容範囲",
      value: formatRangeText(input.atkMin, input.atkMax),
    },
    {
      label: "スピード許容範囲",
      value: formatRangeText(input.spdMin, input.spdMax),
    },
    {
      label: "モンスポット",
      value: input.spotLabel,
    },
    {
      label: "使用回数",
      value: `${useCount}回`,
    },
    {
      label: "実の上限数",
      value: `最大${input.maxSlots}個`,
    },
    {
      label: "実の等級",
      value: gradesText,
    },
    {
      label: "実の種類",
      value: catsText,
    },
  ];
}

function buildFileName(): string {
  const now = new Date();
  const ts = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    "_",
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");
  return `status-calc-${ts}.png`;
}

function isTouchOrMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const isIPadOs =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return isMobileUa || isIPadOs;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to convert canvas to PNG Blob"));
      }
    }, CONSTANTS.IMAGE_EXPORT_MIME_TYPE);
  });
}

function triggerAnchorDownload(url: string, fileName: string): void {
  const link = document.createElement("a");
  link.download = fileName;
  link.href = url;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportSearchResultImage({
  condition,
  targetResults,
  totalCount,
  rangeStart,
  sortKey,
  sortOrder,
}: ExportResultImageParams): Promise<boolean> {
  const rowsToDraw = targetResults.slice(0, CONSTANTS.IMAGE_EXPORT_MAX_LIMIT);
  if (totalCount === 0 || rowsToDraw.length === 0) {
    return false;
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable");
  }

  const width = 960;
  const padding = 28;
  const innerWidth = width - padding * 2;
  const fontFamily =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Noto Sans CJK JP", sans-serif';
  const monoFont =
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

  const rangeEnd = rangeStart + rowsToDraw.length - 1;
  const exportRangeLabel = `表示中 ${rangeStart.toLocaleString()}〜${rangeEnd.toLocaleString()}件`;
  const conditionItems = buildConditionSummaryLines(condition);

  const condLabelColWidth = 150;
  const condValueMaxWidth = innerWidth - condLabelColWidth - 28;
  ctx.font = `500 13px ${fontFamily}`;

  const measuredConditions = conditionItems.map((item) => {
    const lines = wrapCanvasText(ctx, item.value, condValueMaxWidth);
    const rowHeight = Math.max(24, lines.length * 19 + 8);
    return { ...item, lines, rowHeight };
  });

  const condBoxHeight =
    44 + measuredConditions.reduce((acc, c) => acc + c.rowHeight, 0) + 14;

  const fruitColX = padding + 76;
  const fruitColWidth = 376;
  const hpColRight = padding + 576;
  const atkColRight = padding + 716;
  const spdColRight = width - padding - 16;

  ctx.font = `500 13px ${fontFamily}`;
  const measuredRows = rowsToDraw.map((row) => {
    const fruitSummary =
      row.fruits.length === 0
        ? "わくわくの実なし（モンスポット・使用回数のみ）"
        : row.fruits.map((f) => f.name).join(" / ");
    const fruitLines = wrapCanvasText(ctx, fruitSummary, fruitColWidth);
    const rowHeight = Math.max(54, fruitLines.length * 19 + 22);
    return { row, fruitSummary, fruitLines, rowHeight };
  });

  const tableHeaderHeight = 36;
  const rowsHeight = measuredRows.reduce((acc, r) => acc + r.rowHeight, 0);
  const resultBoxHeight = 66 + tableHeaderHeight + rowsHeight + 14;
  const footerHeight = 28;
  const totalHeight =
    padding + 44 + 16 + condBoxHeight + 18 + resultBoxHeight + footerHeight;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = totalHeight * dpr;
  ctx.scale(dpr, dpr);

  // 背景
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, width, totalHeight);

  // タイトルヘッダー
  let cursorY = padding;
  ctx.fillStyle = "#fbbf24";
  ctx.font = `bold 22px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("わくわくの実 ステータス計算結果", padding, cursorY);
  cursorY += 44;

  // 検索条件カード
  drawRoundedRect(ctx, padding, cursorY, innerWidth, condBoxHeight, 12);
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#334155";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#fcd34d";
  ctx.font = `bold 15px ${fontFamily}`;
  ctx.fillText("検索条件", padding + 16, cursorY + 13);

  let condY = cursorY + 42;
  measuredConditions.forEach((item, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = "rgba(51, 65, 85, 0.55)";
      ctx.beginPath();
      ctx.moveTo(padding + 16, condY - 2);
      ctx.lineTo(width - padding - 16, condY - 2);
      ctx.stroke();
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 12.5px ${fontFamily}`;
    ctx.fillText(item.label, padding + 16, condY + 4);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = `500 13px ${fontFamily}`;
    item.lines.forEach((line, lIdx) => {
      ctx.fillText(
        line,
        padding + 16 + condLabelColWidth,
        condY + 3 + lIdx * 19,
      );
    });

    condY += item.rowHeight;
  });

  cursorY += condBoxHeight + 18;

  // 検索結果カード
  drawRoundedRect(ctx, padding, cursorY, innerWidth, resultBoxHeight, 12);
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.stroke();

  ctx.fillStyle = "#fcd34d";
  ctx.font = `bold 15px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.fillText(
    `検索結果（全 ${totalCount.toLocaleString()} 件中 ${exportRangeLabel}）`,
    padding + 16,
    cursorY + 13,
  );

  ctx.fillStyle = "#94a3b8";
  ctx.font = `12px ${fontFamily}`;
  ctx.textAlign = "right";
  ctx.fillText(
    `並び替え : ${getSortLabelText(sortKey, sortOrder)}`,
    width - padding - 16,
    cursorY + 15,
  );

  const tableTopY = cursorY + 42;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(padding + 12, tableTopY, innerWidth - 24, tableHeaderHeight);

  ctx.fillStyle = "#94a3b8";
  ctx.font = `600 12px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.fillText("個数", padding + 42, tableTopY + 11);

  ctx.textAlign = "left";
  ctx.fillText("わくわくの実の組み合わせ", fruitColX, tableTopY + 11);

  ctx.textAlign = "right";
  ctx.fillText("HP (+加命)", hpColRight, tableTopY + 11);
  ctx.fillText("攻撃力 (+加撃)", atkColRight, tableTopY + 11);
  ctx.fillText("スピード (+加速)", spdColRight, tableTopY + 11);

  let rowY = tableTopY + tableHeaderHeight;
  measuredRows.forEach(({ row, fruitLines, rowHeight }, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.fillRect(padding + 12, rowY, innerWidth - 24, rowHeight);
    }

    ctx.strokeStyle = "rgba(71, 85, 105, 0.45)";
    ctx.beginPath();
    ctx.moveTo(padding + 12, rowY + rowHeight);
    ctx.lineTo(width - padding - 12, rowY + rowHeight);
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.font = `13px ${monoFont}`;
    ctx.textAlign = "center";
    ctx.fillText(`${row.fruitCount}個`, padding + 42, rowY + 12);

    ctx.textAlign = "left";
    if (row.fruits.length === 0) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = `italic 12px ${fontFamily}`;
      ctx.fillText(fruitLines[0], fruitColX, rowY + 13);
    } else {
      ctx.fillStyle = "#f1f5f9";
      ctx.font = `13px ${fontFamily}`;
      fruitLines.forEach((line, lIdx) => {
        ctx.fillText(line, fruitColX, rowY + 11 + lIdx * 19);
      });
    }

    ctx.textAlign = "right";
    // HP
    ctx.fillStyle = "#fcd34d";
    ctx.font = `bold 13.5px ${monoFont}`;
    ctx.fillText(row.finalHp.toLocaleString(), hpColRight, rowY + 10);
    ctx.fillStyle = "#2dd4bf";
    ctx.font = `11px ${monoFont}`;
    ctx.fillText(
      `+${row.totalHpBonus.toLocaleString()}`,
      hpColRight,
      rowY + 29,
    );

    // ATK
    ctx.fillStyle = "#fcd34d";
    ctx.font = `bold 13.5px ${monoFont}`;
    ctx.fillText(row.finalAtk.toLocaleString(), atkColRight, rowY + 10);
    ctx.fillStyle = "#fb7185";
    ctx.font = `11px ${monoFont}`;
    ctx.fillText(
      `+${row.totalAtkBonus.toLocaleString()}`,
      atkColRight,
      rowY + 29,
    );

    // SPD
    ctx.fillStyle = "#fcd34d";
    ctx.font = `bold 13.5px ${monoFont}`;
    ctx.fillText(row.finalSpd.toFixed(2), spdColRight, rowY + 10);
    ctx.fillStyle = "#38bdf8";
    ctx.font = `11px ${monoFont}`;
    ctx.fillText(`+${row.totalSpdBonus.toFixed(2)}`, spdColRight, rowY + 29);

    rowY += rowHeight;
  });

  // フッター
  ctx.fillStyle = "#64748b";
  ctx.font = `500 11px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.fillText(
    `${siteConfig.siteName}  (${siteConfig.siteUrl})`,
    padding,
    totalHeight - 20,
  );

  ctx.font = `11px ${monoFont}`;
  ctx.textAlign = "right";
  ctx.fillText(
    `Generated: ${new Date().toLocaleString("ja-JP")}`,
    width - padding,
    totalHeight - 20,
  );

  const fileName = buildFileName();
  const blob = await canvasToPngBlob(canvas);
  const file = new File([blob], fileName, {
    type: CONSTANTS.IMAGE_EXPORT_MIME_TYPE,
  });

  // スマホ等のモバイル環境では Web Share API（画像ファイル共有）を優先
  if (
    isTouchOrMobileDevice() &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    (typeof navigator.canShare !== "function" ||
      navigator.canShare({ files: [file] }))
  ) {
    try {
      await navigator.share({
        files: [file],
        title: CONSTANTS.IMAGE_EXPORT_SHARE_TITLE,
      });
      return true;
    } catch (err: any) {
      // ユーザーが共有シートをキャンセルした場合は中断
      if (err && err.name === "AbortError") {
        return false;
      }
      // 共有失敗時は下のBlob URLフォールバックへ進む
    }
  }

  const blobUrl = URL.createObjectURL(blob);
  try {
    if (isTouchOrMobileDevice()) {
      // iOS Safari等で download 属性が効かない場合でも別タブで画像を表示して保存可能にする
      const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
      if (!opened) {
        triggerAnchorDownload(blobUrl, fileName);
      }
    } else {
      triggerAnchorDownload(blobUrl, fileName);
    }
    return true;
  } finally {
    // ブラウザがURLを読み込む時間を少し確保してから解放
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, CONSTANTS.BLOB_URL_REVOKE_DELAY_MS);
  }
}
