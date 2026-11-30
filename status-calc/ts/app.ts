/**
 * @file app.ts
 * @description UIの状態制御
 */

import { createApp, ref, computed, watch } from "vue";
import * as CONSTANTS from "./constants";
import * as FRUITS from "./fruits";
import * as SPOTS from "./spots";
import * as Logic from "./logic";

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

    const categorySelectionSummary = computed<string>(() => {
      const total = selectableFruitCategories.length;
      const count = selectedCategories.value.length;
      if (count === total) return "すべて選択中";
      if (count === 0) return "未選択";
      return `${count} / ${total} 種類選択中`;
    });

    const rawResults = ref<Logic.FruitCombinationResult[]>([]);
    const isCalculating = ref<boolean>(false);
    const hasSearched = ref<boolean>(false);
    const errorMessage = ref<string | null>(null);

    const isExportingImage = ref<boolean>(false);
    const imageExportError = ref<string | null>(null);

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

    // 整数系キーダウンガード（タイピング時、通常の数字や制御キーのみ許容）
    const handleIntegerKeydown = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
      if (!/^[0-9]$/.test(e.key)) {
        e.preventDefault();
      }
    };

    // 小数系キーダウンガード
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
      if (cleaned.length > 4) cleaned = cleaned.slice(0, 4);
      if (cleaned !== "") {
        const num = parseInt(cleaned, 10);
        if (num > 1000) cleaned = "1000";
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

    const executeSearch = (): void => {
      if (isCalculating.value || hasValidationError.value) return;
      isCalculating.value = true;
      errorMessage.value = null;
      imageExportError.value = null;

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

    const imageExportRows = computed<Logic.FruitCombinationResult[]>(() => {
      return sortedResults.value.slice(0, CONSTANTS.IMAGE_EXPORT_FIXED_LIMIT);
    });

    const imageExportRangeText = computed<string>(() => {
      const count = imageExportRows.value.length;
      if (count === 0) return "0件";
      return `上位1〜${count.toLocaleString()}件`;
    });

    const displayRangeText = computed<string>(() => {
      if (totalCount.value === 0) return "0件";
      const start = (currentPage.value - 1) * pageSize.value + 1;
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

    const formatRangeText = (
      minVal: string,
      maxVal: string,
      unit = "",
    ): string => {
      const hasMin = minVal.trim() !== "";
      const hasMax = maxVal.trim() !== "";
      if (!hasMin && !hasMax) return "指定なし";
      const minStr = hasMin ? `${minVal}${unit}` : "下限なし";
      const maxStr = hasMax ? `${maxVal}${unit}` : "上限なし";
      return `${minStr} 〜 ${maxStr}`;
    };

    const getSortLabelText = (): string => {
      const keyLabelMap: Record<SortKey, string> = {
        fruitCount: "実の個数",
        finalHp: "HP",
        finalAtk: "攻撃力",
        finalSpd: "スピード",
      };
      const dirLabel = sortOrder.value === "asc" ? "昇順" : "降順";
      return `${keyLabelMap[sortKey.value]}（${dirLabel}）`;
    };

    const wrapCanvasText = (
      ctx: CanvasRenderingContext2D,
      text: string,
      maxWidth: number,
    ): string[] => {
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
    };

    const drawRoundedRect = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
    ): void => {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    };

    const buildConditionSummaryLines = (): {
      label: string;
      value: string;
    }[] => {
      const baseHp = baseHpInput.value.trim() || "0";
      const baseAtk = baseAtkInput.value.trim() || "0";
      const baseSpd = baseSpdInput.value.trim() || "0";
      const useCount = useCountInput.value.trim() || "0";
      const gradesText =
        selectedGrades.value.length > 0
          ? selectedGrades.value.join(" / ")
          : "未選択";

      let catsText = "すべて選択中";
      if (selectedCategories.value.length === 0) {
        catsText = "未選択";
      } else if (
        selectedCategories.value.length !== selectableFruitCategories.length
      ) {
        catsText = `${selectedCategories.value.length}/${selectableFruitCategories.length}種類（${selectedCategories.value.join("、")}）`;
      }

      return [
        {
          label: "基礎ステータス",
          value: `HP ${baseHp} / 攻撃 ${baseAtk} / スピード ${baseSpd}`,
        },
        {
          label: "HP許容範囲",
          value: formatRangeText(hpMinInput.value, hpMaxInput.value),
        },
        {
          label: "攻撃許容範囲",
          value: formatRangeText(atkMinInput.value, atkMaxInput.value),
        },
        {
          label: "スピード許容範囲",
          value: formatRangeText(spdMinInput.value, spdMaxInput.value),
        },
        {
          label: "モンスポット",
          value: selectedSpot.value.label,
        },
        {
          label: "使用回数",
          value: `${useCount}回`,
        },
        {
          label: "実の上限数",
          value: `最大${maxSlots.value}個`,
        },
        {
          label: "実の等級",
          value: gradesText,
        },
        {
          label: "実の種類",
          value: catsText,
        },
      ];
    };

    const exportResultImage = (): void => {
      if (
        isExportingImage.value ||
        !hasSearched.value ||
        totalCount.value === 0
      ) {
        return;
      }

      isExportingImage.value = true;
      imageExportError.value = null;

      try {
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

        const rowsToDraw = imageExportRows.value;
        const exportRangeLabel = imageExportRangeText.value;
        const conditionItems = buildConditionSummaryLines();

        const condLabelColWidth = 150;
        const condValueMaxWidth = innerWidth - condLabelColWidth - 28;
        ctx.font = `500 13px ${fontFamily}`;

        const measuredConditions = conditionItems.map((item) => {
          const lines = wrapCanvasText(ctx, item.value, condValueMaxWidth);
          const rowHeight = Math.max(24, lines.length * 19 + 8);
          return { ...item, lines, rowHeight };
        });

        const condBoxHeight =
          44 + measuredConditions.reduce((acc, c) => acc + c.rowHeight, 0) + 14;

        const fruitColX = padding + 76;
        const fruitColWidth = 376;
        const hpColRight = padding + 576;
        const atkColRight = padding + 716;
        const spdColRight = width - padding - 16;

        ctx.font = `500 13px ${fontFamily}`;
        const measuredRows = rowsToDraw.map((row) => {
          const fruitSummary =
            row.fruits.length === 0
              ? "わくわくの実なし（モンスポット・使用回数のみ）"
              : row.fruits.map((f) => f.name).join(" / ");
          const fruitLines = wrapCanvasText(ctx, fruitSummary, fruitColWidth);
          const rowHeight = Math.max(54, fruitLines.length * 19 + 22);
          return { row, fruitSummary, fruitLines, rowHeight };
        });

        const tableHeaderHeight = 36;
        const rowsHeight = measuredRows.reduce(
          (acc, r) => acc + r.rowHeight,
          0,
        );
        const resultBoxHeight = 66 + tableHeaderHeight + rowsHeight + 14;
        const footerHeight = 28;
        const totalHeight =
          padding +
          44 +
          16 +
          condBoxHeight +
          18 +
          resultBoxHeight +
          footerHeight;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = width * dpr;
        canvas.height = totalHeight * dpr;
        ctx.scale(dpr, dpr);

        // 背景
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, width, totalHeight);

        // タイトルヘッダー
        let cursorY = padding;
        ctx.fillStyle = "#fbbf24";
        ctx.font = `bold 22px ${fontFamily}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText("わくわくの実 ステータス計算結果", padding, cursorY);

        cursorY += 44;

        // 検索条件カード
        drawRoundedRect(ctx, padding, cursorY, innerWidth, condBoxHeight, 12);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "#334155";
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = "#fcd34d";
        ctx.font = `bold 15px ${fontFamily}`;
        ctx.fillText("検索条件", padding + 16, cursorY + 13);

        let condY = cursorY + 42;
        measuredConditions.forEach((item, idx) => {
          if (idx > 0) {
            ctx.strokeStyle = "rgba(51, 65, 85, 0.55)";
            ctx.beginPath();
            ctx.moveTo(padding + 16, condY - 2);
            ctx.lineTo(width - padding - 16, condY - 2);
            ctx.stroke();
          }

          ctx.fillStyle = "#94a3b8";
          ctx.font = `500 12.5px ${fontFamily}`;
          ctx.fillText(item.label, padding + 16, condY + 4);

          ctx.fillStyle = "#e2e8f0";
          ctx.font = `500 13px ${fontFamily}`;
          item.lines.forEach((line, lIdx) => {
            ctx.fillText(
              line,
              padding + 16 + condLabelColWidth,
              condY + 3 + lIdx * 19,
            );
          });

          condY += item.rowHeight;
        });

        cursorY += condBoxHeight + 18;

        // 検索結果カード
        drawRoundedRect(ctx, padding, cursorY, innerWidth, resultBoxHeight, 12);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.stroke();

        ctx.fillStyle = "#fcd34d";
        ctx.font = `bold 15px ${fontFamily}`;
        ctx.textAlign = "left";
        ctx.fillText(
          `検索結果（全 ${totalCount.value.toLocaleString()} 件中 ${exportRangeLabel}）`,
          padding + 16,
          cursorY + 13,
        );

        ctx.fillStyle = "#94a3b8";
        ctx.font = `12px ${fontFamily}`;
        ctx.textAlign = "right";
        ctx.fillText(
          `並び替え : ${getSortLabelText()}`,
          width - padding - 16,
          cursorY + 15,
        );

        const tableTopY = cursorY + 42;
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(
          padding + 12,
          tableTopY,
          innerWidth - 24,
          tableHeaderHeight,
        );

        ctx.fillStyle = "#94a3b8";
        ctx.font = `600 12px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.fillText("個数", padding + 42, tableTopY + 11);

        ctx.textAlign = "left";
        ctx.fillText("わくわくの実の組み合わせ", fruitColX, tableTopY + 11);

        ctx.textAlign = "right";
        ctx.fillText("HP (+加命)", hpColRight, tableTopY + 11);
        ctx.fillText("攻撃力 (+加撃)", atkColRight, tableTopY + 11);
        ctx.fillText("スピード (+加速)", spdColRight, tableTopY + 11);

        let rowY = tableTopY + tableHeaderHeight;
        measuredRows.forEach(({ row, fruitLines, rowHeight }, idx) => {
          if (idx % 2 === 1) {
            ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
            ctx.fillRect(padding + 12, rowY, innerWidth - 24, rowHeight);
          }

          ctx.strokeStyle = "rgba(71, 85, 105, 0.45)";
          ctx.beginPath();
          ctx.moveTo(padding + 12, rowY + rowHeight);
          ctx.lineTo(width - padding - 12, rowY + rowHeight);
          ctx.stroke();

          ctx.fillStyle = "#cbd5e1";
          ctx.font = `13px ${monoFont}`;
          ctx.textAlign = "center";
          ctx.fillText(`${row.fruitCount}個`, padding + 42, rowY + 12);

          ctx.textAlign = "left";
          if (row.fruits.length === 0) {
            ctx.fillStyle = "#94a3b8";
            ctx.font = `italic 12px ${fontFamily}`;
            ctx.fillText(fruitLines[0], fruitColX, rowY + 13);
          } else {
            ctx.fillStyle = "#f1f5f9";
            ctx.font = `13px ${fontFamily}`;
            fruitLines.forEach((line, lIdx) => {
              ctx.fillText(line, fruitColX, rowY + 11 + lIdx * 19);
            });
          }

          ctx.textAlign = "right";
          // HP
          ctx.fillStyle = "#fcd34d";
          ctx.font = `bold 13.5px ${monoFont}`;
          ctx.fillText(row.finalHp.toLocaleString(), hpColRight, rowY + 10);
          ctx.fillStyle = "#2dd4bf";
          ctx.font = `11px ${monoFont}`;
          ctx.fillText(
            `+${row.totalHpBonus.toLocaleString()}`,
            hpColRight,
            rowY + 29,
          );

          // ATK
          ctx.fillStyle = "#fcd34d";
          ctx.font = `bold 13.5px ${monoFont}`;
          ctx.fillText(row.finalAtk.toLocaleString(), atkColRight, rowY + 10);
          ctx.fillStyle = "#fb7185";
          ctx.font = `11px ${monoFont}`;
          ctx.fillText(
            `+${row.totalAtkBonus.toLocaleString()}`,
            atkColRight,
            rowY + 29,
          );

          // SPD
          ctx.fillStyle = "#fcd34d";
          ctx.font = `bold 13.5px ${monoFont}`;
          ctx.fillText(row.finalSpd.toFixed(2), spdColRight, rowY + 10);
          ctx.fillStyle = "#38bdf8";
          ctx.font = `11px ${monoFont}`;
          ctx.fillText(
            `+${row.totalSpdBonus.toFixed(2)}`,
            spdColRight,
            rowY + 29,
          );

          rowY += rowHeight;
        });

        // フッター
        ctx.fillStyle = "#64748b";
        ctx.font = `11px ${monoFont}`;
        ctx.textAlign = "right";
        ctx.fillText(
          `Generated: ${new Date().toLocaleString("ja-JP")}`,
          width - padding,
          totalHeight - 20,
        );

        const dataUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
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
        link.download = `status-calc-${ts}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
        console.error("画像出力エラー:", err);
        imageExportError.value = "画像の生成・保存に失敗しました。";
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
