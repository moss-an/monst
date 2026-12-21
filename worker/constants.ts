/**
 * @file constants.ts
 * @description Cloudflare Worker 側の共有・動的機能定数定義
 */

// 共有データの有効期限（日）
export const SHARE_TTL_DAYS = 90;
export const SHARE_TTL_SECONDS = SHARE_TTL_DAYS * 24 * 60 * 60;
export const SHARE_TTL_MS = SHARE_TTL_SECONDS * 1000;

// 共有IDの仕様（URLセーフな英数字）
export const SHARE_ID_LENGTH = 10;
export const SHARE_ID_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const SHARE_ID_REGEX = /^[0-9A-Za-z]{6,32}$/;

// タイトル・メモ・ペイロード上限
export const MAX_SHARE_TITLE_LENGTH = 80;
export const MAX_SHARE_MEMO_LENGTH = 300;
export const MAX_SHARE_PAYLOAD_BYTES = 16 * 1024;
export const MAX_SHARE_REQUEST_BYTES = 24 * 1024;

// ID採番時の最大リトライ回数
export const MAX_SHARE_ID_RETRY = 5;

// 取得API（不変前提）のキャッシュ時間（秒）
export const SHARE_GET_CACHE_MAX_AGE_SECONDS = 86400;
