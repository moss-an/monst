/**
 * @file monster-api.ts
 * @description /api/monsters を使ったモンスター検索クライアント
 */

export interface MonsterSearchItem {
  id: string;
  name: string;
  subLabel: string;
  baseHp: number;
  baseAtk: number;
  baseSpd: number;
}

interface MonsterSearchResponse {
  items?: unknown;
}

function isMonsterSearchItem(item: unknown): item is MonsterSearchItem {
  if (!item || typeof item !== "object") return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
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
): Promise<MonsterSearchItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({ q: trimmed });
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
  if (!Array.isArray(data.items)) {
    return [];
  }

  return data.items.filter(isMonsterSearchItem);
}
