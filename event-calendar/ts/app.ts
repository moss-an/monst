/**
 * @file app.ts
 * @description イベントカレンダー画面の状態管理・API連携・表示制御
 */

import { createApp, ref, computed, onMounted } from "vue";
import {
  CATEGORY_FILTERS,
  CATEGORY_LABEL_MAP,
  DEFAULT_WINDOW_DAYS,
  EVENTS_API_ENDPOINT,
  WEEKDAY_LABELS,
  type CalendarViewMode,
  type CategoryFilter,
  type EventCategory,
} from "./constants";
import {
  addDaysToDateKey,
  addMonthsToDateKey,
  buildEventSegmentForColumns,
  buildMonthDaysFromAnchor,
  buildWeekDaysFromAnchor,
  formatJstDateTime,
  formatPeriodLabel,
  toJstDateKey,
  type CalendarEventItem,
  type TimelineCategoryGroup,
} from "./logic";

interface EventsApiResponse {
  generated_at?: unknown;
  timezone?: unknown;
  events?: unknown;
}

const ORDERED_CATEGORIES: readonly EventCategory[] = [
  "gacha",
  "quest",
  "campaign",
  "character",
  "other",
];

function isCalendarEventItem(item: unknown): item is CalendarEventItem {
  if (!item || typeof item !== "object") return false;
  const r = item as Record<string, unknown>;
  return (
    typeof r.title === "string" &&
    r.title.trim().length > 0 &&
    typeof r.start_at === "string" &&
    r.start_at.trim().length > 0
  );
}

