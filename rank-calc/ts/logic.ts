/**
 * @file logic.ts
 * @description 計算ロジック
 */

import * as CONSTANTS from "./constants";

export interface RankStep {
  minRank: number;
  maxRank: number | null;
  expPerRank: number;
  rawExp?: number | null;
}

export interface RankStepInput {
  minRank: number | string | null | undefined;
  maxRank: number | string | null | undefined;
  expPerRank: number | string | null | undefined;
}

export interface Multipliers {
  wakuwaku?: number;
  spot?: number;
  event?: number;
  expUpMonster?: number;
  luckBonus?: number;
  multi?: number;
  custom?: number | string | null;
}

export interface FormattedTime {
  days: number;
  hours: number;
  minutes: number;
}

let rankExpTable: number[] = []; // 1〜999ランクの個別累計テーブル
let rankStepTable: RankStep[] = []; // 999以降の区間設定テーブル
let initialCsvStepCount = 0;
let isTableLoaded = false;

/**
 * 1〜999ランク用の累計経験値CSVを初期化
 */
export function initRankTableFromCSV(csvText: string): void {
  if (!csvText) return;
  const lines = csvText.trim().split("\n");
  rankExpTable = lines
    .slice(1)
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const parts = line.split(",");
      if (!parts[1]) return 0;
      return parseInt(parts[1].trim(), 10);
    });

  if (rankExpTable.length > 0) {
    isTableLoaded = true;
  }
}

/**
 * 999以降の区間定義CSVを初期化
 */
export function initRankStepTableFromCSV(csvText: string): void {
  if (!csvText || csvText.trim() === "") {
    rankStepTable = [];
    initialCsvStepCount = 0;
    return;
  }
  const lines = csvText.trim().split("\n");
  let prevExp = 0;

  rankStepTable = lines
    .slice(1)
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const parts = line.split(",");
      const minRank = parseInt(parts[0].trim(), 10);
      const maxRankStr = parts[1] ? parts[1].trim() : "";
      const maxRank = maxRankStr === "" ? null : parseInt(maxRankStr, 10);

      const expStr = parts[2] ? parts[2].trim() : "";
      const rawExp = expStr === "" ? null : parseInt(expStr, 10);

      let expPerRank = rawExp ?? 0;
      if (rawExp === null || isNaN(expPerRank) || expPerRank <= 0) {
        expPerRank = prevExp;
      } else {
        prevExp = expPerRank;
      }

      return { minRank, maxRank, expPerRank };
    });

  initialCsvStepCount = rankStepTable.length;
}

export function setFullRankStepTable(steps: RankStepInput[]): void {
  let prevExp = 0;
  rankStepTable = steps.map((item) => {
    const minRank =
      item.minRank === "" ||
      item.minRank === null ||
      item.minRank === undefined ||
      isNaN(Number(item.minRank))
        ? 0
        : parseInt(String(item.minRank), 10);

    const maxRank =
      item.maxRank === "" ||
      item.maxRank === null ||
      item.maxRank === undefined ||
      item.maxRank === "上限なし" ||
      isNaN(Number(item.maxRank))
        ? null
        : parseInt(String(item.maxRank), 10);

    const rawExp =
      item.expPerRank === "" ||
      item.expPerRank === null ||
      item.expPerRank === undefined ||
      isNaN(Number(item.expPerRank))
        ? null
        : parseInt(String(item.expPerRank), 10);

    let expPerRank = rawExp ?? 0;
    if (rawExp === null || expPerRank <= 0) {
      expPerRank = prevExp;
    } else {
      prevExp = expPerRank;
    }

    return { minRank, maxRank, expPerRank, rawExp };
  });
}

export function getFullRankStepTable(): RankStep[] {
  return rankStepTable;
}

export function getInitialCsvStepCount(): number {
  return initialCsvStepCount;
}

/**
 * ランク r から r+1 に上げるために必要な経験値
 */
export function getExpForNextRank(rank: number): number {
  if (rank < 1) return 0;

  if (
    rank < CONSTANTS.DEFAULT_THRESHOLD_RANK &&
    rankExpTable.length >= rank + 1
  ) {
    return rankExpTable[rank] - rankExpTable[rank - 1];
  }

  const step = rankStepTable.find(
    (item) =>
      rank >= item.minRank &&
      (item.maxRank !== null && item.maxRank !== undefined
        ? rank <= item.maxRank
        : true),
  );

  if (step) {
    return step.expPerRank;
  }

  if (rankStepTable.length > 0) {
    return rankStepTable[rankStepTable.length - 1].expPerRank;
  }

  return 0;
}

