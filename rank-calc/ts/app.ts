/**
 * @file app.ts
 * @description UIの状態制御
 */

import { createApp, ref, computed, onMounted, nextTick } from "vue";
import * as CONSTANTS from "./constants";
import * as Logic from "./logic";
import { exportRankResultImage, ExportRankSummaryInput } from "./image-export";

import textRankTable from "../csv/rank_table_1_999.csv?raw";
import textStepTable from "../csv/rank_step_table.csv?raw";

interface RankStepRow {
  minRank: number | "";
  maxRank: number | "";
  expPerRank: number | "";
  inputMaxRankDisplay: string;
  inputExpDisplay: string;
}

interface VisibleRankStep {
  itemRef: RankStepRow;
  originalIndex: number;
  isLast: boolean;
  isCustomRow: boolean;
}

type InputMode = "rank" | "exp";
type LastRowPattern = "normal" | "onlyMaxEmpty" | "onlyExpEmpty" | "bothEmpty";

createApp({
  setup() {
    const maxRank = CONSTANTS.MAX_RANK;
    const maxExp = ref<number>(CONSTANTS.FALLBACK_MAX_EXP);
    const maxStepExp = CONSTANTS.MAX_STEP_EXP;
    const maxCustomMultiplier = CONSTANTS.MAX_CUSTOM_MULTIPLIER;
    const maxCustomIntDigits = CONSTANTS.MAX_CUSTOM_INT_DIGITS;
    const maxCustomDecDigits = CONSTANTS.MAX_CUSTOM_DEC_DIGITS;
    const maxBaseExp = CONSTANTS.MAX_BASE_EXP;
    const maxClearSec = CONSTANTS.MAX_CLEAR_SEC;
    const warningDailyTimeExceededTitle =
      CONSTANTS.WARNING_DAILY_TIME_EXCEEDED_TITLE;
    const warningDailyTimeExceededBody =
      CONSTANTS.WARNING_DAILY_TIME_EXCEEDED_BODY;

    const wakuwakuOptions = CONSTANTS.WAKUWAKU_OPTIONS;
    const spotOptions = CONSTANTS.SPOT_OPTIONS;
    const eventOptions = CONSTANTS.EVENT_OPTIONS;
    const expUpMonsterOptions = CONSTANTS.EXP_UP_MONSTER_OPTIONS;
    const luckBonusOptions = CONSTANTS.LUCK_BONUS_OPTIONS;
    const multiOptions = CONSTANTS.MULTI_OPTIONS;
    const questPresets = CONSTANTS.QUEST_PRESETS;

    const currentRank = ref<string>("");
    const targetRank = ref<string>("");
    const currentExpInput = ref<string>("");
    const targetExpInput = ref<string>("");

    // 日付スケジュール用
    const getTodayString = (): string => {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    const fromDate = ref<string>(getTodayString());
    const toDate = ref<string>(getTodayString());

    const isLoaded = ref<boolean>(false);
    const lastStepExp = ref<number>(0);
    const lastStepMinRank = ref<number>(CONSTANTS.DEFAULT_THRESHOLD_RANK);

    const defaultStepTableText = ref<string>("");
    const allRankSteps = ref<RankStepRow[]>([]);
    const tableVersion = ref<number>(0);
    const mobileRankStepList = ref<HTMLElement | null>(null);

    const formatNumber = (val: string | number | null | undefined): string => {
      if (val === "" || val === null || val === undefined) return "";
      const cleaned = String(val).replace(/[^0-9]/g, "");
      if (cleaned === "") return "";
      const num = parseInt(cleaned, 10);
      if (isNaN(num)) return "";
      return num.toLocaleString();
    };

    const formatPlainNumber = (
      val: string | number | null | undefined,
    ): string => {
      if (val === "" || val === null || val === undefined) return "";
      const cleaned = String(val).replace(/[^0-9]/g, "");
      if (cleaned === "") return "";
      const num = parseInt(cleaned, 10);
      if (isNaN(num)) return "";
      return String(num);
    };

    onMounted(() => {
      try {
        defaultStepTableText.value = textStepTable;

        Logic.initRankTableFromCSV(textRankTable);
        Logic.initRankStepTableFromCSV(textStepTable);

        const loadedSteps: RankStepRow[] = Logic.getFullRankStepTable().map(
          (item) => ({
            minRank: item.minRank,
            maxRank: item.maxRank === null ? "" : item.maxRank,
            expPerRank: item.expPerRank === 0 ? "" : item.expPerRank,
            inputMaxRankDisplay:
              item.maxRank !== null && item.maxRank !== undefined
                ? formatPlainNumber(item.maxRank)
                : "",
            inputExpDisplay:
              item.expPerRank !== null && item.expPerRank !== undefined
                ? formatNumber(item.expPerRank)
                : "",
          }),
        );

        allRankSteps.value = JSON.parse(JSON.stringify(loadedSteps));

        isLoaded.value = true;
        updateStepInfo();
        nextTick(() => {
          if (mobileRankStepList.value) {
            mobileRankStepList.value.scrollTop =
              mobileRankStepList.value.scrollHeight;
          }
        });
      } catch (e) {
        console.warn("CSVの初期化に失敗しました:", e);
      }
    });

    const visibleRankSteps = computed<VisibleRankStep[]>(() => {
      const steps = allRankSteps.value;
      const len = steps.length;
      const initialCsvCount = Logic.getInitialCsvStepCount();

      const csvRows = steps.slice(0, Math.min(initialCsvCount, len));
      const customRows =
        len > initialCsvCount ? steps.slice(initialCsvCount) : [];

      const csvStartIndex = Math.max(0, csvRows.length - 3);
      const visibleCsvRows = csvRows.slice(csvStartIndex);

      const result: VisibleRankStep[] = [];

      visibleCsvRows.forEach((item, idx) => {
        const originalIndex = csvStartIndex + idx;
        const isLast = originalIndex === len - 1;
        result.push({
          itemRef: item,
          originalIndex,
          isLast,
          isCustomRow: false,
        });
      });

      customRows.forEach((item, idx) => {
        const originalIndex = initialCsvCount + idx;
        const isLast = originalIndex === len - 1;
        result.push({
          itemRef: item,
          originalIndex,
          isLast,
          isCustomRow: true,
        });
      });

      return result;
    });

    const lastRowPattern = computed<LastRowPattern>(() => {
      tableVersion.value;
      const steps = allRankSteps.value;
      if (steps.length === 0) return "normal";
      const lastRow = steps[steps.length - 1];
      const maxVal = lastRow.maxRank;
      const expVal = lastRow.expPerRank;

      const isMaxEmpty =
        maxVal === "" ||
        maxVal === null ||
        maxVal === undefined ||
        (typeof maxVal === "number" && isNaN(maxVal));

      const isExpEmpty =
        expVal === "" ||
        expVal === null ||
        expVal === undefined ||
        (typeof expVal === "number" && isNaN(expVal));

      if (isMaxEmpty && isExpEmpty) return "bothEmpty";
      if (isMaxEmpty && !isExpEmpty) return "onlyMaxEmpty";
      if (!isMaxEmpty && isExpEmpty) return "onlyExpEmpty";
      return "normal";
    });

    const isAddRowBlocked = computed<boolean>(() => {
      return lastRowPattern.value !== "normal";
    });

    const fallbackEffectiveExp = computed<number>(() => {
      tableVersion.value;
      const steps = allRankSteps.value;
      if (steps.length === 0) return lastStepExp.value;

      let prevExp = 0;
      let lastValidExp = 0;

      for (const row of steps) {
        const raw =
          row.expPerRank === "" ||
          row.expPerRank === null ||
          row.expPerRank === undefined ||
          isNaN(Number(row.expPerRank))
            ? null
            : parseInt(String(row.expPerRank), 10);

        const effective = raw === null || raw <= 0 ? prevExp : raw;
        if (raw !== null && raw > 0) {
          prevExp = raw;
        }
        lastValidExp = effective;
      }

      return lastValidExp;
    });

    const fallbackStartRank = computed<number>(() => {
      tableVersion.value;
      const steps = allRankSteps.value;
      if (steps.length === 0) return lastStepMinRank.value;

      let prevExp = 0;
      const resolved = steps.map((row) => {
        const raw =
          row.expPerRank === "" ||
          row.expPerRank === null ||
          row.expPerRank === undefined ||
          isNaN(Number(row.expPerRank))
            ? null
            : parseInt(String(row.expPerRank), 10);

        const effectiveExp = raw === null || raw <= 0 ? prevExp : raw;
        if (raw !== null && raw > 0) {
          prevExp = raw;
        }

        const minRank =
          row.minRank !== "" &&
          row.minRank !== null &&
          row.minRank !== undefined &&
          !isNaN(Number(row.minRank))
            ? parseInt(String(row.minRank), 10)
            : null;

        return { minRank, effectiveExp };
      });

      const targetExp = resolved[resolved.length - 1].effectiveExp;

      let startIdx = resolved.length - 1;
      while (
        startIdx > 0 &&
        resolved[startIdx - 1].effectiveExp === targetExp
      ) {
        startIdx--;
      }

      return resolved[startIdx].minRank ?? CONSTANTS.DEFAULT_THRESHOLD_RANK;
    });

    const getEffectiveRank = (
      val: string | number | null | undefined,
    ): number => {
      if (val === "" || val === null || val === undefined) return 1;
      const num = parseInt(String(val).replace(/[^0-9]/g, ""), 10);
      return isNaN(num) || num < 1 ? 1 : num;
    };

    const getEffectiveExp = (
      val: string | number | null | undefined,
    ): number => {
      if (val === "" || val === null || val === undefined) return 0;
      const num = parseInt(String(val).replace(/[^0-9]/g, ""), 10);
      return isNaN(num) || num < 0 ? 0 : num;
    };

    const updateStepInfo = (): void => {
      tableVersion.value++;
      lastStepExp.value = Logic.getLastStepExp();
      lastStepMinRank.value = Logic.getLastStepMinRank();
      const maxRankExp = Logic.calculateExpFromRank1(maxRank);
      if (maxRankExp > 0) {
        maxExp.value = maxRankExp;
      }

      if (currentExpInput.value !== "") {
        const exp = getEffectiveExp(currentExpInput.value);
        let calculatedRank = Logic.calculateRankFromExp(exp);
        if (calculatedRank > maxRank) calculatedRank = maxRank;
        currentRank.value = calculatedRank.toString();
      } else if (currentRank.value !== "") {
        const r = getEffectiveRank(currentRank.value);
        currentExpInput.value = formatNumber(Logic.calculateExpFromRank1(r));
      }

      if (targetExpInput.value !== "") {
        const exp = getEffectiveExp(targetExpInput.value);
        let calculatedRank = Logic.calculateRankFromExp(exp);
        if (calculatedRank > maxRank) calculatedRank = maxRank;
        targetRank.value = calculatedRank.toString();
      } else if (targetRank.value !== "") {
        const r = getEffectiveRank(targetRank.value);
        targetExpInput.value = formatNumber(Logic.calculateExpFromRank1(r));
      }
    };

    const sanitizePositiveInt = (
      val: string | number | null | undefined,
      maxVal: number | null = null,
    ): number | "" => {
      if (val === "" || val === null || val === undefined || isNaN(Number(val)))
        return "";
      let cleaned = String(val).replace(/[^0-9]/g, "");
      if (cleaned === "") return "";
      cleaned = cleaned.replace(/^0+/, "");
      if (cleaned === "") cleaned = "0";
      let num = parseInt(cleaned, 10);
      if (isNaN(num)) return "";
      if (num < 0) num = 0;
      if (maxVal !== null && num > maxVal) num = maxVal;
      return num;
    };

    const validateAndSanitizeStepRow = (row: RankStepRow): void => {
      if (
        row.minRank !== "" &&
        row.minRank !== null &&
        row.minRank !== undefined
      ) {
        row.minRank = sanitizePositiveInt(row.minRank, maxRank);
      }
      if (
        row.maxRank !== "" &&
        row.maxRank !== null &&
        row.maxRank !== undefined
      ) {
        row.maxRank = sanitizePositiveInt(row.maxRank, maxRank);
      }
      if (
        row.expPerRank !== "" &&
        row.expPerRank !== null &&
        row.expPerRank !== undefined
      ) {
        row.expPerRank = sanitizePositiveInt(row.expPerRank, maxStepExp);
      }
    };

    const handleStepMaxRankFocus = (row: VisibleRankStep): void => {
      if (
        row.itemRef.maxRank !== "" &&
        row.itemRef.maxRank !== null &&
        row.itemRef.maxRank !== undefined
      ) {
        row.itemRef.inputMaxRankDisplay = String(row.itemRef.maxRank).replace(
          /[^0-9]/g,
          "",
        );
      } else {
        row.itemRef.inputMaxRankDisplay = "";
      }
    };

    const handleStepMaxRankInput = (row: VisibleRankStep, e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;
      let raw = target.value.replace(/[^0-9]/g, "");
      const maxRankInputLength = String(maxRank).length + 1;
      if (raw.length > maxRankInputLength) {
        raw = raw.slice(0, maxRankInputLength);
      }
      if (raw.length > 1) {
        raw = raw.replace(/^0+/, "");
        if (raw === "") raw = "0";
      }

      if (raw === "") {
        row.itemRef.maxRank = "";
        row.itemRef.inputMaxRankDisplay = "";
        target.value = "";
      } else {
        let numVal = Number(raw);
        if (numVal > maxRank) {
          numVal = maxRank;
          raw = String(maxRank);
        }
        row.itemRef.maxRank = numVal;
        row.itemRef.inputMaxRankDisplay = raw;
        target.value = raw;
      }
      updateRankSteps();
    };

    const validateStepMaxRankBlur = (row: VisibleRankStep): void => {
      if (
        row.itemRef.maxRank === "" ||
        row.itemRef.maxRank === null ||
        row.itemRef.maxRank === undefined ||
        isNaN(Number(row.itemRef.maxRank))
      ) {
        row.itemRef.maxRank = "";
        row.itemRef.inputMaxRankDisplay = "";
      } else {
        row.itemRef.maxRank = sanitizePositiveInt(row.itemRef.maxRank, maxRank);
        if (
          row.itemRef.minRank !== "" &&
          row.itemRef.minRank !== null &&
          !isNaN(Number(row.itemRef.minRank)) &&
          typeof row.itemRef.maxRank === "number" &&
          row.itemRef.maxRank < Number(row.itemRef.minRank)
        ) {
          row.itemRef.maxRank = Number(row.itemRef.minRank);
        }
        row.itemRef.inputMaxRankDisplay = formatPlainNumber(
          row.itemRef.maxRank,
        );
      }
      updateRankSteps();
    };

    const handleStepExpFocus = (row: VisibleRankStep): void => {
      if (
        row.itemRef.expPerRank !== "" &&
        row.itemRef.expPerRank !== null &&
        row.itemRef.expPerRank !== undefined
      ) {
        row.itemRef.inputExpDisplay = String(row.itemRef.expPerRank).replace(
          /[^0-9]/g,
          "",
        );
      } else {
        row.itemRef.inputExpDisplay = "";
      }
    };

    const handleStepExpInput = (row: VisibleRankStep, e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;
      let raw = target.value.replace(/[^0-9]/g, "");
      const limitDigits = String(maxStepExp).length + 2;
      if (raw.length > limitDigits) {
        raw = raw.slice(0, limitDigits);
      }
      if (raw.length > 1) {
        raw = raw.replace(/^0+/, "");
        if (raw === "") raw = "0";
      }

      if (raw === "") {
        row.itemRef.expPerRank = "";
        row.itemRef.inputExpDisplay = "";
        target.value = "";
      } else {
        let numVal = Number(raw);
        if (numVal > maxStepExp) {
          numVal = maxStepExp;
          raw = String(maxStepExp);
        }
        row.itemRef.expPerRank = numVal;
        row.itemRef.inputExpDisplay = raw;
        target.value = raw;
      }
      updateRankSteps();
    };

    const handleStepExpBlur = (row: VisibleRankStep): void => {
      if (
        row.itemRef.expPerRank !== "" &&
        row.itemRef.expPerRank !== null &&
        row.itemRef.expPerRank !== undefined
      ) {
        row.itemRef.inputExpDisplay = formatNumber(row.itemRef.expPerRank);
      } else {
        row.itemRef.inputExpDisplay = "";
      }
      updateRankSteps();
    };

    const updateRankSteps = (): void => {
      allRankSteps.value.forEach((row, idx) => {
        if (idx > 0) {
          const prevRow = allRankSteps.value[idx - 1];
          if (
            prevRow.maxRank !== "" &&
            prevRow.maxRank !== null &&
            !isNaN(Number(prevRow.maxRank))
          ) {
            row.minRank = Math.min(
              parseInt(String(prevRow.maxRank), 10) + 1,
              maxRank,
            );
          } else {
            row.minRank = "";
          }
        }
        validateAndSanitizeStepRow(row);
      });
      Logic.setFullRankStepTable(allRankSteps.value);
      updateStepInfo();
    };

    const scrollStepContainersToBottom = (): void => {
      const containers = document.querySelectorAll(".overflow-y-auto");
      containers.forEach((container) => {
        container.scrollTop = container.scrollHeight;
      });
    };

    const addRankStepRow = (): void => {
      if (isAddRowBlocked.value) {
        nextTick(() => {
          scrollStepContainersToBottom();
        });
        return;
      }

      let newMinRank: number | "" = CONSTANTS.DEFAULT_THRESHOLD_RANK;
      if (allRankSteps.value.length > 0) {
        const lastRow = allRankSteps.value[allRankSteps.value.length - 1];
        if (
          lastRow.maxRank !== "" &&
          lastRow.maxRank !== null &&
          !isNaN(Number(lastRow.maxRank))
        ) {
          newMinRank = Math.min(
            parseInt(String(lastRow.maxRank), 10) + 1,
            maxRank,
          );
        } else {
          newMinRank = "";
        }
      }

      allRankSteps.value.push({
        minRank: newMinRank,
        maxRank: "",
        expPerRank: "",
        inputMaxRankDisplay: "",
        inputExpDisplay: "",
      });
      updateRankSteps();

      nextTick(() => {
        scrollStepContainersToBottom();

        const maxRankInputs = document.querySelectorAll(
          'input[placeholder="未入力"]',
        );
        if (maxRankInputs.length >= 2) {
          const targetInput = maxRankInputs[
            maxRankInputs.length - 2
          ] as HTMLInputElement;
          if (targetInput) {
            targetInput.focus();
          }
        }
      });
    };

    const removeRankStepRow = (originalIndex: number): void => {
      const initialCsvCount = Logic.getInitialCsvStepCount();
      if (originalIndex < initialCsvCount) return;
      allRankSteps.value.splice(originalIndex, 1);
      updateRankSteps();
    };

    const resetRankSteps = (): void => {
      Logic.initRankStepTableFromCSV(defaultStepTableText.value);
      const loadedSteps: RankStepRow[] = Logic.getFullRankStepTable().map(
        (item) => ({
          minRank: item.minRank,
          maxRank: item.maxRank === null ? "" : item.maxRank,
          expPerRank: item.expPerRank === 0 ? "" : item.expPerRank,
          inputMaxRankDisplay:
            item.maxRank !== null && item.maxRank !== undefined
              ? formatPlainNumber(item.maxRank)
              : "",
          inputExpDisplay:
            item.expPerRank !== null && item.expPerRank !== undefined
              ? formatNumber(item.expPerRank)
              : "",
        }),
      );
      allRankSteps.value = JSON.parse(JSON.stringify(loadedSteps));

      if (currentExpInput.value !== "") {
        currentExpInput.value = formatNumber(currentExpInput.value);
      }
      if (targetExpInput.value !== "") {
        targetExpInput.value = formatNumber(targetExpInput.value);
      }

      updateStepInfo();

      nextTick(() => {
        scrollStepContainersToBottom();
      });
    };

    const parseNaturalRank = (val: string): string => {
      let cleaned = String(val).replace(/[^0-9]/g, "");
      const maxRankInputLength = String(maxRank).length + 1;
      if (cleaned.length > maxRankInputLength) {
        cleaned = cleaned.slice(0, maxRankInputLength);
      }
      cleaned = cleaned.replace(/^0+/, "");
      if (cleaned === "") return "";
      let num = parseInt(cleaned, 10);
      if (num > maxRank) num = maxRank;
      return String(num);
    };

    const parseExpInput = (val: string): string => {
      let cleaned = String(val).replace(/[^0-9]/g, "");
      const limitDigits = String(maxExp.value).length + 2;
      if (cleaned.length > limitDigits) {
        cleaned = cleaned.slice(0, limitDigits);
      }
      if (cleaned.length > 1) {
        cleaned = cleaned.replace(/^0+/, "");
        if (cleaned === "") cleaned = "0";
      }
      if (cleaned === "") return "";
      let num = parseInt(cleaned, 10);
      if (num > maxExp.value) num = maxExp.value;
      return String(num);
    };

    const handleCurrentRankInput = (e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;

      currentRank.value = parseNaturalRank(target.value);
      target.value = currentRank.value;
      if (currentRank.value === "") {
        currentExpInput.value = "";
      } else if (isLoaded.value) {
        const r = getEffectiveRank(currentRank.value);
        currentExpInput.value = formatNumber(Logic.calculateExpFromRank1(r));
      }
    };

    const handleCurrentExpFocus = (): void => {
      if (currentExpInput.value !== "") {
        currentExpInput.value = currentExpInput.value.replace(/[^0-9]/g, "");
      }
    };

    const handleCurrentExpInput = (e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;

      const raw = target.value.replace(/[^0-9]/g, "");
      currentExpInput.value = parseExpInput(raw);
      target.value = currentExpInput.value;
      if (currentExpInput.value === "") {
        currentRank.value = "";
      } else if (isLoaded.value) {
        const exp = getEffectiveExp(currentExpInput.value);
        let calculatedRank = Logic.calculateRankFromExp(exp);
        if (calculatedRank > maxRank) {
          calculatedRank = maxRank;
        }
        currentRank.value = calculatedRank.toString();
      }
    };

    const validateCurrentRank = (): void => {
      if (currentRank.value !== "") {
        currentRank.value = parseNaturalRank(currentRank.value);
        if (currentRank.value !== "" && targetRank.value !== "") {
          const currNum = parseInt(currentRank.value, 10);
          const tgtNum = parseInt(targetRank.value, 10);
          if (currNum > tgtNum) {
            currentRank.value = String(tgtNum);
            if (isLoaded.value) {
              currentExpInput.value = formatNumber(
                Logic.calculateExpFromRank1(tgtNum),
              );
            }
          }
        }
        if (currentExpInput.value !== "") {
          currentExpInput.value = formatNumber(currentExpInput.value);
        }
      } else {
        currentExpInput.value = "";
      }
    };

    const validateCurrentExp = (): void => {
      if (currentExpInput.value !== "") {
        const parsed = parseExpInput(currentExpInput.value);
        currentExpInput.value = parsed;
        if (currentExpInput.value !== "" && targetExpInput.value !== "") {
          const currNum = getEffectiveExp(currentExpInput.value);
          const tgtNum = getEffectiveExp(targetExpInput.value);
          if (currNum > tgtNum) {
            currentExpInput.value = formatNumber(tgtNum);
            if (isLoaded.value) {
              currentRank.value = Logic.calculateRankFromExp(tgtNum).toString();
            }
          }
        }
        if (currentExpInput.value !== "") {
          currentExpInput.value = formatNumber(currentExpInput.value);
        }
      } else {
        currentRank.value = "";
        currentExpInput.value = "";
      }
    };

    const handleTargetRankInput = (e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;

      targetRank.value = parseNaturalRank(target.value);
      target.value = targetRank.value;
      if (targetRank.value === "") {
        targetExpInput.value = "";
      } else if (isLoaded.value) {
        const r = getEffectiveRank(targetRank.value);
        targetExpInput.value = formatNumber(Logic.calculateExpFromRank1(r));
      }
    };

    const handleTargetExpFocus = (): void => {
      if (targetExpInput.value !== "") {
        targetExpInput.value = targetExpInput.value.replace(/[^0-9]/g, "");
      }
    };

    const handleTargetExpInput = (e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;

      const raw = target.value.replace(/[^0-9]/g, "");
      targetExpInput.value = parseExpInput(raw);
      target.value = targetExpInput.value;
      if (targetExpInput.value === "") {
        targetRank.value = "";
      } else if (isLoaded.value) {
        const exp = getEffectiveExp(targetExpInput.value);
        let calculatedRank = Logic.calculateRankFromExp(exp);
        if (calculatedRank > maxRank) {
          calculatedRank = maxRank;
        }
        targetRank.value = calculatedRank.toString();
      }
    };

    const validateTargetRank = (): void => {
      if (targetRank.value !== "") {
        targetRank.value = parseNaturalRank(targetRank.value);
        if (currentRank.value !== "" && targetRank.value !== "") {
          const currNum = parseInt(currentRank.value, 10);
          const tgtNum = parseInt(targetRank.value, 10);
          if (tgtNum < currNum) {
            targetRank.value = String(currNum);
            if (isLoaded.value) {
              targetExpInput.value = formatNumber(
                Logic.calculateExpFromRank1(currNum),
              );
            }
          }
        }
        if (targetExpInput.value !== "") {
          targetExpInput.value = formatNumber(targetExpInput.value);
        }
      } else {
        targetExpInput.value = "";
      }
    };

    const validateTargetExp = (): void => {
      if (targetExpInput.value !== "") {
        const parsed = parseExpInput(targetExpInput.value);
        targetExpInput.value = parsed;
        if (currentExpInput.value !== "" && targetExpInput.value !== "") {
          const currNum = getEffectiveExp(currentExpInput.value);
          const tgtNum = getEffectiveExp(targetExpInput.value);
          if (tgtNum < currNum) {
            targetExpInput.value = formatNumber(currNum);
            if (isLoaded.value) {
              targetRank.value = Logic.calculateRankFromExp(currNum).toString();
            }
          }
        }
        if (targetExpInput.value !== "") {
          targetExpInput.value = formatNumber(targetExpInput.value);
        }
      } else {
        targetRank.value = "";
        targetExpInput.value = "";
      }
    };

    const currentExp = computed<number>(() => {
      tableVersion.value;
      if (!isLoaded.value) return 0;
      return getEffectiveExp(currentExpInput.value);
    });

    const targetExp = computed<number>(() => {
      tableVersion.value;
      if (!isLoaded.value) return 0;
      return getEffectiveExp(targetExpInput.value);
    });

    // プログレスバーのパーセンテージを計算 (0% 〜 100%)
    const currentProgressPercent = computed<number>(() => {
      tableVersion.value;
      if (!isLoaded.value || currentRank.value === "") return 0;
      const r = getEffectiveRank(currentRank.value);
      const baseExpOfRank = Logic.calculateExpFromRank1(r);
      const nextExpOfRank = Logic.calculateExpFromRank1(r + 1);
      const needed = nextExpOfRank - baseExpOfRank;
      if (needed <= 0) return 0;
      const current = currentExp.value - baseExpOfRank;
      const percent = (current / needed) * 100;
      return Math.max(0, Math.min(100, percent));
    });

    const targetProgressPercent = computed<number>(() => {
      tableVersion.value;
      if (!isLoaded.value || targetRank.value === "") return 0;
      const r = getEffectiveRank(targetRank.value);
      const baseExpOfRank = Logic.calculateExpFromRank1(r);
      const nextExpOfRank = Logic.calculateExpFromRank1(r + 1);
      const needed = nextExpOfRank - baseExpOfRank;
      if (needed <= 0) return 0;
      const current = targetExp.value - baseExpOfRank;
      const percent = (current / needed) * 100;
      return Math.max(0, Math.min(100, percent));
    });

    const selectedWakuwaku = ref<number>(CONSTANTS.DEFAULT_WAKUWAKU);
    const selectedSpot = ref<number>(CONSTANTS.DEFAULT_SPOT);
    const selectedEvent = ref<number>(CONSTANTS.DEFAULT_EVENT);
    const selectedExpUpMonster = ref<number>(CONSTANTS.DEFAULT_EXP_UP_MONSTER);
    const selectedLuckBonus = ref<number>(CONSTANTS.DEFAULT_LUCK_BONUS);
    const selectedMulti = ref<number>(CONSTANTS.DEFAULT_MULTI);
    const customMultiplier = ref<string>("");

    const handleCustomMultiplierInput = (e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;
      let val = target.value;
      val = val.replace(/[^0-9.]/g, "");

      if (val.startsWith(".")) {
        val = val.replace(/^\.+/, "");
      }

      const parts = val.split(".");
      if (parts.length > 2) {
        val = parts[0] + "." + parts.slice(1).join("");
      }

      const splitVal = val.split(".");
      let integerPart = splitVal[0];
      let decimalPart = splitVal[1];
      if (integerPart.length > maxCustomIntDigits) {
        integerPart = integerPart.slice(0, maxCustomIntDigits);
      }
      if (decimalPart !== undefined) {
        if (decimalPart.length > maxCustomDecDigits) {
          decimalPart = decimalPart.slice(0, maxCustomDecDigits);
        }
        val = `${integerPart}.${decimalPart}`;
      } else if (val.endsWith(".")) {
        val = `${integerPart}.`;
      } else {
        val = integerPart;
      }

      customMultiplier.value = val;
      target.value = val;
    };

    const validateCustomMultiplier = (): void => {
      if (customMultiplier.value === "" || customMultiplier.value === null) {
        return;
      }
      if (customMultiplier.value.startsWith(".")) {
        customMultiplier.value = customMultiplier.value.replace(/^\.+/, "");
      }
      let num = Number(customMultiplier.value);
      if (isNaN(num) || num < 1) {
        customMultiplier.value = "1";
      } else if (num > maxCustomMultiplier) {
        customMultiplier.value = String(maxCustomMultiplier);
      } else {
        if (!customMultiplier.value.endsWith(".")) {
          customMultiplier.value = num.toString();
        }
      }
    };

    const selectedPreset = ref<CONSTANTS.QuestPreset>(questPresets[0]);
    const baseExp = ref<number>(questPresets[0].exp);
    const baseExpInput = ref<string>(formatNumber(questPresets[0].exp));
    const clearSec = ref<number>(CONSTANTS.DEFAULT_CLEAR_SEC);
    const clearSecInput = ref<string>(String(CONSTANTS.DEFAULT_CLEAR_SEC));

    const handleBaseExpFocus = (): void => {
      if (baseExpInput.value !== "") {
        baseExpInput.value = baseExpInput.value.replace(/[^0-9]/g, "");
      }
    };

    const handleBaseExpInput = (e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;
      let raw = target.value.replace(/[^0-9]/g, "");

      const limitDigits = String(maxBaseExp).length + 2;
      if (raw.length > limitDigits) {
        raw = raw.slice(0, limitDigits);
      }

      if (raw.length > 1) {
        raw = raw.replace(/^0+/, "");
        if (raw === "") raw = "0";
      }

      if (raw === "") {
        baseExpInput.value = "";
        baseExp.value = 0;
        target.value = "";
      } else {
        let numVal = Number(raw);
        if (numVal > maxBaseExp) {
          numVal = maxBaseExp;
        }
        baseExp.value = numVal;
        baseExpInput.value = String(numVal);
        target.value = String(numVal);
      }
    };

    const handleBaseExpBlur = (): void => {
      baseExpInput.value = formatNumber(baseExp.value);
    };

    const handleClearSecFocus = (): void => {
      if (clearSecInput.value !== "") {
        clearSecInput.value = clearSecInput.value.replace(/[^0-9]/g, "");
      }
    };

    const handleClearSecInput = (e: Event): void => {
      if ((e as InputEvent).isComposing) return;
      const target = e.target as HTMLInputElement;
      let raw = target.value.replace(/[^0-9]/g, "");

      if (raw.length > 1) {
        raw = raw.replace(/^0+/, "");
        if (raw === "") raw = "0";
      }

      if (raw === "" || isNaN(Number(raw)) || Number(raw) < 0) {
        clearSec.value = 0;
        clearSecInput.value = "";
        target.value = "";
      } else {
        let numVal = Number(raw);
        if (numVal > maxClearSec) {
          numVal = maxClearSec;
          raw = String(maxClearSec);
        }
        clearSec.value = numVal;
        clearSecInput.value = raw;
        target.value = raw;
      }
    };

    const handleClearSecBlur = (): void => {
      if (clearSecInput.value === "" || isNaN(Number(clearSecInput.value))) {
        clearSec.value = 0;
        clearSecInput.value = "0";
      } else {
        let numVal = Number(clearSecInput.value);
        if (numVal > maxClearSec) numVal = maxClearSec;
        clearSec.value = numVal;
        clearSecInput.value = String(numVal);
      }
    };

    const handlePresetChange = (): void => {
      baseExp.value = selectedPreset.value.exp;
      baseExpInput.value = formatNumber(selectedPreset.value.exp);
    };

    const multiplierObj = computed<Logic.Multipliers>(() => {
      return {
        wakuwaku: selectedWakuwaku.value,
        spot: selectedSpot.value,
        event: selectedEvent.value,
        expUpMonster: selectedExpUpMonster.value,
        luckBonus: selectedLuckBonus.value,
        multi: selectedMulti.value,
        custom: customMultiplier.value,
      };
    });

    const baseMultiplier = computed<number>(() => {
      return Logic.calculateBaseMultiplier(multiplierObj.value);
    });

    const totalMultiplier = computed<number>(() => {
      return Logic.calculateTotalMultiplier(multiplierObj.value);
    });

    const runsPerHour = computed<number>(() => {
      return Logic.calculateRunsPerHour(clearSec.value);
    });

    const earnedExpPerRun = computed<number>(() => {
      return Logic.calculateEarnedExpPerRun(baseExp.value, multiplierObj.value);
    });

    const requiredTotalExp = computed<number>(() => {
      tableVersion.value;
      if (!isLoaded.value) return 0;
      return Logic.calculateRequiredTotalExpByValue(
        currentExp.value,
        targetExp.value,
      );
    });

    const totalRuns = computed<number>(() => {
      return Logic.calculateTotalRuns(
        requiredTotalExp.value,
        earnedExpPerRun.value,
      );
    });

    const timeResult = computed<Logic.FormattedTime>(() => {
      return Logic.formatTime(totalRuns.value * clearSec.value);
    });

    // スケジュール計算用 computed
    const isDateEmpty = computed<boolean>(() => {
      return !fromDate.value || !toDate.value;
    });

    const isFromAfterTo = computed<boolean>(() => {
      if (isDateEmpty.value) return false;
      const start = new Date(fromDate.value);
      const end = new Date(toDate.value);
      return start.getTime() > end.getTime();
    });

    const scheduleDaysCount = computed<number>(() => {
      if (isDateEmpty.value) return 1;
      const start = new Date(fromDate.value);
      const end = new Date(toDate.value);
      const diffTime = end.getTime() - start.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return diffDays > 0 ? diffDays : 1;
    });

    const dailyRequiredRuns = computed<number>(() => {
      if (scheduleDaysCount.value <= 0 || totalRuns.value <= 0) return 0;
      return Math.ceil(totalRuns.value / scheduleDaysCount.value);
    });

    const dailyTotalSeconds = computed<number>(() => {
      if (
        scheduleDaysCount.value <= 0 ||
        totalRuns.value <= 0 ||
        clearSec.value <= 0
      ) {
        return 0;
      }
      return (totalRuns.value * clearSec.value) / scheduleDaysCount.value;
    });

    const dailyTimeResult = computed<Logic.FormattedTime>(() => {
      return Logic.formatTime(Math.ceil(dailyTotalSeconds.value));
    });

    const isDailyTimeExceeding24Hours = computed<boolean>(() => {
      return dailyTotalSeconds.value > 86400; // 24 hours in seconds
    });

    const isScheduleOpen = ref<boolean>(false);
    const handleScheduleToggle = (e: Event): void => {
      const details = e.target as HTMLDetailsElement | null;
      if (details) {
        isScheduleOpen.value = details.open;
      }
    };
    const isExportingImage = ref<boolean>(false);
    const isExportSuccess = ref<boolean>(false);
    const imageExportError = ref<string | null>(null);
    let exportSuccessTimer: ReturnType<typeof setTimeout> | null = null;

    const findOptionLabel = (
      options: CONSTANTS.SelectOption[],
      val: number,
    ): string => {
      return options.find((o) => o.value === val)?.label ?? String(val);
    };

    const exportResultImage = async (): Promise<void> => {
      if (isExportingImage.value) return;
      isExportingImage.value = true;
      imageExportError.value = null;

      try {
        const payload: ExportRankSummaryInput = {
          currentRank: currentRank.value,
          currentExp: currentExp.value,
          targetRank: targetRank.value,
          targetExp: targetExp.value,
          fallbackStartRank: fallbackStartRank.value,
          fallbackEffectiveExp: fallbackEffectiveExp.value,
          baseMultiplier: baseMultiplier.value,
          totalMultiplier: totalMultiplier.value,
          wakuwakuLabel: findOptionLabel(
            wakuwakuOptions,
            selectedWakuwaku.value,
          ),
          spotLabel: findOptionLabel(spotOptions, selectedSpot.value),
          eventLabel: findOptionLabel(eventOptions, selectedEvent.value),
          expUpMonsterLabel: findOptionLabel(
            expUpMonsterOptions,
            selectedExpUpMonster.value,
          ),
          luckBonusLabel: findOptionLabel(
            luckBonusOptions,
            selectedLuckBonus.value,
          ),
          multiLabel: findOptionLabel(multiOptions, selectedMulti.value),
          customMultiplier: customMultiplier.value,
          questName: selectedPreset.value.name,
          baseExp: baseExp.value,
          clearSec: clearSec.value,
          runsPerHour: runsPerHour.value,
          requiredTotalExp: requiredTotalExp.value,
          earnedExpPerRun: earnedExpPerRun.value,
          totalRuns: totalRuns.value,
          timeResult: timeResult.value,
          hasSchedule: isScheduleOpen.value,
          fromDate: fromDate.value,
          toDate: toDate.value,
          scheduleDaysCount: scheduleDaysCount.value,
          dailyRequiredRuns: dailyRequiredRuns.value,
          dailyTimeResult: dailyTimeResult.value,
          isDailyTimeExceeding24Hours: isDailyTimeExceeding24Hours.value,
        };

        const completed = await exportRankResultImage(payload);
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
      maxRank,
      maxExp,
      maxStepExp,
      maxCustomMultiplier,
      maxCustomIntDigits,
      maxCustomDecDigits,
      maxBaseExp,
      maxClearSec,
      warningDailyTimeExceededTitle,
      warningDailyTimeExceededBody,
      wakuwakuOptions,
      spotOptions,
      eventOptions,
      expUpMonsterOptions,
      luckBonusOptions,
      multiOptions,
      questPresets,
      currentRank,
      targetRank,
      currentExpInput,
      currentProgressPercent,
      targetProgressPercent,
      targetExpInput,
      fromDate,
      toDate,
      isLoaded,
      lastStepExp,
      lastStepMinRank,
      visibleRankSteps,
      lastRowPattern,
      isAddRowBlocked,
      fallbackEffectiveExp,
      fallbackStartRank,
      updateRankSteps,
      handleStepMaxRankFocus,
      handleStepMaxRankInput,
      validateStepMaxRankBlur,
      handleStepExpFocus,
      handleStepExpInput,
      handleStepExpBlur,
      mobileRankStepList,
      addRankStepRow,
      removeRankStepRow,
      resetRankSteps,
      currentExp,
      targetExp,
      handleCurrentRankInput,
      handleCurrentExpFocus,
      handleCurrentExpInput,
      validateCurrentRank,
      validateCurrentExp,
      handleTargetRankInput,
      handleTargetExpFocus,
      handleTargetExpInput,
      validateTargetRank,
      validateTargetExp,
      handleCustomMultiplierInput,
      validateCustomMultiplier,
      baseMultiplier,
      totalMultiplier,
      selectedWakuwaku,
      selectedSpot,
      selectedEvent,
      selectedExpUpMonster,
      selectedLuckBonus,
      selectedMulti,
      customMultiplier,
      selectedPreset,
      baseExp,
      baseExpInput,
      clearSec,
      clearSecInput,
      runsPerHour,
      handleBaseExpFocus,
      handleBaseExpInput,
      handleBaseExpBlur,
      handleClearSecFocus,
      handleClearSecInput,
      handleClearSecBlur,
      handlePresetChange,
      earnedExpPerRun,
      requiredTotalExp,
      totalRuns,
      timeResult,
      isFromAfterTo,
      isDateEmpty,
      scheduleDaysCount,
      dailyRequiredRuns,
      dailyTimeResult,
      isDailyTimeExceeding24Hours,
      isScheduleOpen,
      handleScheduleToggle,
      isExportingImage,
      isExportSuccess,
      imageExportError,
      exportResultImage,
    };
  },
}).mount("#app");

// 初期化・バインド完了後に非表示クラスを削除して表示する
document.getElementById("app")?.classList.remove("preload-hidden");
