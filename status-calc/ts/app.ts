/**
 * @file app.ts
 * @description UIの状態制御
 */

import {
  createApp,
  ref,
  computed,
  watch,
  onMounted,
  onUnmounted,
  nextTick,
} from "vue";
import * as CONSTANTS from "./constants";
import * as FRUITS from "./fruits";
import * as SPOTS from "./spots";
import * as Logic from "./logic";
import {
  exportSearchResultImage,
  ExportConditionSummaryInput,
} from "./image-export";
import { searchMonsters, type MonsterSearchItem } from "./monster-api";
import {
  createStatusShare,
  extractShareIdFromPathname,
  getStatusShare,
  type StatusSharePayload,
} from "./share-api";

type SortKey = "fruitCount" | "finalHp" | "finalAtk" | "finalSpd";
type SortOrder = "asc" | "desc";
type HpFieldKey = "baseHp" | "hpMin" | "hpMax";
type AtkFieldKey = "baseAtk" | "atkMin" | "atkMax";
type SpdFieldKey = "baseSpd" | "spdMin" | "spdMax";

createApp({
  setup() {
    const spotOptions = SPOTS.SPOT_OPTIONS;
    const fruitGrades = FRUITS.FRUIT_GRADES;
    const groupedFruitCategories = FRUITS.GROUPED_FRUIT_CATEGORIES;
    const selectableFruitCategories = FRUITS.SELECTABLE_FRUIT_CATEGORIES;
    const slotOptions = CONSTANTS.MAX_FRUIT_SLOTS_OPTIONS;
    const pageSizeOptions = CONSTANTS.PAGE_SIZE_OPTIONS;

    const maxHpInputValue = CONSTANTS.MAX_HP_INPUT_VALUE;
    const maxAtkInputValue = CONSTANTS.MAX_ATK_INPUT_VALUE;
    const maxSpdInputValue = CONSTANTS.MAX_SPD_INPUT_VALUE;
    const maxSpdDecDigits = CONSTANTS.MAX_SPD_DEC_DIGITS;
    const minUseCountValue = CONSTANTS.MIN_USE_COUNT_VALUE;
    const maxUseCountValue = CONSTANTS.MAX_USE_COUNT_VALUE;
    const imageExportMaxLimit = CONSTANTS.IMAGE_EXPORT_MAX_LIMIT;
    const shareTtlDays = CONSTANTS.SHARE_TTL_DAYS;
    const shareTitleMaxLength = CONSTANTS.SHARE_TITLE_MAX_LENGTH;
    const shareMemoMaxLength = CONSTANTS.SHARE_MEMO_MAX_LENGTH;

    const isDynamicFeaturesEnabled =
      typeof __ENABLE_DYNAMIC_FEATURES__ !== "undefined"
        ? Boolean(__ENABLE_DYNAMIC_FEATURES__)
        : false;

    const monsterQuery = ref<string>("");
    const monsterResults = ref<MonsterSearchItem[]>([]);
    const monsterSearchLimit = ref<number>(
      CONSTANTS.MONSTER_SEARCH_DEFAULT_LIMIT,
    );
    const isSearchingMonsters = ref<boolean>(false);
    const monsterSearchError = ref<string | null>(null);
    const selectedMonster = ref<MonsterSearchItem | null>(null);
    const isMonsterDropdownOpen = ref<boolean>(false);

    const isMonsterResultsTruncated = computed<boolean>(
      () =>
        !isSearchingMonsters.value &&
        monsterResults.value.length >= monsterSearchLimit.value,
    );

    const updateMonsterMarquee = async (): Promise<void> => {
      await nextTick();
      if (typeof document === "undefined") return;
      const els = document.querySelectorAll<HTMLElement>(
        "[data-monster-marquee]",
      );
      els.forEach((el) => {
        const parent = el.parentElement;
        if (!parent) return;
        el.classList.remove("is-overflowing");
        el.style.removeProperty("--marquee-end-x");
        el.style.removeProperty("--marquee-duration");

        const textWidth = el.scrollWidth;
        const containerWidth = parent.clientWidth;
        const overflow = textWidth - containerWidth;
        if (overflow > 2 && textWidth > 0) {
          const pxPerSecond = 35;
          const scrollDistancePx = textWidth;
          const scrollSec = scrollDistancePx / pxPerSecond;
          const scrollRatio = 0.65;
          const durationSec = Math.min(
            40.0,
            Math.max(0.5, scrollSec / scrollRatio),
          );

          el.style.setProperty("--marquee-end-x", `${-scrollDistancePx}px`);
          el.style.setProperty(
            "--marquee-duration",
            `${durationSec.toFixed(2)}s`,
          );
          el.classList.add("is-overflowing");
        }
      });
    };

    let monsterDebounceTimer: ReturnType<typeof setTimeout> | null = null;
    let monsterAbortController: AbortController | null = null;
    let monsterRequestSeq = 0;

    const fetchMonsterCandidates = async (rawQuery: string): Promise<void> => {
      const trimmed = rawQuery.trim();
      if (!isDynamicFeaturesEnabled || !trimmed) {
        if (monsterAbortController) {
          monsterAbortController.abort();
          monsterAbortController = null;
        }
        monsterResults.value = [];
        monsterSearchError.value = null;
        isSearchingMonsters.value = false;
        return;
      }

      if (monsterAbortController) {
        monsterAbortController.abort();
      }
      const controller = new AbortController();
      monsterAbortController = controller;
      const reqId = ++monsterRequestSeq;

      isSearchingMonsters.value = true;
      monsterSearchError.value = null;

      try {
        const result = await searchMonsters(trimmed, controller.signal);
        if (reqId !== monsterRequestSeq) return;
        monsterResults.value = result.items;
        monsterSearchLimit.value = result.limit;
        isMonsterDropdownOpen.value = true;
        void updateMonsterMarquee();
      } catch (err: unknown) {
        if (controller.signal.aborted || reqId !== monsterRequestSeq) return;
        console.error("モンスター検索エラー:", err);
        monsterResults.value = [];
        monsterSearchError.value = "モンスター候補の取得に失敗しました。";
        isMonsterDropdownOpen.value = true;
      } finally {
        if (reqId === monsterRequestSeq) {
          isSearchingMonsters.value = false;
        }
      }
    };

    const handleMonsterQueryInput = (e: Event): void => {
      const target = e.target as HTMLInputElement;
      const nextQuery = target.value;
      monsterQuery.value = nextQuery;

      if (monsterDebounceTimer) {
        clearTimeout(monsterDebounceTimer);
        monsterDebounceTimer = null;
      }

      if (!nextQuery.trim()) {
        if (monsterAbortController) {
          monsterAbortController.abort();
          monsterAbortController = null;
        }
        monsterResults.value = [];
        monsterSearchError.value = null;
        isSearchingMonsters.value = false;
        isMonsterDropdownOpen.value = false;
        return;
      }

      monsterDebounceTimer = setTimeout(() => {
        void fetchMonsterCandidates(nextQuery);
      }, 250);
    };

    const selectMonster = (item: MonsterSearchItem): void => {
      selectedMonster.value = item;
      monsterQuery.value = item.name;
      monsterResults.value = [];
      isMonsterDropdownOpen.value = false;
      monsterSearchError.value = null;

      baseHpInput.value = sanitizeHpString(String(Math.round(item.baseHp)));
      baseAtkInput.value = sanitizeAtkString(String(Math.round(item.baseAtk)));
      baseSpdInput.value = sanitizeSpdString(item.baseSpd.toFixed(2));
    };

    const clearSelectedMonster = (): void => {
      selectedMonster.value = null;
      monsterQuery.value = "";
      monsterResults.value = [];
      monsterSearchError.value = null;
      isMonsterDropdownOpen.value = false;
      if (monsterDebounceTimer) {
        clearTimeout(monsterDebounceTimer);
        monsterDebounceTimer = null;
      }
      if (monsterAbortController) {
        monsterAbortController.abort();
        monsterAbortController = null;
      }
    };

    watch([isMonsterDropdownOpen, monsterResults], ([open]) => {
      if (open) {
        void updateMonsterMarquee();
      }
    });

    const baseHpInput = ref<string>(CONSTANTS.DEFAULT_BASE_HP_STR);
    const baseAtkInput = ref<string>(CONSTANTS.DEFAULT_BASE_ATK_STR);
    const baseSpdInput = ref<string>(CONSTANTS.DEFAULT_BASE_SPD_STR);

    const hpMinInput = ref<string>(CONSTANTS.DEFAULT_HP_MIN_STR);
    const hpMaxInput = ref<string>(CONSTANTS.DEFAULT_HP_MAX_STR);
    const atkMinInput = ref<string>(CONSTANTS.DEFAULT_ATK_MIN_STR);
    const atkMaxInput = ref<string>(CONSTANTS.DEFAULT_ATK_MAX_STR);
    const spdMinInput = ref<string>(CONSTANTS.DEFAULT_SPD_MIN_STR);
    const spdMaxInput = ref<string>(CONSTANTS.DEFAULT_SPD_MAX_STR);

    const useCountInput = ref<string>(CONSTANTS.DEFAULT_USE_COUNT_STR);
    const maxSlots = ref<number>(CONSTANTS.DEFAULT_MAX_FRUIT_SLOTS);
    const selectedSpotId = ref<string>(SPOTS.DEFAULT_SPOT_ID);
    const selectedGrades = ref<FRUITS.FruitGrade[]>([
      ...FRUITS.DEFAULT_SELECTED_GRADES,
    ]);
    const selectedCategories = ref<FRUITS.FruitCategory[]>([
      ...FRUITS.DEFAULT_SELECTED_CATEGORIES,
    ]);
    const isCategorySectionOpen = ref<boolean>(false);

    // 共有URL・クラウド保存状態（__ENABLE_DYNAMIC_FEATURES__ 有効時のみ利用）
    const isShareSectionOpen = ref<boolean>(false);
    const shareTitleInput = ref<string>("");
    const shareMemoInput = ref<string>("");
    const sharedUrl = ref<string | null>(null);
    const isCreatingShare = ref<boolean>(false);
    const isShareCopied = ref<boolean>(false);
    const shareError = ref<string | null>(null);
    const isRestoringShare = ref<boolean>(false);
    const restoredShareMeta = ref<{
      id: string;
      title: string;
      memo: string;
      expiresAt: number;
    } | null>(null);
    const isShareToastVisible = ref<boolean>(false);
    const isShareLoadErrorVisible = ref<boolean>(false);
    let shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;
    let shareToastTimer: ReturnType<typeof setTimeout> | null = null;
    let shareToastRemainingMs = CONSTANTS.SHARE_RESTORED_TOAST_DURATION_MS;
    let shareToastStartedAt = 0;

    const clearShareToastTimer = (): void => {
      if (shareToastTimer) {
        clearTimeout(shareToastTimer);
        shareToastTimer = null;
      }
    };

    const dismissShareToast = (): void => {
      clearShareToastTimer();
      isShareToastVisible.value = false;
      isShareLoadErrorVisible.value = false;
    };

    const startShareToastTimer = (durationMs: number): void => {
      clearShareToastTimer();
      shareToastRemainingMs = Math.max(0, durationMs);
      shareToastStartedAt = Date.now();
      shareToastTimer = setTimeout(() => {
        dismissShareToast();
      }, shareToastRemainingMs);
    };

    const isAnyShareToastVisible = (): boolean =>
      isShareToastVisible.value || isShareLoadErrorVisible.value;

    const pauseShareToastTimer = (): void => {
      if (!shareToastTimer || !isAnyShareToastVisible()) return;
      const elapsed = Date.now() - shareToastStartedAt;
      shareToastRemainingMs = Math.max(0, shareToastRemainingMs - elapsed);
      clearShareToastTimer();
    };

    const resumeShareToastTimer = (): void => {
      if (!isAnyShareToastVisible() || shareToastTimer) return;
      if (shareToastRemainingMs <= 0) {
        dismissShareToast();
        return;
      }
      startShareToastTimer(shareToastRemainingMs);
    };

    const categorySelectionSummary = computed<string>(() => {
      const total = selectableFruitCategories.length;
      const count = selectedCategories.value.length;
      if (count === total) return "すべて選択中";
      if (count === 0) return "未選択";
      return `${count} / ${total} 種類選択中`;
    });

    const rawResults = ref<Logic.FruitCombinationResult[]>([]);
    const searchedConditionSnapshot = ref<ExportConditionSummaryInput | null>(
      null,
    );
    const isCalculating = ref<boolean>(false);
    const hasSearched = ref<boolean>(false);
    const errorMessage = ref<string | null>(null);

    const isExportingImage = ref<boolean>(false);
    const isExportSuccess = ref<boolean>(false);
    const imageExportError = ref<string | null>(null);
    let exportSuccessTimer: ReturnType<typeof setTimeout> | null = null;

    const sortKey = ref<SortKey>("fruitCount");
    const sortOrder = ref<SortOrder>("asc");
    const currentPage = ref<number>(1);
    const pageSize = ref<number>(CONSTANTS.DEFAULT_PAGE_SIZE);

    const minPageSize = computed<number>(() => {
      if (pageSizeOptions.length === 0) return pageSize.value;
      return Math.min(...pageSizeOptions);
    });

    const isMinPageSize = computed<boolean>(
      () => pageSize.value === minPageSize.value,
    );

    const resultSection = ref<HTMLElement | null>(null);
    const pcScrollContainer = ref<HTMLElement | null>(null);
    const mobileScrollContainer = ref<HTMLElement | null>(null);

    const handleIntegerKeydown = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
      if (!/^[0-9]$/.test(e.key)) {
        e.preventDefault();
      }
    };

    const handleDecimalKeydown = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
      const target = e.target as HTMLInputElement;
      const val = target.value;

      if (e.key === ".") {
        if (val.includes(".") || val === "") {
          e.preventDefault();
        }
        return;
      }

      if (!/^[0-9]$/.test(e.key)) {
        e.preventDefault();
      }
    };

    const sanitizeHpString = (val: string): string => {
      let cleaned = val.replace(/[^0-9]/g, "");
      const maxDigits = String(maxHpInputValue).length + 1;
      if (cleaned.length > maxDigits) cleaned = cleaned.slice(0, maxDigits);
      if (cleaned.length > 1) {
        cleaned = cleaned.replace(/^0+/, "");
        if (cleaned === "") cleaned = "0";
      }
      if (cleaned === "") return "";
      const num = parseInt(cleaned, 10);
      if (isNaN(num)) return "";
      return String(Math.min(num, maxHpInputValue));
    };

    const sanitizeAtkString = (val: string): string => {
      let cleaned = val.replace(/[^0-9]/g, "");
      const maxDigits = String(maxAtkInputValue).length + 1;
      if (cleaned.length > maxDigits) cleaned = cleaned.slice(0, maxDigits);
      if (cleaned.length > 1) {
        cleaned = cleaned.replace(/^0+/, "");
        if (cleaned === "") cleaned = "0";
      }
      if (cleaned === "") return "";
      const num = parseInt(cleaned, 10);
      if (isNaN(num)) return "";
      return String(Math.min(num, maxAtkInputValue));
    };

    const sanitizeSpdString = (val: string): string => {
      let cleaned = val.replace(/[^0-9.]/g, "");
      if (cleaned.startsWith(".") || cleaned === "") {
        return "";
      }
      const parts = cleaned.split(".");
      if (parts.length > 2) cleaned = parts[0] + "." + parts.slice(1).join("");
      const splitVal = cleaned.split(".");
      let integerPart = splitVal[0];
      let decimalPart = splitVal[1];

      const maxIntDigits = String(Math.floor(maxSpdInputValue)).length + 1;
      if (integerPart.length > maxIntDigits)
        integerPart = integerPart.slice(0, maxIntDigits);
      if (integerPart.length > 1) {
        integerPart = integerPart.replace(/^0+/, "");
        if (integerPart === "") integerPart = "0";
      }

      if (decimalPart !== undefined) {
        if (decimalPart.length > maxSpdDecDigits)
          decimalPart = decimalPart.slice(0, maxSpdDecDigits);
        cleaned = `${integerPart}.${decimalPart}`;
      } else if (cleaned.endsWith(".")) {
        if (integerPart === "") return "";
        cleaned = `${integerPart}.`;
      } else {
        cleaned = integerPart;
      }

      if (cleaned === "") return "";
      const num = parseFloat(cleaned);
      if (isNaN(num)) return "";
      if (num > maxSpdInputValue) return String(maxSpdInputValue);
      return cleaned;
    };

    const handleHpInput = (field: HpFieldKey, e: Event): void => {
      const target = e.target as HTMLInputElement;
      const sanitized = sanitizeHpString(target.value);
      target.value = sanitized;
      if (field === "baseHp") baseHpInput.value = sanitized;
      else if (field === "hpMin") hpMinInput.value = sanitized;
      else hpMaxInput.value = sanitized;
    };

    const handleAtkInput = (field: AtkFieldKey, e: Event): void => {
      const target = e.target as HTMLInputElement;
      const sanitized = sanitizeAtkString(target.value);
      target.value = sanitized;
      if (field === "baseAtk") baseAtkInput.value = sanitized;
      else if (field === "atkMin") atkMinInput.value = sanitized;
      else atkMaxInput.value = sanitized;
    };

    const handleSpdInput = (field: SpdFieldKey, e: Event): void => {
      const target = e.target as HTMLInputElement;
      const sanitized = sanitizeSpdString(target.value);
      target.value = sanitized;
      if (field === "baseSpd") baseSpdInput.value = sanitized;
      else if (field === "spdMin") spdMinInput.value = sanitized;
      else spdMaxInput.value = sanitized;
    };

    const handleUseCountInput = (e: Event): void => {
      const target = e.target as HTMLInputElement;
      let cleaned = target.value.replace(/[^0-9]/g, "");
      const maxDigits = String(maxUseCountValue).length + 1;
      if (cleaned.length > maxDigits) cleaned = cleaned.slice(0, maxDigits);
      if (cleaned.length > 1) {
        cleaned = cleaned.replace(/^0+/, "");
        if (cleaned === "") cleaned = "0";
      }
      if (cleaned !== "") {
        const num = parseInt(cleaned, 10);
        if (num > maxUseCountValue) cleaned = String(maxUseCountValue);
      }
      target.value = cleaned;
      useCountInput.value = cleaned;
    };

    const parseIntOrNull = (val: any): number | null => {
      if (val === null || val === undefined) return null;
      const cleaned = String(val).replace(/[^0-9]/g, "");
      if (cleaned === "") return null;
      const num = parseInt(cleaned, 10);
      return isNaN(num) ? null : num;
    };

    const parseFloatOrNull = (val: any): number | null => {
      if (val === null || val === undefined) return null;
      const cleaned = String(val).replace(/[^0-9.]/g, "");
      if (cleaned === "") return null;
      const num = parseFloat(cleaned);
      return isNaN(num) ? null : num;
    };

    const validationErrors = computed<Logic.ValidationErrors>(() => {
      return Logic.validateSearchCondition({
        baseHp: parseIntOrNull(baseHpInput.value) ?? 0,
        baseAtk: parseIntOrNull(baseAtkInput.value) ?? 0,
        baseSpd: parseFloatOrNull(baseSpdInput.value) ?? 0,
        hpMin: parseIntOrNull(hpMinInput.value),
        hpMax: parseIntOrNull(hpMaxInput.value),
        atkMin: parseIntOrNull(atkMinInput.value),
        atkMax: parseIntOrNull(atkMaxInput.value),
        spdMin: parseFloatOrNull(spdMinInput.value),
        spdMax: parseFloatOrNull(spdMaxInput.value),
        useCount: parseIntOrNull(useCountInput.value) ?? 0,
      });
    });

    const hasValidationError = computed<boolean>(() => {
      return Logic.hasAnyValidationError(validationErrors.value);
    });

    const hasHpCondition = computed<boolean>(() => {
      const bHp = parseIntOrNull(baseHpInput.value) ?? 0;
      const min = parseIntOrNull(hpMinInput.value);
      const max = parseIntOrNull(hpMaxInput.value);
      return (min !== null && min > bHp) || max !== null;
    });

    const hasAtkCondition = computed<boolean>(() => {
      const bAtk = parseIntOrNull(baseAtkInput.value) ?? 0;
      const min = parseIntOrNull(atkMinInput.value);
      const max = parseIntOrNull(atkMaxInput.value);
      return (min !== null && min > bAtk) || max !== null;
    });

    const hasSpdCondition = computed<boolean>(() => {
      const bSpd = parseFloatOrNull(baseSpdInput.value) ?? 0;
      const min = parseFloatOrNull(spdMinInput.value);
      const max = parseFloatOrNull(spdMaxInput.value);
      return (min !== null && min > bSpd) || max !== null;
    });

    const hpFilterHintMessage = computed<string>(() => {
      const hp = hasHpCondition.value;
      const atk = hasAtkCondition.value;
      const spd = hasSpdCondition.value;

      if (hp && atk && spd) return "";

      if (hp && !atk && !spd) {
        return CONSTANTS.HINT_MSG_HP_ONLY;
      }
      if (hp && atk && !spd) {
        return CONSTANTS.HINT_MSG_HP_ATK;
      }
      if (hp && !atk && spd) {
        return CONSTANTS.HINT_MSG_HP_SPD;
      }
      return "";
    });

    const atkFilterHintMessage = computed<string>(() => {
      const hp = hasHpCondition.value;
      const atk = hasAtkCondition.value;
      const spd = hasSpdCondition.value;

      if (hp && atk && spd) return "";

      if (!hp && atk && !spd) {
        return CONSTANTS.HINT_MSG_ATK_ONLY;
      }
      if (hp && atk && !spd) {
        return CONSTANTS.HINT_MSG_HP_ATK;
      }
      if (!hp && atk && spd) {
        return CONSTANTS.HINT_MSG_ATK_SPD;
      }
      return "";
    });

    const spdFilterHintMessage = computed<string>(() => {
      const hp = hasHpCondition.value;
      const atk = hasAtkCondition.value;
      const spd = hasSpdCondition.value;

      if (hp && atk && spd) return "";

      if (!hp && !atk && spd) {
        return CONSTANTS.HINT_MSG_SPD_ONLY;
      }
      if (hp && !atk && spd) {
        return CONSTANTS.HINT_MSG_HP_SPD;
      }
      if (!hp && atk && spd) {
        return CONSTANTS.HINT_MSG_ATK_SPD;
      }
      return "";
    });

    const selectedSpot = computed<SPOTS.SpotOption>(() => {
      return (
        spotOptions.find((s) => s.id === selectedSpotId.value) ?? spotOptions[0]
      );
    });

    const toggleGrade = (grade: FRUITS.FruitGrade): void => {
      const idx = selectedGrades.value.indexOf(grade);
      if (idx >= 0) selectedGrades.value.splice(idx, 1);
      else selectedGrades.value.push(grade);
    };

    const toggleCategory = (category: FRUITS.FruitCategory): void => {
      const idx = selectedCategories.value.indexOf(category);
      if (idx >= 0) selectedCategories.value.splice(idx, 1);
      else selectedCategories.value.push(category);
    };

    const selectAllCategories = (): void => {
      selectedCategories.value = [...FRUITS.DEFAULT_SELECTED_CATEGORIES];
    };

    const clearAllCategories = (): void => {
      selectedCategories.value = [];
    };

    const toggleCategoryGroup = (group: FRUITS.FruitGroup): void => {
      const groupItems = selectableFruitCategories
        .filter((c) => c.group === group)
        .map((c) => c.name);
      const isAllSelected = groupItems.every((name) =>
        selectedCategories.value.includes(name),
      );
      if (isAllSelected) {
        selectedCategories.value = selectedCategories.value.filter(
          (name) => !groupItems.includes(name),
        );
      } else {
        const nextSet = new Set([...selectedCategories.value, ...groupItems]);
        selectedCategories.value = Array.from(nextSet);
      }
    };

    const isGroupAllSelected = (group: FRUITS.FruitGroup): boolean => {
      const groupItems = selectableFruitCategories
        .filter((c) => c.group === group)
        .map((c) => c.name);
      return (
        groupItems.length > 0 &&
        groupItems.every((name) => selectedCategories.value.includes(name))
      );
    };

    const buildCurrentConditionSnapshot = (): ExportConditionSummaryInput => ({
      baseHp: baseHpInput.value,
      baseAtk: baseAtkInput.value,
      baseSpd: baseSpdInput.value,
      hpMin: hpMinInput.value,
      hpMax: hpMaxInput.value,
      atkMin: atkMinInput.value,
      atkMax: atkMaxInput.value,
      spdMin: spdMinInput.value,
      spdMax: spdMaxInput.value,
      useCount: useCountInput.value,
      maxSlots: maxSlots.value,
      spotLabel: selectedSpot.value.label,
      selectedGrades: [...selectedGrades.value],
      selectedCategories: [...selectedCategories.value],
      allSelectableCategories: selectableFruitCategories.map((c) => c.name),
    });

    const buildCurrentSharePayload = (): StatusSharePayload => ({
      baseHp: baseHpInput.value,
      baseAtk: baseAtkInput.value,
      baseSpd: baseSpdInput.value,
      hpMin: hpMinInput.value,
      hpMax: hpMaxInput.value,
      atkMin: atkMinInput.value,
      atkMax: atkMaxInput.value,
      spdMin: spdMinInput.value,
      spdMax: spdMaxInput.value,
      useCount: useCountInput.value,
      maxSlots: maxSlots.value,
      spotId: selectedSpotId.value,
      selectedGrades: [...selectedGrades.value],
      selectedCategories: [...selectedCategories.value],
    });

    const applySharedPayload = (rawPayload: unknown): void => {
      if (!rawPayload || typeof rawPayload !== "object") return;
      const p = rawPayload as Partial<StatusSharePayload>;

      baseHpInput.value =
        typeof p.baseHp === "string" ? sanitizeHpString(p.baseHp) : "";
      baseAtkInput.value =
        typeof p.baseAtk === "string" ? sanitizeAtkString(p.baseAtk) : "";
      baseSpdInput.value =
        typeof p.baseSpd === "string" ? sanitizeSpdString(p.baseSpd) : "";

      hpMinInput.value =
        typeof p.hpMin === "string" ? sanitizeHpString(p.hpMin) : "";
      hpMaxInput.value =
        typeof p.hpMax === "string" ? sanitizeHpString(p.hpMax) : "";
      atkMinInput.value =
        typeof p.atkMin === "string" ? sanitizeAtkString(p.atkMin) : "";
      atkMaxInput.value =
        typeof p.atkMax === "string" ? sanitizeAtkString(p.atkMax) : "";
      spdMinInput.value =
        typeof p.spdMin === "string" ? sanitizeSpdString(p.spdMin) : "";
      spdMaxInput.value =
        typeof p.spdMax === "string" ? sanitizeSpdString(p.spdMax) : "";

      if (typeof p.useCount === "string") {
        const cleanedUse = p.useCount.replace(/[^0-9]/g, "");
        if (cleanedUse === "") {
          useCountInput.value = "";
        } else {
          const n = Math.min(parseInt(cleanedUse, 10), maxUseCountValue);
          useCountInput.value = String(n);
        }
      } else {
        useCountInput.value = "";
      }

      if (typeof p.maxSlots === "number" && slotOptions.includes(p.maxSlots)) {
        maxSlots.value = p.maxSlots;
      }

      if (
        typeof p.spotId === "string" &&
        spotOptions.some((s) => s.id === p.spotId)
      ) {
        selectedSpotId.value = p.spotId;
      }

      if (Array.isArray(p.selectedGrades)) {
        selectedGrades.value = p.selectedGrades.filter(
          (g): g is FRUITS.FruitGrade =>
            fruitGrades.includes(g as FRUITS.FruitGrade),
        );
      }

      if (Array.isArray(p.selectedCategories)) {
        const validSet = new Set(selectableFruitCategories.map((c) => c.name));
        selectedCategories.value = p.selectedCategories.filter(
          (c): c is FRUITS.FruitCategory =>
            typeof c === "string" && validSet.has(c as FRUITS.FruitCategory),
        );
      }
    };

    const createShareLink = async (): Promise<void> => {
      if (!isDynamicFeaturesEnabled || isCreatingShare.value) return;

      isCreatingShare.value = true;
      shareError.value = null;
      isShareCopied.value = false;

      try {
        const created = await createStatusShare({
          title: shareTitleInput.value,
          memo: shareMemoInput.value,
          payload: buildCurrentSharePayload(),
        });
        sharedUrl.value = `${window.location.origin}${created.url}`;
        isShareSectionOpen.value = true;
      } catch (err: unknown) {
        console.error("共有URL作成エラー:", err);
        shareError.value =
          err instanceof Error
            ? err.message
            : CONSTANTS.ERROR_MSG_SHARE_CREATE_FAILED;
        isShareSectionOpen.value = true;
      } finally {
        isCreatingShare.value = false;
      }
    };

    const copySharedUrl = async (): Promise<void> => {
      if (!isDynamicFeaturesEnabled || !sharedUrl.value) return;
      try {
        await navigator.clipboard.writeText(sharedUrl.value);
        isShareCopied.value = true;
        if (shareCopiedTimer) clearTimeout(shareCopiedTimer);
        shareCopiedTimer = setTimeout(() => {
          isShareCopied.value = false;
        }, CONSTANTS.SHARE_COPIED_DURATION_MS);
      } catch (err) {
        console.error("URLコピーエラー:", err);
        shareError.value = "クリップボードへのコピーに失敗しました。";
      }
    };

    const clearShareError = (): void => {
      shareError.value = null;
    };

    const executeSearch = (): void => {
      if (isCalculating.value || hasValidationError.value) return;
      isCalculating.value = true;
      errorMessage.value = null;
      imageExportError.value = null;
      isExportSuccess.value = false;

      const snapshot = buildCurrentConditionSnapshot();

      setTimeout(() => {
        try {
          const condition: Logic.SearchCondition = {
            baseHp: parseIntOrNull(baseHpInput.value) ?? 0,
            baseAtk: parseIntOrNull(baseAtkInput.value) ?? 0,
            baseSpd: parseFloatOrNull(baseSpdInput.value) ?? 0,
            hpMin: parseIntOrNull(hpMinInput.value),
            hpMax: parseIntOrNull(hpMaxInput.value),
            atkMin: parseIntOrNull(atkMinInput.value),
            atkMax: parseIntOrNull(atkMaxInput.value),
            spdMin: parseFloatOrNull(spdMinInput.value),
            spdMax: parseFloatOrNull(spdMaxInput.value),
            useCount: parseIntOrNull(useCountInput.value) ?? 0,
            maxSlots: maxSlots.value,
            spot: selectedSpot.value,
            allowedGrades: selectedGrades.value,
            allowedCategories: selectedCategories.value,
          };

          const results = Logic.findMatchingCombinations(condition);
          rawResults.value = results;
          searchedConditionSnapshot.value = snapshot;
        } catch (err: any) {
          if (err instanceof Logic.InvalidConditionError) {
            errorMessage.value = err.message;
            rawResults.value = [];
          } else if (err instanceof Logic.TooManyResultsError) {
            errorMessage.value = `適合パターンが多すぎます（${CONSTANTS.MAX_SEARCH_RESULTS_LIMIT}件超）。条件を絞り込んでから再検索してください。`;
            rawResults.value = [];
          } else {
            console.error("計算エラー:", err);
            errorMessage.value = "計算中に予期せぬエラーが発生しました。";
            rawResults.value = [];
          }
        } finally {
          isCalculating.value = false;
          hasSearched.value = true;
        }
      }, CONSTANTS.CALC_LOADING_DELAY_MS);
    };

    let shareAbortController: AbortController | null = null;
    let isUnmounted = false;
    let userEditedDuringShareRestore = false;

    const markUserEditedDuringRestore = (): void => {
      if (isRestoringShare.value) {
        userEditedDuringShareRestore = true;
      }
    };

    watch(
      [
        monsterQuery,
        selectedMonster,
        baseHpInput,
        baseAtkInput,
        baseSpdInput,
        hpMinInput,
        hpMaxInput,
        atkMinInput,
        atkMaxInput,
        spdMinInput,
        spdMaxInput,
        useCountInput,
        maxSlots,
        selectedSpotId,
        selectedGrades,
        selectedCategories,
      ],
      () => {
        markUserEditedDuringRestore();
      },
      { deep: true },
    );

    onUnmounted(() => {
      isUnmounted = true;
      shareAbortController?.abort();
      shareAbortController = null;
    });

    onMounted(() => {
      if (!isDynamicFeaturesEnabled) return;
      const shareId = extractShareIdFromPathname(window.location.pathname);
      if (!shareId) return;

      const controller = new AbortController();
      shareAbortController = controller;
      userEditedDuringShareRestore = false;

      isRestoringShare.value = true;
      shareError.value = null;
      isShareLoadErrorVisible.value = false;

      void (async () => {
        try {
          const data = await getStatusShare(shareId, controller.signal);
          if (isUnmounted || controller.signal.aborted) return;

          if (!userEditedDuringShareRestore) {
            applySharedPayload(data.payload);
            if (!hasValidationError.value) {
              executeSearch();
            }
          }
          restoredShareMeta.value = {
            id: data.id,
            title: data.title,
            memo: data.memo,
            expiresAt: data.expiresAt,
          };
          isShareToastVisible.value = true;
          startShareToastTimer(CONSTANTS.SHARE_RESTORED_TOAST_DURATION_MS);
        } catch (err: unknown) {
          if (
            isUnmounted ||
            controller.signal.aborted ||
            (err instanceof DOMException && err.name === "AbortError")
          ) {
            return;
          }
          console.error("共有データ復元エラー:", err);
          shareError.value =
            err instanceof Error
              ? err.message
              : CONSTANTS.ERROR_MSG_SHARE_LOAD_FAILED;
          isShareLoadErrorVisible.value = true;
          startShareToastTimer(CONSTANTS.SHARE_RESTORED_TOAST_DURATION_MS);
        } finally {
          if (shareAbortController === controller) {
            shareAbortController = null;
          }
          if (!isUnmounted) {
            isRestoringShare.value = false;
          }
        }
      })();
    });

    const sortedResults = computed<Logic.FruitCombinationResult[]>(() => {
      const list = [...rawResults.value];
      const dir = sortOrder.value === "asc" ? 1 : -1;

      list.sort((a, b) => {
        if (sortKey.value === "fruitCount") {
          if (a.fruitCount !== b.fruitCount)
            return (a.fruitCount - b.fruitCount) * dir;
          return b.finalAtk - a.finalAtk;
        }
        if (sortKey.value === "finalHp") {
          if (a.finalHp !== b.finalHp) return (a.finalHp - b.finalHp) * dir;
          return a.fruitCount - b.fruitCount;
        }
        if (sortKey.value === "finalAtk") {
          if (a.finalAtk !== b.finalAtk) return (a.finalAtk - b.finalAtk) * dir;
          return a.fruitCount - b.fruitCount;
        }
        if (a.finalSpd !== b.finalSpd) return (a.finalSpd - b.finalSpd) * dir;
        return a.fruitCount - b.fruitCount;
      });

      return list;
    });

    watch([sortedResults, pageSize], () => {
      currentPage.value = 1;
    });

    const totalCount = computed<number>(() => sortedResults.value.length);
    const totalPages = computed<number>(() =>
      Math.max(1, Math.ceil(totalCount.value / pageSize.value)),
    );

    const paginatedResults = computed<Logic.FruitCombinationResult[]>(() => {
      const start = (currentPage.value - 1) * pageSize.value;
      return sortedResults.value.slice(start, start + pageSize.value);
    });

    const displayRangeStart = computed<number>(() => {
      if (totalCount.value === 0) return 0;
      return (currentPage.value - 1) * pageSize.value + 1;
    });

    const displayRangeText = computed<string>(() => {
      if (totalCount.value === 0) return "0件";
      const start = displayRangeStart.value;
      const end = Math.min(
        currentPage.value * pageSize.value,
        totalCount.value,
      );
      return `${start.toLocaleString()}〜${end.toLocaleString()}件`;
    });

    const goToPage = (page: number): void => {
      if (page < 1) currentPage.value = 1;
      else if (page > totalPages.value) currentPage.value = totalPages.value;
      else currentPage.value = page;

      if (pcScrollContainer.value) pcScrollContainer.value.scrollTop = 0;
      if (mobileScrollContainer.value)
        mobileScrollContainer.value.scrollTop = 0;
    };

    const changeSort = (key: SortKey): void => {
      if (sortKey.value === key) {
        sortOrder.value = sortOrder.value === "asc" ? "desc" : "asc";
      } else {
        sortKey.value = key;
        sortOrder.value = key === "fruitCount" ? "asc" : "desc";
      }
    };

    const exportResultImage = async (): Promise<void> => {
      if (
        isExportingImage.value ||
        !hasSearched.value ||
        totalCount.value === 0 ||
        paginatedResults.value.length === 0
      ) {
        return;
      }

      isExportingImage.value = true;
      imageExportError.value = null;

      try {
        const conditionSnapshot =
          searchedConditionSnapshot.value ?? buildCurrentConditionSnapshot();

        const completed = await exportSearchResultImage({
          condition: conditionSnapshot,
          targetResults: paginatedResults.value,
          totalCount: totalCount.value,
          rangeStart: displayRangeStart.value,
          sortKey: sortKey.value,
          sortOrder: sortOrder.value,
        });

        if (completed) {
          isExportSuccess.value = true;
          if (exportSuccessTimer) clearTimeout(exportSuccessTimer);
          exportSuccessTimer = setTimeout(() => {
            isExportSuccess.value = false;
          }, CONSTANTS.IMAGE_EXPORT_SUCCESS_DURATION_MS);
        }
      } catch (err) {
        console.error("画像出力エラー:", err);
        imageExportError.value = CONSTANTS.ERROR_MSG_IMAGE_EXPORT_FAILED;
      } finally {
        isExportingImage.value = false;
      }
    };

    return {
      spotOptions,
      fruitGrades,
      groupedFruitCategories,
      selectableFruitCategories,
      slotOptions,
      pageSizeOptions,
      maxHpInputValue,
      maxAtkInputValue,
      maxSpdInputValue,
      minUseCountValue,
      maxUseCountValue,
      imageExportMaxLimit,
      shareTtlDays,
      shareTitleMaxLength,
      shareMemoMaxLength,
      isDynamicFeaturesEnabled,
      monsterQuery,
      monsterResults,
      monsterSearchLimit,
      isMonsterResultsTruncated,
      isSearchingMonsters,
      monsterSearchError,
      selectedMonster,
      isMonsterDropdownOpen,
      handleMonsterQueryInput,
      selectMonster,
      clearSelectedMonster,
      baseHpInput,
      baseAtkInput,
      baseSpdInput,
      hpMinInput,
      hpMaxInput,
      atkMinInput,
      atkMaxInput,
      spdMinInput,
      spdMaxInput,
      useCountInput,
      handleIntegerKeydown,
      handleDecimalKeydown,
      handleHpInput,
      handleAtkInput,
      handleSpdInput,
      handleUseCountInput,
      validationErrors,
      hasValidationError,
      hpFilterHintMessage,
      atkFilterHintMessage,
      spdFilterHintMessage,
      maxSlots,
      selectedSpotId,
      selectedGrades,
      selectedCategories,
      isCategorySectionOpen,
      categorySelectionSummary,
      selectedSpot,
      toggleGrade,
      toggleCategory,
      selectAllCategories,
      clearAllCategories,
      toggleCategoryGroup,
      isGroupAllSelected,
      isShareSectionOpen,
      shareTitleInput,
      shareMemoInput,
      sharedUrl,
      isCreatingShare,
      isShareCopied,
      shareError,
      isRestoringShare,
      restoredShareMeta,
      isShareToastVisible,
      isShareLoadErrorVisible,
      dismissShareToast,
      pauseShareToastTimer,
      resumeShareToastTimer,
      createShareLink,
      copySharedUrl,
      clearShareError,
      totalCount,
      totalPages,
      currentPage,
      pageSize,
      minPageSize,
      isMinPageSize,
      paginatedResults,
      displayRangeText,
      goToPage,
      sortKey,
      sortOrder,
      changeSort,
      executeSearch,
      isCalculating,
      hasSearched,
      errorMessage,
      isExportingImage,
      isExportSuccess,
      imageExportError,
      exportResultImage,
      resultSection,
      pcScrollContainer,
      mobileScrollContainer,
    };
  },
}).mount("#app");

// 初期化・バインド完了後に非表示クラスを削除して表示する
document.getElementById("app")?.classList.remove("preload-hidden");
