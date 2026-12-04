/**
 * @file app.ts
 * @description アシストスキル検索画面の状態管理・API連携
 */

import { createApp, ref, watch } from "vue";
import {
  ASSIST_SKILLS_API_ENDPOINT,
  ERROR_MSG_SEARCH_FAILED,
  ERROR_MSG_UNEXPECTED,
  SEARCH_DEBOUNCE_MS,
} from "./constants";

export interface AssistSkillItem {
  id: string;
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
    typeof record.id === "string" &&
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
    const items = ref<AssistSkillItem[]>([]);
    const hasMore = ref(false);
    const isLoading = ref(false);
    const isLoadingMore = ref(false);
    const errorMessage = ref("");
    const hasSearched = ref(false);
    let activeController: AbortController | null = null;
    let debounceTimer: number | undefined;

    const resetSearch = () => {
      activeController?.abort();
      activeController = null;
      items.value = [];
      hasMore.value = false;
      isLoading.value = false;
      isLoadingMore.value = false;
      errorMessage.value = "";
      hasSearched.value = false;
    };

    const fetchAssistSkills = async (
      q: string,
      options: { offset?: number; append?: boolean } = {},
    ) => {
      if (!isDynamicFeaturesEnabled) return;

      const trimmed = q.trim();
      if (!trimmed) {
        resetSearch();
        return;
      }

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
        params.set("q", trimmed);
        if (offset > 0) {
          params.set("offset", String(offset));
        }
        const endpoint = `${ASSIST_SKILLS_API_ENDPOINT}?${params.toString()}`;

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
        hasSearched.value = true;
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
          hasSearched.value = true;
        }
      } finally {
        if (activeController === controller) {
          isLoading.value = false;
          isLoadingMore.value = false;
        }
      }
    };

    const loadMore = () => {
      if (
        !isDynamicFeaturesEnabled ||
        isLoading.value ||
        isLoadingMore.value ||
        !hasMore.value ||
        !query.value.trim()
      ) {
        return;
      }
      void fetchAssistSkills(query.value, {
        offset: items.value.length,
        append: true,
      });
    };

    if (isDynamicFeaturesEnabled) {
      watch(query, (nextQuery) => {
        window.clearTimeout(debounceTimer);
        if (!nextQuery.trim()) {
          resetSearch();
          return;
        }
        debounceTimer = window.setTimeout(() => {
          void fetchAssistSkills(nextQuery, { offset: 0, append: false });
        }, SEARCH_DEBOUNCE_MS);
      });
    }

    return {
      isDynamicFeaturesEnabled,
      query,
      items,
      hasMore,
      isLoading,
      isLoadingMore,
      errorMessage,
      hasSearched,
      loadMore,
    };
  },
}).mount("#app");

document.getElementById("app")?.classList.remove("preload-hidden");
