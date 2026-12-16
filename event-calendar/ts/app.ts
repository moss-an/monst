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
  buildMonthDays,
  buildWeekDays,
  formatJstDateTime,
  formatPeriodLabel,
  isEventActiveOnDateKey,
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
    const anchorDateKey = ref<string>(toJstDateKey(new Date()));
    const viewMode = ref<CalendarViewMode>("week");
    const selectedCategory = ref<CategoryFilter>("all");
    const selectedDateKey = ref<string>(toJstDateKey(new Date()));
    const selectedEvent = ref<CalendarEventItem | null>(null);

    const events = ref<CalendarEventItem[]>([]);
    const generatedAt = ref<string | null>(null);
    const isLoading = ref<boolean>(isDynamicFeaturesEnabled);
    const errorMessage = ref<string>("");

    const yearLabel = computed(() => {
      const [yStr] = anchorDateKey.value.split("-");
      return `${Number(yStr)}`;
    });

    const headingLabel = computed(() => {
      const [yStr, mStr] = anchorDateKey.value.split("-");
      const year = Number(yStr);
      const month = Number(mStr);
      if (viewMode.value === "month") {
        return `${year}年 ${month}月`;
      }
      const week = buildWeekDays(anchorDateKey.value, todayKey.value);
      const first = week[0];
      const last = week[week.length - 1];
      if (!first || !last) return `${year}年 ${month}月`;
      const [, fm, fd] = first.dateKey.split("-").map(Number);
      const [, lm, ld] = last.dateKey.split("-").map(Number);
      return `${month}月（${fm}/${fd} 〜 ${lm}/${ld}）`;
    });

    const timelineColumns = computed(() => {
      if (viewMode.value === "week") {
        return buildWeekDays(anchorDateKey.value, todayKey.value);
      }
      return buildMonthDays(anchorDateKey.value, todayKey.value);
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

    function getCategoryMeta(category: EventCategory) {
      return CATEGORY_LABEL_MAP[category] ?? CATEGORY_LABEL_MAP.other;
    }

    function getCategoryBarClass(
      category: EventCategory,
      isSelected: boolean,
    ): string {
      const baseMap: Record<EventCategory, string> = {
        gacha:
          "bg-gradient-to-r from-amber-700/85 via-orange-700/80 to-amber-800/85 border-amber-400/60 text-amber-50 hover:from-amber-600/90 hover:to-orange-700/90",
        quest:
          "bg-gradient-to-r from-sky-700/85 via-blue-700/80 to-sky-800/85 border-sky-400/60 text-sky-50 hover:from-sky-600/90 hover:to-blue-700/90",
        campaign:
          "bg-gradient-to-r from-emerald-700/85 via-teal-700/80 to-emerald-800/85 border-emerald-400/60 text-emerald-50 hover:from-emerald-600/90 hover:to-teal-700/90",
        character:
          "bg-gradient-to-r from-indigo-700/85 via-violet-700/80 to-indigo-800/85 border-indigo-400/60 text-indigo-50 hover:from-indigo-600/90 hover:to-violet-700/90",
        other:
          "bg-gradient-to-r from-slate-700/85 via-zinc-700/80 to-slate-800/85 border-slate-400/60 text-slate-100 hover:from-slate-600/90 hover:to-zinc-700/90",
      };
      const cls = baseMap[category] ?? baseMap.other;
      return isSelected ? `${cls} ring-2 ring-amber-300 border-amber-200` : cls;
    }

    function selectDay(dateKey: string): void {
      selectedDateKey.value = dateKey;
      const dayList = filteredEvents.value.filter((ev) =>
        isEventActiveOnDateKey(ev, dateKey),
      );
      if (
        selectedEvent.value &&
        !dayList.some((item) => item.id === selectedEvent.value?.id)
      ) {
        selectedEvent.value = dayList[0] ?? null;
      } else if (!selectedEvent.value && dayList.length > 0) {
        selectedEvent.value = dayList[0];
      }
    }

    function openEventDetail(ev: CalendarEventItem): void {
      selectedEvent.value = ev;
    }

    function goPrev(): void {
      if (viewMode.value === "week") {
        anchorDateKey.value = addDaysToDateKey(anchorDateKey.value, -7);
      } else {
        anchorDateKey.value = addMonthsToDateKey(anchorDateKey.value, -1);
      }
      selectedDateKey.value = anchorDateKey.value;
    }

    function goNext(): void {
      if (viewMode.value === "week") {
        anchorDateKey.value = addDaysToDateKey(anchorDateKey.value, 7);
      } else {
        anchorDateKey.value = addMonthsToDateKey(anchorDateKey.value, 1);
      }
      selectedDateKey.value = anchorDateKey.value;
    }

    function goToday(): void {
      anchorDateKey.value = todayKey.value;
      selectedDateKey.value = todayKey.value;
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

        const initialDayEvents = list.filter((ev) =>
          isEventActiveOnDateKey(ev, selectedDateKey.value),
        );
        if (initialDayEvents.length > 0 && !selectedEvent.value) {
          selectedEvent.value = initialDayEvents[0];
        }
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
      selectedDateKey,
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
      getCategoryMeta,
      getCategoryBarClass,
      selectDay,
      openEventDetail,
      goPrev,
      goNext,
      goToday,
      fetchEvents,
      formatPeriodLabel,
    };
  },
}).mount("#app");

document.getElementById("app")?.classList.remove("preload-hidden");
