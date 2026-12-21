/**
 * @file app.ts
 * @description アシストスキル検索画面の状態管理・API連携
 */

import { createApp, ref, watch, onMounted } from "vue";
import {
  ASSIST_SKILLS_API_ENDPOINT,
  ERROR_MSG_SEARCH_FAILED,
  ERROR_MSG_UNEXPECTED,
  SEARCH_DEBOUNCE_MS,
} from "./constants";

export type SortOrder = "asc" | "desc";

export interface AssistSkillItem {
  id: number;
  name: string;
  subLabel: string;
  assistSkill: string;
  shotSkill: string;
}

interface AssistSkillSearchResponse {
  items?: unknown;
  hasMore?: unknown;
}

function isAssistSkillItem(item: unknown): item is AssistSkillItem {
  if (!item || typeof item !== "object") return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.id === "number" &&
    Number.isInteger(record.id) &&
    typeof record.name === "string" &&
    typeof record.subLabel === "string" &&
    typeof record.assistSkill === "string" &&
    typeof record.shotSkill === "string"
  );
}

createApp({
  setup() {
    const isDynamicFeaturesEnabled =
      typeof __ENABLE_DYNAMIC_FEATURES__ !== "undefined"
        ? Boolean(__ENABLE_DYNAMIC_FEATURES__)
        : false;

    const query = ref("");
    const sortOrder = ref<SortOrder>("desc");
    const items = ref<AssistSkillItem[]>([]);
    const hasMore = ref(false);
    const isLoading = ref(isDynamicFeaturesEnabled);
    const isLoadingMore = ref(false);
    const errorMessage = ref("");
    let activeController: AbortController | null = null;
    let debounceTimer: number | undefined;

    const fetchAssistSkills = async (
      q: string,
      order: SortOrder,
      options: { offset?: number; append?: boolean } = {},
    ) => {
      if (!isDynamicFeaturesEnabled) return;

      const offset = options.offset ?? 0;
      const append = options.append ?? false;

      if (!append) {
        activeController?.abort();
      }
      const controller = new AbortController();
      activeController = controller;

      if (append) {
        isLoadingMore.value = true;
      } else {
        isLoading.value = true;
        errorMessage.value = "";
      }

      try {
        const params = new URLSearchParams();
        const trimmed = q.trim();
        if (trimmed) {
          params.set("q", trimmed);
        }
        params.set("order", order);
        if (offset > 0) {
          params.set("offset", String(offset));
        }
        const qs = params.toString();
        const endpoint = qs
          ? `${ASSIST_SKILLS_API_ENDPOINT}?${qs}`
          : ASSIST_SKILLS_API_ENDPOINT;

        const res = await fetch(endpoint, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`${ERROR_MSG_SEARCH_FAILED} (${res.status})`);
        }
        const data = (await res.json()) as AssistSkillSearchResponse;
        const nextItems = Array.isArray(data.items)
          ? data.items.filter(isAssistSkillItem)
          : [];

        if (append) {
          const existingIds = new Set(items.value.map((entry) => entry.id));
          const uniqueNext = nextItems.filter(
            (entry) => !existingIds.has(entry.id),
          );
          items.value = [...items.value, ...uniqueNext];
        } else {
          items.value = nextItems;
        }
        hasMore.value = Boolean(data.hasMore);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        const message =
          err instanceof Error ? err.message : ERROR_MSG_UNEXPECTED;
        if (append) {
          errorMessage.value = message;
        } else {
          errorMessage.value = message;
          items.value = [];
          hasMore.value = false;
        }
      } finally {
        if (activeController === controller) {
          isLoading.value = false;
          isLoadingMore.value = false;
        }
      }
    };

    const toggleSortOrder = () => {
      sortOrder.value = sortOrder.value === "asc" ? "desc" : "asc";
    };

    const loadMore = () => {
      if (
        !isDynamicFeaturesEnabled ||
        isLoading.value ||
        isLoadingMore.value ||
        !hasMore.value
      ) {
        return;
      }
      void fetchAssistSkills(query.value, sortOrder.value, {
        offset: items.value.length,
        append: true,
      });
    };

    if (isDynamicFeaturesEnabled) {
      watch(query, (nextQuery) => {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
          void fetchAssistSkills(nextQuery, sortOrder.value, {
            offset: 0,
            append: false,
          });
        }, SEARCH_DEBOUNCE_MS);
      });

      watch(sortOrder, (nextOrder) => {
        window.clearTimeout(debounceTimer);
        void fetchAssistSkills(query.value, nextOrder, {
          offset: 0,
          append: false,
        });
      });

      onMounted(() => {
        void fetchAssistSkills("", sortOrder.value, {
          offset: 0,
          append: false,
        });
      });
    }

    return {
      isDynamicFeaturesEnabled,
      query,
      sortOrder,
      items,
      hasMore,
      isLoading,
      isLoadingMore,
      errorMessage,
      toggleSortOrder,
      loadMore,
    };
  },
}).mount("#app");

document.getElementById("app")?.classList.remove("preload-hidden");
