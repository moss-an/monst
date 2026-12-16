/**
 * @file logic.ts
 * @description イベントカレンダーの日付計算・期間判定・表示整形ロジック
 */

import type { EventCategory } from "./constants";

export interface CalendarEventItem {
  id: string;
  title: string;
  category: EventCategory;
  start_at: string;
  end_at: string;
  source_url: string;
  note: string;
}

export interface DayCell {
  dateKey: string; // YYYY-MM-DD (JST)
  date: Date; // UTC midnight representing JST calendar date
  dayOfMonth: number;
  weekdayIndex: number; // 0=Sun .. 6=Sat
  isToday: boolean;
  isCurrentMonth: boolean;
}

export interface TimelineBarSegment {
  startCol: number; // 0-based inclusive
  endCol: number; // 0-based inclusive
  leftPercent: number; // 0..100 within the whole timeline track
  rightPercent: number; // 0..100 from right edge of the whole timeline track
  startsBefore: boolean;
  endsAfter: boolean;
}

export interface TimelineEventRow {
  event: CalendarEventItem;
  segment: TimelineBarSegment;
}

export interface TimelineCategoryGroup {
  category: EventCategory;
  label: string;
  rows: TimelineEventRow[];
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function toJstDateKey(input: Date | string | number): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(jst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * JST基準の YYYY-MM-DD から、その日の UTC 00:00:00 に相当する Date を作る
 */
export function dateKeyToUtcMidnight(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const base = dateKeyToUtcMidnight(dateKey);
  const next = new Date(base.getTime() + deltaDays * DAY_MS);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addMonthsToDateKey(
  dateKey: string,
  deltaMonths: number,
): string {
  const base = dateKeyToUtcMidnight(dateKey);
  const targetYear = base.getUTCFullYear();
  const targetMonth = base.getUTCMonth() + deltaMonths;
  const maxDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(base.getUTCDate(), maxDay);
  const next = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * 週表示：指定日（デフォルトは今日）を先頭（0列目）とした7日間を生成
 */
export function buildWeekDaysFromAnchor(
  anchorDateKey: string,
  todayKey: string,
): DayCell[] {
  return Array.from({ length: 7 }, (_, idx) => {
    const key = addDaysToDateKey(anchorDateKey, idx);
    const utcDate = dateKeyToUtcMidnight(key);
    return {
      dateKey: key,
      date: utcDate,
      dayOfMonth: utcDate.getUTCDate(),
      weekdayIndex: utcDate.getUTCDay(),
      isToday: key === todayKey,
      isCurrentMonth: true,
    };
  });
}

/**
 * 月表示：指定日（デフォルトは今日）を先頭（0列目）とした1ヶ月分（その月の日数分）を生成
 */
export function buildMonthDaysFromAnchor(
  anchorDateKey: string,
  todayKey: string,
): DayCell[] {
  const anchor = dateKeyToUtcMidnight(anchorDateKey);
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return Array.from({ length: daysInMonth }, (_, idx) => {
    const key = addDaysToDateKey(anchorDateKey, idx);
    const utcDate = dateKeyToUtcMidnight(key);
    return {
      dateKey: key,
      date: utcDate,
      dayOfMonth: utcDate.getUTCDate(),
      weekdayIndex: utcDate.getUTCDay(),
      isToday: key === todayKey,
      isCurrentMonth: true,
    };
  });
}

const MINUTES_PER_DAY = 24 * 60;

/**
 * JST時刻での「その日の 00:00 からの経過分（0〜1440）」を返す。
 * 時刻指定がない（日付のみの）文字列の場合は fallbackMinutes を返す。
 */
function toJstMinutesOfDay(
  input: string | undefined,
  fallbackMinutes: number,
): number {
  if (!input || !input.trim()) return fallbackMinutes;
  const trimmed = input.trim();

  // 日付のみ（YYYY-MM-DD）の形式かどうか判定
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  if (isDateOnly) return fallbackMinutes;

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return fallbackMinutes;

  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  return jst.getUTCHours() * 60 + jst.getUTCMinutes();
}

export function buildEventSegmentForColumns(
  ev: CalendarEventItem,
  columns: DayCell[],
): TimelineBarSegment | null {
  if (columns.length === 0) return null;

  const trimmedEnd = (ev.end_at ?? "").trim();
  const trimmedStart = (ev.start_at ?? "").trim();
  const hasExplicitEnd = Boolean(trimmedEnd && trimmedEnd !== trimmedStart);
  const startKey = toJstDateKey(trimmedStart);
  const endKey = hasExplicitEnd ? toJstDateKey(trimmedEnd) : startKey;
  if (!startKey) return null;
  const effectiveEndKey = endKey || startKey;

  const firstColKey = columns[0].dateKey;
  const lastColKey = columns[columns.length - 1].dateKey;

  if (effectiveEndKey < firstColKey || startKey > lastColKey) {
    return null;
  }

  let startCol = -1;
  let endCol = -1;

  for (let i = 0; i < columns.length; i++) {
    const colKey = columns[i].dateKey;
    if (startKey <= colKey && colKey <= effectiveEndKey) {
      if (startCol === -1) startCol = i;
      endCol = i;
    }
  }

  if (startCol === -1) {
    if (startKey < firstColKey && effectiveEndKey >= firstColKey) {
      startCol = 0;
      endCol = columns.length - 1;
    } else {
      return null;
    }
  }

  const startsBefore = startKey < firstColKey;
  const endsAfter = effectiveEndKey > lastColKey;

  // 表示範囲より前に始まっている場合は 0:00 扱い、それ以外は開始日の時刻を反映
  const startMinutesInCol = startsBefore
    ? 0
    : Math.max(0, Math.min(MINUTES_PER_DAY, toJstMinutesOfDay(ev.start_at, 0)));

  // 終了日時が未指定（開始のみ: 〜）の場合は、その日の終わり（24:00 = 1440分）まで伸ばす
  let endMinutesInCol = MINUTES_PER_DAY;
  if (!endsAfter && hasExplicitEnd) {
    const rawEndMin = toJstMinutesOfDay(ev.end_at, MINUTES_PER_DAY);
    // 終了日が開始日より後で 00:00 の場合は前日末（1440分）とみなす
    if (effectiveEndKey > startKey && rawEndMin === 0) {
      endMinutesInCol = MINUTES_PER_DAY;
    } else {
      endMinutesInCol = Math.max(0, Math.min(MINUTES_PER_DAY, rawEndMin));
    }
  }

  const colCount = columns.length;
  const startFraction =
    (startCol + startMinutesInCol / MINUTES_PER_DAY) / colCount;
  const endFraction = (endCol + endMinutesInCol / MINUTES_PER_DAY) / colCount;

  // 同日・短時間イベントでも最低限クリック・視認できる幅（約1.5%相当以上）を確保
  const clampedStart = Math.max(0, Math.min(1, startFraction));
  const clampedEnd = Math.max(clampedStart, Math.min(1, endFraction));
  const minSpan = Math.min(1 - clampedStart, 0.015);
  const adjustedEnd =
    clampedEnd - clampedStart < minSpan
      ? Math.min(1, clampedStart + minSpan)
      : clampedEnd;

  return {
    startCol,
    endCol,
    leftPercent: clampedStart * 100,
    rightPercent: (1 - adjustedEnd) * 100,
    startsBefore,
    endsAfter,
  };
}

export function isEventActiveOnDateKey(
  ev: CalendarEventItem,
  dateKey: string,
): boolean {
  const startKey = toJstDateKey(ev.start_at);
  const endKey = toJstDateKey(ev.end_at || ev.start_at);
  if (!startKey) return false;
  const effectiveEnd = endKey || startKey;
  return startKey <= dateKey && dateKey <= effectiveEnd;
}

export function formatJstDateTime(isoOrDate: string): string {
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatPeriodLabel(startAt: string, endAt: string): string {
  const startLabel = formatJstDateTime(startAt);
  if (!endAt || endAt === startAt) return `${startLabel} 〜`;
  const endLabel = formatJstDateTime(endAt);
  return `${startLabel} 〜 ${endLabel}`;
}
