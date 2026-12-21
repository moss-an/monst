/**
 * @file constants.ts
 * @description イベントカレンダーの定数・カテゴリ定義
 */

export type EventCategory =
  | "quest"
  | "campaign"
  | "gacha"
  | "character"
  | "other";

export type CategoryFilter = "all" | EventCategory;
export type CalendarViewMode = "week" | "month";

export const EVENTS_API_ENDPOINT = "/api/events";
export const DEFAULT_WINDOW_DAYS = 45;
export const TIME_ZONE = "Asia/Tokyo";

export interface CategoryMeta {
  key: CategoryFilter;
  label: string;
  badgeClass: string;
  dotClass: string;
}

export const CATEGORY_FILTERS: readonly CategoryMeta[] = [
  {
    key: "all",
    label: "すべて",
    badgeClass: "bg-slate-700/80 text-slate-200 border-slate-600",
    dotClass: "bg-amber-300",
  },
  {
    key: "quest",
    label: "クエスト",
    badgeClass: "bg-rose-500/20 text-rose-200 border-rose-500/40",
    dotClass: "bg-rose-400",
  },
  {
    key: "campaign",
    label: "キャンペーン",
    badgeClass: "bg-emerald-500/20 text-emerald-200 border-emerald-500/40",
    dotClass: "bg-emerald-400",
  },
  {
    key: "gacha",
    label: "ガチャ",
    badgeClass: "bg-amber-500/20 text-amber-200 border-amber-500/40",
    dotClass: "bg-amber-400",
  },
  {
    key: "character",
    label: "キャラクター",
    badgeClass: "bg-sky-500/20 text-sky-200 border-sky-500/40",
    dotClass: "bg-sky-400",
  },
  {
    key: "other",
    label: "その他",
    badgeClass: "bg-violet-500/20 text-violet-200 border-violet-500/40",
    dotClass: "bg-violet-400",
  },
];

export const CATEGORY_LABEL_MAP: Record<EventCategory, CategoryMeta> = {
  quest: {
    key: "quest",
    label: "クエスト",
    badgeClass: "bg-rose-500/20 text-rose-200 border-rose-500/40",
    dotClass: "bg-rose-400",
  },
  campaign: {
    key: "campaign",
    label: "キャンペーン",
    badgeClass: "bg-emerald-500/20 text-emerald-200 border-emerald-500/40",
    dotClass: "bg-emerald-400",
  },
  gacha: {
    key: "gacha",
    label: "ガチャ",
    badgeClass: "bg-amber-500/20 text-amber-200 border-amber-500/40",
    dotClass: "bg-amber-400",
  },
  character: {
    key: "character",
    label: "キャラクター",
    badgeClass: "bg-sky-500/20 text-sky-200 border-sky-500/40",
    dotClass: "bg-sky-400",
  },
  other: {
    key: "other",
    label: "その他",
    badgeClass: "bg-violet-500/20 text-violet-200 border-violet-500/40",
    dotClass: "bg-violet-400",
  },
};

export const WEEKDAY_LABELS = [
  "日",
  "月",
  "火",
  "水",
  "木",
  "金",
  "土",
] as const;
