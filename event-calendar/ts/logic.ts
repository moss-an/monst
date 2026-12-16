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

export function getStartOfWeekDateKey(dateKey: string): string {
  const utcDate = dateKeyToUtcMidnight(dateKey);
  const dow = utcDate.getUTCDay(); // 0=Sun
  return addDaysToDateKey(dateKey, -dow);
}

export function buildWeekDays(
  anchorDateKey: string,
  todayKey: string,
): DayCell[] {
  const startKey = getStartOfWeekDateKey(anchorDateKey);
  return Array.from({ length: 7 }, (_, idx) => {
    const key = addDaysToDateKey(startKey, idx);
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

export function buildMonthDays(
  anchorDateKey: string,
  todayKey: string,
): DayCell[] {
  const anchor = dateKeyToUtcMidnight(anchorDateKey);
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return Array.from({ length: lastDay }, (_, idx) => {
    const dayNum = idx + 1;
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(
      dayNum,
    ).padStart(2, "0")}`;
    const utcDate = dateKeyToUtcMidnight(key);
    return {
      dateKey: key,
      date: utcDate,
      dayOfMonth: dayNum,
      weekdayIndex: utcDate.getUTCDay(),
      isToday: key === todayKey,
      isCurrentMonth: true,
    };
  });
}

export function buildEventSegmentForColumns(
  ev: CalendarEventItem,
  columns: DayCell[],
): TimelineBarSegment | null {
  if (columns.length === 0) return null;

  const startKey = toJstDateKey(ev.start_at);
  const endKey = toJstDateKey(ev.end_at || ev.start_at);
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

  return {
    startCol,
    endCol,
    startsBefore: startKey < firstColKey,
    endsAfter: effectiveEndKey > lastColKey,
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
