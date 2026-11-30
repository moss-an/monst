/**
 * @file constants.ts
 * @description マスタデータと定数定義
 */

export interface SelectOption {
  label: string;
  value: number;
}

export interface QuestPreset {
  name: string;
  exp: number;
  isCustom?: boolean;
}

// 切り上げ・切り捨て時の浮動小数点誤差吸収用の補正値
export const FLOATING_POINT_EPSILON = 1e-9;

// CSV読み込み完了までの間のフォールバック用定数
export const FALLBACK_MAX_EXP = 999999999999999; // 累計経験値の上限フォールバック値

// ランク区間のフォールバック・基準用定数
export const DEFAULT_THRESHOLD_RANK = 999; // 1〜999ランクの個別テーブルと区間テーブルの境界ランク

// UI上で指定できる上限値
export const MAX_RANK = 99999; // ランクの上限
export const MAX_STEP_EXP = 99999999999; // 必要経験値の上限
export const MAX_CUSTOM_MULTIPLIER = 9999; // カスタム倍率の上限
export const MAX_CUSTOM_INT_DIGITS = 4; // カスタム倍率の整数部桁数上限
export const MAX_CUSTOM_DEC_DIGITS = 4; // カスタム倍率の小数部桁数上限
export const MAX_BASE_EXP = 999999999; // 基礎獲得経験値の上限
export const MAX_CLEAR_SEC = 999999; // 1周の平均時間の上限

// UI上のデフォルト値
export const DEFAULT_WAKUWAKU = 1.65;
export const DEFAULT_SPOT = 1.75;
export const DEFAULT_EVENT = 3.0;
export const DEFAULT_EXP_UP_MONSTER = 1.5;
export const DEFAULT_LUCK_BONUS = 1.05;
export const DEFAULT_MULTI = 1.0;
export const DEFAULT_CLEAR_SEC = 50;

// 画像出力関連定数
export const IMAGE_EXPORT_MIME_TYPE = "image/png"; // 画像出力のMIMEタイプ
export const IMAGE_EXPORT_SHARE_TITLE = "ランク計算結果"; // 画像共有時のタイトル
export const IMAGE_EXPORT_SUCCESS_DURATION_MS = 2500; // 画像保存完了表示の持続時間（ミリ秒）
export const BLOB_URL_REVOKE_DELAY_MS = 60_000; // Object URL 解放までの遅延時間（ミリ秒）
export const ERROR_MSG_IMAGE_EXPORT_FAILED = "画像の生成・保存に失敗しました。";

// 警告メッセージ定義
export const WARNING_DAILY_TIME_EXCEEDED_TITLE =
  "警告: 1日の必要周回時間が24時間を超えています。";
export const WARNING_DAILY_TIME_EXCEEDED_BODY =
  "現実的に不可能なスケジュールです。期間を長めに設定するなど、再調整してください。";

export const WAKUWAKU_OPTIONS: SelectOption[] = [
  { label: "学び 特級EL", value: 1.65 },
  { label: "学び 特級L", value: 1.6 },
  { label: "学び 特級M", value: 1.55 },
  { label: "学び 特級", value: 1.5 },
  { label: "なし", value: 1.0 },
];

export const SPOT_OPTIONS: SelectOption[] = [
  { label: "学び メイン+（1.75倍）", value: 1.75 },
  { label: "学び メイン（1.5倍）", value: 1.5 },
  { label: "学び サブ（1.25倍）", value: 1.25 },
  { label: "なし", value: 1.0 },
];

export const EVENT_OPTIONS: SelectOption[] = [
  { label: "エラベルベル（3倍）", value: 3.0 },
  { label: "キャンペーン（2倍）", value: 2.0 },
  { label: "通常", value: 1.0 },
];

export const EXP_UP_MONSTER_OPTIONS: SelectOption[] = [
  { label: "あり（1.5倍）", value: 1.5 },
  { label: "なし", value: 1.0 },
];

export const LUCK_BONUS_OPTIONS: SelectOption[] = [
  { label: "Lv5（1.05倍）", value: 1.05 },
  { label: "Lv4（1.04倍）", value: 1.04 },
  { label: "Lv3（1.03倍）", value: 1.03 },
  { label: "Lv2（1.02倍）", value: 1.02 },
  { label: "Lv1（1.01倍）", value: 1.01 },
  { label: "なし", value: 1.0 },
];

export const MULTI_OPTIONS: SelectOption[] = [
  { label: "モンパスホスト", value: 1.05 },
  { label: "ソロ", value: 1.0 },
];

export const QUEST_PRESETS: QuestPreset[] = [
  { name: "要塞シリーズ", exp: 60000 },
  { name: "カスタム入力", exp: 0, isCustom: true },
];
