/**
 * @file monster-api.ts
 * @description /api/monsters を使ったモンスター検索クライアント
 */

import { MONSTER_SEARCH_DEFAULT_LIMIT } from "./constants";

export interface MonsterSearchItem {
  id: number;
  name: string;
  subLabel: string;
  baseHp: number;
  baseAtk: number;
  baseSpd: number;
}

export interface MonsterSearchResult {
  items: MonsterSearchItem[];
  limit: number;
}

interface MonsterSearchResponse {
  items?: unknown;
  limit?: unknown;
}

function normalizeAndQuery(query: string): string {
  return query
    .trim()
    .split(/[\s\u3000]+/)
    .filter(Boolean)
    .join(" ");
}

function isMonsterSearchItem(item: unknown): item is MonsterSearchItem {
  if (!item || typeof item !== "object") return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.id === "number" &&
    Number.isInteger(record.id) &&
    typeof record.name === "string" &&
    typeof record.subLabel === "string" &&
    typeof record.baseHp === "number" &&
    Number.isFinite(record.baseHp) &&
    typeof record.baseAtk === "number" &&
    Number.isFinite(record.baseAtk) &&
    typeof record.baseSpd === "number" &&
    Number.isFinite(record.baseSpd)
  );
}

export async function searchMonsters(
  query: string,
  signal?: AbortSignal,
): Promise<MonsterSearchResult> {
  const normalized = normalizeAndQuery(query);
  if (!normalized) {
    return { items: [], limit: MONSTER_SEARCH_DEFAULT_LIMIT };
  }

  const params = new URLSearchParams({ q: normalized });
  const response = await fetch(`/api/monsters?${params.toString()}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`モンスター検索に失敗しました (${response.status})`);
  }

  const data = (await response.json()) as MonsterSearchResponse;
  const limit =
    typeof data.limit === "number" &&
    Number.isInteger(data.limit) &&
    data.limit > 0
      ? data.limit
      : MONSTER_SEARCH_DEFAULT_LIMIT;

  if (!Array.isArray(data.items)) {
    return { items: [], limit };
  }

  const items = data.items
    .filter(isMonsterSearchItem)
    .sort((a, b) => a.id - b.id);

  return {
    items,
    limit,
  };
}