createApp({
  setup() {
    const isDynamicFeaturesEnabled =
      typeof __ENABLE_DYNAMIC_FEATURES__ !== "undefined"
        ? Boolean(__ENABLE_DYNAMIC_FEATURES__)
        : false;

    const todayKey = computed(() => toJstDateKey(new Date()));
    // 週表示・月表示いずれも先頭は今日を基準にする
    const anchorDateKey = ref<string>(toJstDateKey(new Date()));
    const viewMode = ref<CalendarViewMode>("week");
    const selectedCategory = ref<CategoryFilter>("all");
    const selectedEvent = ref<CalendarEventItem | null>(null);
    const collapsedCategories = ref<Record<string, boolean>>({});

    const events = ref<CalendarEventItem[]>([]);
    const generatedAt = ref<string | null>(null);
    const isLoading = ref<boolean>(isDynamicFeaturesEnabled);
    const errorMessage = ref<string>("");

    const timelineColumns = computed(() => {
      if (viewMode.value === "week") {
        return buildWeekDaysFromAnchor(anchorDateKey.value, todayKey.value);
      }
      return buildMonthDaysFromAnchor(anchorDateKey.value, todayKey.value);
    });

    const yearLabel = computed(() => {
      const firstCol = timelineColumns.value[0];
      const baseKey = firstCol ? firstCol.dateKey : anchorDateKey.value;
      const [yStr] = baseKey.split("-");
      return `${Number(yStr)}`;
    });

    const headingLabel = computed(() => {
      const cols = timelineColumns.value;
      if (cols.length === 0) return "";
      const first = cols[0];
      const last = cols[cols.length - 1];
      const [, fm, fd] = first.dateKey.split("-").map(Number);
      const [, lm, ld] = last.dateKey.split("-").map(Number);
      if (viewMode.value === "month") {
        return `${fm}/${fd} 〜 ${lm}/${ld}（${cols.length}日間）`;
      }
      return `${fm}/${fd} 〜 ${lm}/${ld}`;
    });

    const filteredEvents = computed(() => {
      if (selectedCategory.value === "all") return events.value;
      return events.value.filter(
        (ev) => ev.category === selectedCategory.value,
      );
    });

    const timelineGroups = computed<TimelineCategoryGroup[]>(() => {
      const cols = timelineColumns.value;
      const categoriesToShow: EventCategory[] =
        selectedCategory.value === "all"
          ? [...ORDERED_CATEGORIES]
          : [selectedCategory.value];

      return categoriesToShow
        .map((cat) => {
          const meta = CATEGORY_LABEL_MAP[cat] ?? CATEGORY_LABEL_MAP.other;
          const rows = filteredEvents.value
            .filter((ev) => ev.category === cat)
            .map((ev) => {
              const segment = buildEventSegmentForColumns(ev, cols);
              return segment ? { event: ev, segment } : null;
            })
            .filter((item): item is NonNullable<typeof item> => item !== null)
            .sort(
              (a, b) =>
                (Date.parse(a.event.start_at) || 0) -
                (Date.parse(b.event.start_at) || 0),
            );

          return {
            category: cat,
            label: meta.label,
            rows,
          };
        })
        .filter((group) => group.rows.length > 0);
    });

    const updatedLabel = computed(() => {
      if (!generatedAt.value) return "";
      return `最終更新: ${formatJstDateTime(generatedAt.value)} (JST)`;
    });

    function isCategoryCollapsed(category: EventCategory): boolean {
      return Boolean(collapsedCategories.value[category]);
    }

    function toggleCategoryCollapse(category: EventCategory): void {
      collapsedCategories.value = {
        ...collapsedCategories.value,
        [category]: !collapsedCategories.value[category],
      };
    }

    function getCategoryMeta(category: EventCategory) {
      return CATEGORY_LABEL_MAP[category] ?? CATEGORY_LABEL_MAP.other;
    }

    // 見出しの○の色と期間バーの色をカテゴリごとに揃える
    function getCategoryBarClass(
      category: EventCategory,
      isSelected: boolean,
    ): string {
      const baseMap: Record<EventCategory, string> = {
        quest:
          "bg-gradient-to-r from-rose-700/85 via-rose-800/80 to-rose-900/85 border-rose-400/65 text-rose-50 hover:from-rose-600/90 hover:to-rose-800/90",
        campaign:
          "bg-gradient-to-r from-emerald-700/85 via-emerald-800/80 to-emerald-900/85 border-emerald-400/65 text-emerald-50 hover:from-emerald-600/90 hover:to-emerald-800/90",
        gacha:
          "bg-gradient-to-r from-amber-700/85 via-amber-800/80 to-amber-900/85 border-amber-400/65 text-amber-50 hover:from-amber-600/90 hover:to-amber-800/90",
        character:
          "bg-gradient-to-r from-sky-700/85 via-sky-800/80 to-sky-900/85 border-sky-400/65 text-sky-50 hover:from-sky-600/90 hover:to-sky-800/90",
        other:
          "bg-gradient-to-r from-violet-700/85 via-violet-800/80 to-violet-900/85 border-violet-400/65 text-violet-50 hover:from-violet-600/90 hover:to-violet-800/90",
      };
      const cls = baseMap[category] ?? baseMap.other;
      return isSelected ? `${cls} ring-2 ring-amber-300 border-amber-200` : cls;
    }

    function toggleEventDetail(ev: CalendarEventItem): void {
      if (selectedEvent.value?.id === ev.id) {
        selectedEvent.value = null;
      } else {
        selectedEvent.value = ev;
      }
    }

    function closeEventDetail(): void {
      selectedEvent.value = null;
    }

    function goPrev(): void {
      if (viewMode.value === "week") {
        anchorDateKey.value = addDaysToDateKey(anchorDateKey.value, -7);
      } else {
        anchorDateKey.value = addMonthsToDateKey(anchorDateKey.value, -1);
      }
    }

    function goNext(): void {
      if (viewMode.value === "week") {
        anchorDateKey.value = addDaysToDateKey(anchorDateKey.value, 7);
      } else {
        anchorDateKey.value = addMonthsToDateKey(anchorDateKey.value, 1);
      }
    }

    function goToday(): void {
      anchorDateKey.value = todayKey.value;
    }

    async function fetchEvents(): Promise<void> {
      if (!isDynamicFeaturesEnabled) return;
      isLoading.value = true;
      errorMessage.value = "";

      try {
        const params = new URLSearchParams({
          window_days: String(DEFAULT_WINDOW_DAYS),
        });
        const res = await fetch(`${EVENTS_API_ENDPOINT}?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as EventsApiResponse;
        const list = Array.isArray(data.events)
          ? data.events.filter(isCalendarEventItem).map((ev, idx) => ({
              id: ev.id || `ev-${idx}`,
              title: ev.title.trim(),
              category: (ev.category || "other") as EventCategory,
              start_at: ev.start_at,
              end_at: ev.end_at || ev.start_at,
              source_url:
                typeof ev.source_url === "string" ? ev.source_url : "",
              note: typeof ev.note === "string" ? ev.note : "",
            }))
          : [];

        events.value = list;
        generatedAt.value =
          typeof data.generated_at === "string" ? data.generated_at : null;
      } catch (err) {
        console.error("Failed to fetch calendar events:", err);
        errorMessage.value =
          "イベント情報の取得に失敗しました。時間をおいて再度お試しください。";
      } finally {
        isLoading.value = false;
      }
    }

    onMounted(() => {
      void fetchEvents();
    });

    return {
      isDynamicFeaturesEnabled,
      categoryFilters: CATEGORY_FILTERS,
      weekdayLabels: WEEKDAY_LABELS,
      yearLabel,
      todayKey,
      anchorDateKey,
      selectedEvent,
      viewMode,
      selectedCategory,
      headingLabel,
      timelineColumns,
      timelineGroups,
      filteredEvents,
      updatedLabel,
      isLoading,
      errorMessage,
      isCategoryCollapsed,
      toggleCategoryCollapse,
      getCategoryMeta,
      getCategoryBarClass,
      toggleEventDetail,
      closeEventDetail,
      goPrev,
      goNext,
      goToday,
      fetchEvents,
      formatPeriodLabel,
    };
  },
}).mount("#app");

document.getElementById("app")?.classList.remove("preload-hidden");
