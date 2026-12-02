/**
 * @file image-export.ts
 * @description ランク計算結果・設定内容のPNG画像生成・ダウンロード処理
 */

import * as CONSTANTS from "./constants";
import * as Logic from "./logic";
import { siteConfig } from "../../src/site-config";

export interface ExportRankSummaryInput {
  currentRank: string;
  currentExp: number;
  targetRank: string;
  targetExp: number;
  fallbackStartRank: number;
  fallbackEffectiveExp: number;
  baseMultiplier: number;
  totalMultiplier: number;
  wakuwakuLabel: string;
  spotLabel: string;
  eventLabel: string;
  expUpMonsterLabel: string;
  luckBonusLabel: string;
  multiLabel: string;
  customMultiplier: string;
  questName: string;
  baseExp: number;
  clearSec: number;
  runsPerHour: number;
  requiredTotalExp: number;
  earnedExpPerRun: number;
  totalRuns: number;
  timeResult: Logic.FormattedTime;
  hasSchedule: boolean;
  fromDate: string;
  toDate: string;
  scheduleDaysCount: number;
  dailyRequiredRuns: number;
  dailyTimeResult: Logic.FormattedTime;
  isDailyTimeExceeding24Hours: boolean;
}

function formatTimeText(t: Logic.FormattedTime, suffix = ""): string {
  const parts: string[] = [];
  if (t.days > 0) parts.push(`${t.days.toLocaleString()}日`);
  if (t.days > 0 || t.hours > 0) parts.push(`${t.hours.toLocaleString()}時間`);
  parts.push(`${t.minutes.toLocaleString()}分${suffix}`);
  return parts.join(" ");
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
  return `rank-calc-${ts}.png`;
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

interface MeasuredRow {
  label: string;
  value: string;
  lines: string[];
  rowHeight: number;
}

function measureRows(
  ctx: CanvasRenderingContext2D,
  rows: { label: string; value: string }[],
  labelColWidth: number,
  valueMaxWidth: number,
  fontFamily: string,
): MeasuredRow[] {
  ctx.font = `500 13px ${fontFamily}`;
  return rows.map((item) => {
    const lines = wrapCanvasText(ctx, item.value, valueMaxWidth);
    const rowHeight = Math.max(24, lines.length * 19 + 8);
    return { ...item, lines, rowHeight };
  });
}

function drawCardRows(
  ctx: CanvasRenderingContext2D,
  rows: MeasuredRow[],
  x: number,
  startY: number,
  width: number,
  labelColWidth: number,
  fontFamily: string,
  monoFont: string,
): number {
  let y = startY;
  rows.forEach((item, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = "rgba(51, 65, 85, 0.55)";
      ctx.beginPath();
      ctx.moveTo(x + 16, y - 2);
      ctx.lineTo(x + width - 16, y - 2);
      ctx.stroke();
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 12.5px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillText(item.label, x + 16, y + 4);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = `500 13px ${monoFont}`;
    item.lines.forEach((line, lIdx) => {
      ctx.fillText(line, x + 16 + labelColWidth, y + 3 + lIdx * 19);
    });

    y += item.rowHeight;
  });
  return y;
}

export async function exportRankResultImage(
  data: ExportRankSummaryInput,
): Promise<boolean> {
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

  // UI側の入力表示（ランク・秒数はカンマなし、経験値・周回数・日数はカンマあり）に揃える
  const curRankLabel =
    data.currentRank.trim() !== ""
      ? `ランク ${Number(data.currentRank).toString()}`
      : "未指定";
  const tgtRankLabel =
    data.targetRank.trim() !== ""
      ? `ランク ${Number(data.targetRank).toString()}`
      : "未指定";

  const customMultText =
    data.customMultiplier.trim() !== ""
      ? data.customMultiplier.trim()
      : "1（未指定）";

  const settingRows: { label: string; value: string }[] = [
    { label: "現在のランク", value: curRankLabel },
    {
      label: "現在の累計経験値",
      value: `${data.currentExp.toLocaleString()} Exp`,
    },
    { label: "目標のランク", value: tgtRankLabel },
    {
      label: "目標の累計経験値",
      value: `${data.targetExp.toLocaleString()} Exp`,
    },
    {
      label: "区間テーブル終端",
      value: `ランク ${data.fallbackStartRank.toString()} 以降 ${data.fallbackEffectiveExp.toLocaleString()} Exp/ランク`,
    },
    { label: "リザルト倍率", value: `約${data.baseMultiplier.toFixed(2)}倍` },
    { label: "トータル倍率", value: `約${data.totalMultiplier.toFixed(2)}倍` },
    { label: "わくわくの実", value: data.wakuwakuLabel },
    { label: "モンスポット", value: data.spotLabel },
    { label: "イベント", value: data.eventLabel },
    { label: "経験値アップモンスター", value: data.expUpMonsterLabel },
    { label: "運極ボーナス", value: data.luckBonusLabel },
    { label: "マルチプレイ", value: data.multiLabel },
    { label: "カスタム倍率", value: customMultText },
    { label: "クエスト選択", value: data.questName },
    {
      label: "1周の基礎獲得経験値",
      value: `${data.baseExp.toLocaleString()} Exp`,
    },
    {
      label: "1周の平均時間",
      value: `${data.clearSec.toString()}秒（1時間あたり約${data.runsPerHour.toLocaleString()}周）`,
    },
  ];

  const scheduleMetaText = `対象日数: ${data.scheduleDaysCount.toLocaleString()}日（${data.fromDate || "未指定"} 〜 ${data.toDate || "未指定"}）`;
  const scheduleCards = [
    {
      title: "1日の必要周回数",
      main: `${data.dailyRequiredRuns.toLocaleString()} 周/日`,
    },
    {
      title: "1日の必要周回時間",
      main: formatTimeText(data.dailyTimeResult, "/日"),
    },
  ];

  const labelColWidth = 190;
  const valueMaxWidth = innerWidth - labelColWidth - 32;

  const measuredSettings = measureRows(
    ctx,
    settingRows,
    labelColWidth,
    valueMaxWidth,
    fontFamily,
  );

  const summaryGridHeight = 96;
  const settingBoxHeight =
    44 + measuredSettings.reduce((acc, r) => acc + r.rowHeight, 0) + 14;

  const scheduleInnerWidth = innerWidth - 32;
  const scheduleCardGap = 14;
  const scheduleCardWidth = (scheduleInnerWidth - scheduleCardGap) / 2;
  const scheduleCardHeight = 82;
  const scheduleWarningHeight = data.isDailyTimeExceeding24Hours ? 54 : 0;
  const scheduleBoxHeight = data.hasSchedule
    ? 44 +
      26 +
      10 +
      scheduleCardHeight +
      (data.isDailyTimeExceeding24Hours ? 12 + scheduleWarningHeight : 0) +
      16
    : 0;

  const footerHeight = 28;

  const totalHeight =
    padding +
    44 +
    14 +
    summaryGridHeight +
    18 +
    settingBoxHeight +
    (data.hasSchedule ? 18 + scheduleBoxHeight : 0) +
    footerHeight;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = totalHeight * dpr;
  ctx.scale(dpr, dpr);

  // 背景
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, width, totalHeight);

  // タイトル
  let cursorY = padding;
  ctx.fillStyle = "#fbbf24";
  ctx.font = `bold 22px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("ランク計算結果", padding, cursorY);
  cursorY += 44;

  // 計算結果サマリー（4カード横並び）
  const cardGap = 12;
  const cardWidth = (innerWidth - cardGap * 3) / 4;
  const summaryCards = [
    {
      title: "必要総経験値",
      main: data.requiredTotalExp.toLocaleString(),
      sub: "Exp",
    },
    {
      title: "1周の獲得経験値",
      main: data.earnedExpPerRun.toLocaleString(),
      sub: "Exp",
    },
    {
      title: "必要周回数",
      main: data.totalRuns.toLocaleString(),
      sub: "周",
    },
    {
      title: "推定所要時間",
      main: formatTimeText(data.timeResult),
      sub: "",
    },
  ];

  summaryCards.forEach((card, idx) => {
    const cx = padding + idx * (cardWidth + cardGap);
    drawRoundedRect(ctx, cx, cursorY, cardWidth, summaryGridHeight, 12);
    ctx.fillStyle = "rgba(120, 53, 15, 0.35)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.font = `500 12px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText(card.title, cx + cardWidth / 2, cursorY + 14);

    ctx.fillStyle = "#fcd34d";
    ctx.font = `bold 18px ${monoFont}`;
    const mainText = card.sub ? `${card.main} ${card.sub}` : card.main;
    const wrappedMain = wrapCanvasText(ctx, mainText, cardWidth - 16);
    if (wrappedMain.length === 1) {
      ctx.fillText(wrappedMain[0], cx + cardWidth / 2, cursorY + 44);
    } else {
      ctx.font = `bold 14.5px ${monoFont}`;
      wrappedMain.slice(0, 2).forEach((line, lIdx) => {
        ctx.fillText(line, cx + cardWidth / 2, cursorY + 38 + lIdx * 20);
      });
    }
  });

  cursorY += summaryGridHeight + 18;

  // 設定内容カード
  drawRoundedRect(ctx, padding, cursorY, innerWidth, settingBoxHeight, 12);
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#334155";
  ctx.stroke();

  ctx.fillStyle = "#fcd34d";
  ctx.font = `bold 15px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.fillText("設定条件・倍率・クエスト情報", padding + 16, cursorY + 13);

  drawCardRows(
    ctx,
    measuredSettings,
    padding,
    cursorY + 42,
    innerWidth,
    labelColWidth,
    fontFamily,
    monoFont,
  );

  cursorY += settingBoxHeight + 18;

  // 周回ペース計画カード（開かれている場合のみ、UIと同じカード表示）
  if (data.hasSchedule) {
    drawRoundedRect(ctx, padding, cursorY, innerWidth, scheduleBoxHeight, 12);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#334155";
    ctx.stroke();

    ctx.fillStyle = "#fcd34d";
    ctx.font = `bold 15px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillText("周回ペース計画", padding + 16, cursorY + 13);

    const panelX = padding + 16;
    const panelY = cursorY + 42;
    const panelHeight = scheduleBoxHeight - 56;
    drawRoundedRect(ctx, panelX, panelY, scheduleInnerWidth, panelHeight, 10);
    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#334155";
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 12.5px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillText(scheduleMetaText, panelX + 14, panelY + 11);

    ctx.strokeStyle = "rgba(51, 65, 85, 0.7)";
    ctx.beginPath();
    ctx.moveTo(panelX + 14, panelY + 32);
    ctx.lineTo(panelX + scheduleInnerWidth - 14, panelY + 32);
    ctx.stroke();

    const cardsStartY = panelY + 40;
    scheduleCards.forEach((sc, idx) => {
      const effectiveCardW = (scheduleInnerWidth - 28 - scheduleCardGap) / 2;
      const actualX = panelX + 14 + idx * (effectiveCardW + scheduleCardGap);

      drawRoundedRect(
        ctx,
        actualX,
        cardsStartY,
        effectiveCardW,
        scheduleCardHeight,
        10,
      );
      ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#334155";
      ctx.stroke();

      ctx.fillStyle = "#94a3b8";
      ctx.font = `500 12px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText(sc.title, actualX + effectiveCardW / 2, cardsStartY + 14);

      ctx.fillStyle = "#fcd34d";
      ctx.font = `bold 17px ${monoFont}`;
      const wrappedSc = wrapCanvasText(ctx, sc.main, effectiveCardW - 16);
      if (wrappedSc.length === 1) {
        ctx.fillText(
          wrappedSc[0],
          actualX + effectiveCardW / 2,
          cardsStartY + 42,
        );
      } else {
        ctx.font = `bold 14px ${monoFont}`;
        wrappedSc.slice(0, 2).forEach((line, lIdx) => {
          ctx.fillText(
            line,
            actualX + effectiveCardW / 2,
            cardsStartY + 36 + lIdx * 19,
          );
        });
      }
    });

    if (data.isDailyTimeExceeding24Hours) {
      const warnY = cardsStartY + scheduleCardHeight + 12;
      const warnW = scheduleInnerWidth - 28;
      drawRoundedRect(
        ctx,
        panelX + 14,
        warnY,
        warnW,
        scheduleWarningHeight,
        10,
      );
      ctx.fillStyle = "rgba(69, 10, 10, 0.65)";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
      ctx.stroke();

      ctx.fillStyle = "#fca5a5";
      ctx.font = `bold 12px ${fontFamily}`;
      ctx.textAlign = "left";
      ctx.fillText(
        `⚠️ ${CONSTANTS.WARNING_DAILY_TIME_EXCEEDED_TITLE}`,
        panelX + 26,
        warnY + 11,
      );

      ctx.fillStyle = "rgba(252, 165, 165, 0.9)";
      ctx.font = `500 11.5px ${fontFamily}`;
      ctx.fillText(
        CONSTANTS.WARNING_DAILY_TIME_EXCEEDED_BODY,
        panelX + 26,
        warnY + 30,
      );
    }
  }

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
      if (err && err.name === "AbortError") {
        return false;
      }
    }
  }

  const blobUrl = URL.createObjectURL(blob);
  try {
    if (isTouchOrMobileDevice()) {
      const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
      if (!opened) {
        triggerAnchorDownload(blobUrl, fileName);
      }
    } else {
      triggerAnchorDownload(blobUrl, fileName);
    }
    return true;
  } finally {
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, CONSTANTS.BLOB_URL_REVOKE_DELAY_MS);
  }
}
