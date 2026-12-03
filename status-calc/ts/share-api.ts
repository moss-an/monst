/**
 * @file share-api.ts
 * @description ステータス計算条件の保存・取得クライアント
 */

import * as CONSTANTS from "./constants";
import type * as FRUITS from "./fruits";

export interface StatusSharePayload {
  baseHp: string;
  baseAtk: string;
  baseSpd: string;
  hpMin: string;
  hpMax: string;
  atkMin: string;
  atkMax: string;
  spdMin: string;
  spdMax: string;
  useCount: string;
  maxSlots: number;
  spotId: string;
  selectedGrades: FRUITS.FruitGrade[];
  selectedCategories: FRUITS.FruitCategory[];
  monsterQuery?: string;
}

export interface CreateStatusShareInput {
  title: string;
  memo: string;
  payload: StatusSharePayload;
}

export interface CreateStatusShareResponse {
  id: string;
  url: string;
  createdAt: number;
  expiresAt: number;
}

export interface GetStatusShareResponse {
  id: string;
  schemaVersion: number;
  title: string;
  memo: string;
  payload: StatusSharePayload;
  createdAt: number;
  expiresAt: number;
}

export function extractShareIdFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/s\/([0-9A-Za-z_-]+)\/?$/);
  return match ? match[1] : null;
}

export async function createStatusShare(
  input: CreateStatusShareInput,
): Promise<CreateStatusShareResponse> {
  const response = await fetch("/api/status-shares", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      schemaVersion: CONSTANTS.SHARE_SCHEMA_VERSION,
      title: input.title.trim().slice(0, CONSTANTS.SHARE_TITLE_MAX_LENGTH),
      memo: input.memo.trim().slice(0, CONSTANTS.SHARE_MEMO_MAX_LENGTH),
      payload: input.payload,
    }),
  });

  if (!response.ok) {
    let message = CONSTANTS.ERROR_MSG_SHARE_CREATE_FAILED;
    try {
      const errJson = (await response.json()) as { error?: unknown };
      if (typeof errJson.error === "string" && errJson.error.trim()) {
        message = errJson.error;
      }
    } catch {
      // JSONパース失敗時はデフォルトメッセージを使用
    }
    throw new Error(message);
  }

  return (await response.json()) as CreateStatusShareResponse;
}

export async function getStatusShare(
  id: string,
  signal?: AbortSignal,
): Promise<GetStatusShareResponse> {
  const encodedId = encodeURIComponent(id);
  const response = await fetch(`/api/status-shares/${encodedId}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(CONSTANTS.ERROR_MSG_SHARE_LOAD_FAILED);
  }

  return (await response.json()) as GetStatusShareResponse;
}
