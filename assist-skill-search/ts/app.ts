/**
 * @file app.ts
 * @description アシストスキル検索画面の状態管理・API連携
 */

import "../../src/common";
import { createApp, ref, watch, onMounted } from "vue";

export interface AssistSkillItem {
  id: string;
  name: string;
  subLabel: string;
  assistSkill: string;
  shotSkill: string;
}

interface AssistSkillSearchResponse {
  items?: unknown;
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
    const isLoading = ref(false);
    const errorMessage = ref("");
    let activeController: AbortController | null = null;
    let debounceTimer: number | undefined;

    const fetchAssistSkills = async (q: string) => {
      if (!isDynamicFeaturesEnabled) return;

      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;

      isLoading.value = true;
      errorMessage.value = "";

      try {
        const params = new URLSearchParams();
        if (q.trim()) {
          params.set("q", q.trim());
        }
        const qs = params.toString();
        const endpoint = qs ? `/api/assist-skills?${qs}` : "/api/assist-skills";

        const res = await fetch(endpoint, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`アシストスキル検索に失敗しました (${res.status})`);
        }
        const data = (await res.json()) as AssistSkillSearchResponse;
        items.value = Array.isArray(data.items)
          ? data.items.filter(isAssistSkillItem)
          : [];
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        errorMessage.value =
          err instanceof Error ? err.message : "検索中にエラーが発生しました";
      } finally {
        if (activeController === controller) {
          isLoading.value = false;
        }
      }
    };

    if (isDynamicFeaturesEnabled) {
      watch(query, (nextQuery) => {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
          void fetchAssistSkills(nextQuery);
        }, 200);
      });

      onMounted(() => {
        void fetchAssistSkills("");
      });
    }

    return {
      isDynamicFeaturesEnabled,
      query,
      items,
      isLoading,
      errorMessage,
    };
  },
}).mount("#app");

document.getElementById("app")?.classList.remove("preload-hidden");