/**
 * ランク1を基準(0)とした指定ランク到達に必要な累計経験値を算出
 */
export function calculateExpFromRank1(targetRank: number): number {
  if (targetRank <= 1) return 0;

  if (!isTableLoaded || rankExpTable.length === 0) {
    return 0;
  }

  if (targetRank <= rankExpTable.length) {
    return rankExpTable[targetRank - 1];
  }

  let totalExp = rankExpTable[rankExpTable.length - 1];
  let currentRank = CONSTANTS.DEFAULT_THRESHOLD_RANK;

  for (const step of rankStepTable) {
    if (targetRank <= currentRank) break;

    const stepMin = Math.max(step.minRank, currentRank);
    const stepMax =
      step.maxRank !== null && step.maxRank !== undefined
        ? Math.min(step.maxRank, targetRank - 1)
        : targetRank - 1;

    if (stepMin <= stepMax) {
      const count = stepMax - stepMin + 1;
      totalExp += count * step.expPerRank;
      currentRank = stepMax + 1;
    }
  }

  // 万が一、rankStepTableのカバー範囲を超えている場合のフォールバック（最後のステップのexpPerRankを使う）
  if (targetRank > currentRank && rankStepTable.length > 0) {
    const lastExp = rankStepTable[rankStepTable.length - 1].expPerRank;
    totalExp += (targetRank - currentRank) * lastExp;
  }

  return totalExp;
}

/**
 * 累計経験値から相当するランクを逆引き
 */
export function calculateRankFromExp(exp: number): number {
  if (exp <= 0 || !isTableLoaded || rankExpTable.length === 0) return 1;

  const maxTableExp = rankExpTable[rankExpTable.length - 1];

  // 1〜999ランクの探索（二分探索）
  if (exp < maxTableExp) {
    let low = 0;
    let high = rankExpTable.length - 1;
    let ans = rankExpTable.length;

    while (low <= high) {
      const mid = (low + high) >> 1;
      if (rankExpTable[mid] > exp) {
        ans = mid;
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    }
    if (ans > 0) return ans;
  }

  let currentTotal = maxTableExp;
  let currentRank = CONSTANTS.DEFAULT_THRESHOLD_RANK;

  for (const step of rankStepTable) {
    const stepMin = Math.max(step.minRank, currentRank);
    const stepMax =
      step.maxRank !== null && step.maxRank !== undefined
        ? step.maxRank
        : CONSTANTS.MAX_RANK;

    if (stepMin <= stepMax) {
      const count = stepMax - stepMin + 1;
      const stepTotalExp = count * step.expPerRank;

      if (exp < currentTotal + stepTotalExp) {
        // この区間の中に収まっている
        const diff = exp - currentTotal;
        const addRanks = Math.floor(diff / step.expPerRank);
        return stepMin + addRanks;
      }

      currentTotal += stepTotalExp;
      currentRank = stepMax + 1;
    }
  }

  // それでも超える場合のフォールバック
  if (rankStepTable.length > 0) {
    const lastExp = rankStepTable[rankStepTable.length - 1].expPerRank;
    if (lastExp > 0) {
      const diff = exp - currentTotal;
      const addRanks = Math.floor(diff / lastExp);
      return currentRank + addRanks;
    }
  }

  return CONSTANTS.MAX_RANK;
}

/**
 * 現在のランクから目標ランクに到達するまでに必要な「累計経験値」を算出
 */
export function calculateRequiredTotalExpByRank(
  currentRank: number,
  targetRank: number,
): number {
  if (targetRank <= currentRank) return 0;
  return calculateExpFromRank1(targetRank) - calculateExpFromRank1(currentRank);
}

/**
 * 現在の累計経験値と目標の累計経験値の差分を算出
 */
export function calculateRequiredTotalExpByValue(
  currentExp: number,
  targetExp: number,
): number {
  if (targetExp <= currentExp) return 0;
  return Math.max(0, targetExp - currentExp);
}

/**
 * CSVの最後の区間における1ランクあたりの必要経験値を取得
 */
export function getLastStepExp(): number {
  if (rankStepTable.length > 0) {
    return rankStepTable[rankStepTable.length - 1].expPerRank;
  }
  return 0;
}

/**
 * CSVの最後の区間における開始ランクを取得
 */
export function getLastStepMinRank(): number {
  if (rankStepTable.length > 0) {
    return rankStepTable[rankStepTable.length - 1].minRank;
  }
  return CONSTANTS.DEFAULT_THRESHOLD_RANK;
}

/**
 * リザルト倍率を算出（UI表示用）
 */
export function calculateBaseMultiplier(multipliers: Multipliers): number {
  const {
    wakuwaku = 1.0,
    spot = 1.0,
    event = 1.0,
    expUpMonster = 1.0,
  } = multipliers;
  return wakuwaku * spot * event * expUpMonster;
}

/**
 * トータル倍率を算出（UI表示用）
 */
export function calculateTotalMultiplier(multipliers: Multipliers): number {
  const {
    wakuwaku = 1.0,
    spot = 1.0,
    event = 1.0,
    expUpMonster = 1.0,
    luckBonus = 1.0,
    multi = 1.0,
    custom = 1.0,
  } = multipliers;
  const numericCustom =
    custom === "" ||
    custom === null ||
    isNaN(Number(custom)) ||
    Number(custom) < 1
      ? 1.0
      : Number(custom);
  return (
    wakuwaku * spot * event * expUpMonster * luckBonus * multi * numericCustom
  );
}

/**
 * 1時間あたりの周回数を算出
 */
export function calculateRunsPerHour(clearSec: number): number {
  if (clearSec <= 0) return 0;
  return Math.floor(3600 / clearSec + CONSTANTS.FLOATING_POINT_EPSILON);
}

/**
 * 1周あたりの獲得経験値を算出
 */
export function calculateEarnedExpPerRun(
  baseExp: number,
  multipliers: Multipliers,
): number {
  if (baseExp <= 0) return 0;

  const {
    wakuwaku = 1.0,
    spot = 1.0,
    event = 1.0,
    expUpMonster = 1.0,
    luckBonus = 1.0,
    multi = 1.0,
    custom = 1.0,
  } = multipliers;

  const numericCustom =
    custom === "" ||
    custom === null ||
    isNaN(Number(custom)) ||
    Number(custom) < 1
      ? 1.0
      : Number(custom);

  let currentExp = baseExp;

  //HACK: ゲーム内処理が不明のため、暫定ロジック
  // 各倍率を都度乗算し、EPSILONを適用して切り上げ
  currentExp = Math.ceil(
    currentExp * wakuwaku - CONSTANTS.FLOATING_POINT_EPSILON,
  );
  currentExp = Math.ceil(currentExp * spot - CONSTANTS.FLOATING_POINT_EPSILON);
  currentExp = Math.ceil(currentExp * event - CONSTANTS.FLOATING_POINT_EPSILON);
  currentExp = Math.ceil(
    currentExp * expUpMonster - CONSTANTS.FLOATING_POINT_EPSILON,
  );
  currentExp = Math.ceil(
    currentExp * luckBonus - CONSTANTS.FLOATING_POINT_EPSILON,
  );
  currentExp = Math.ceil(currentExp * multi - CONSTANTS.FLOATING_POINT_EPSILON);
  currentExp = Math.ceil(
    currentExp * numericCustom - CONSTANTS.FLOATING_POINT_EPSILON,
  );
  return Math.max(0, currentExp);
}

/**
 * 必要周回数を算出
 */
export function calculateTotalRuns(
  requiredTotalExp: number,
  earnedExpPerRun: number,
): number {
  if (earnedExpPerRun <= 0 || requiredTotalExp <= 0) return 0;
  return Math.max(0, Math.ceil(requiredTotalExp / earnedExpPerRun));
}

/**
 * 秒数から「日・時間・分」のオブジェクトを取得
 */
export function formatTime(totalSeconds: number): FormattedTime {
  if (totalSeconds <= 0) return { days: 0, hours: 0, minutes: 0 };
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return {
    days: Math.max(0, days),
    hours: Math.max(0, hours),
    minutes: Math.max(0, minutes),
  };
}
