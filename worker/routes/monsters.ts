import type { D1Database } from "@cloudflare/workers-types";

export interface MonstersRouteEnv {
  monst_db: D1Database;
}

interface MonsterRow {
  id: number;
  name: string;
  sub_label: string;
  base_hp: number;
  base_atk: number;
  base_spd: number;
}

export const MONSTER_SEARCH_RESULT_LIMIT = 20;
const MAX_KEYWORDS = 10;

function escapeLike(value: string): string {
  return value.replace(/[\%_]/g, (ch) => `\${ch}`);
}

function parseKeywords(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/[\s　]+/)
    .filter(Boolean)
    .slice(0, MAX_KEYWORDS);
}

export async function handleMonstersRequest(
  request: Request,
  url: URL,
  env: MonstersRouteEnv,
): Promise<Response> {
  if (request.method !== "GET") {
    return Response.json({ error: "Method Not Allowed" }, { status: 405 });
  }

  const rawQuery = url.searchParams.get("q") ?? "";
  const keywords = parseKeywords(rawQuery);
  if (keywords.length === 0) {
    return Response.json({ items: [], limit: MONSTER_SEARCH_RESULT_LIMIT });
  }

  try {
    const clauses: string[] = [];
    const bindings: Array<string | number> = [];
    let paramIndex = 1;

    for (const kw of keywords) {
      const idx = paramIndex++;
      clauses.push(
        `(name LIKE ?${idx} ESCAPE '\\' OR sub_label LIKE ?${idx} ESCAPE '\\')`,
      );
      bindings.push(`%${escapeLike(kw)}%`);
    }

    const limitIdx = paramIndex++;
    bindings.push(MONSTER_SEARCH_RESULT_LIMIT);

    const sql = `SELECT id, name, sub_label, base_hp, base_atk, base_spd
         FROM monsters
         WHERE ${clauses.join(" AND ")}
         ORDER BY id ASC
         LIMIT ?${limitIdx}`;

    const { results } = await env.monst_db
      .prepare(sql)
      .bind(...bindings)
      .all<MonsterRow>();

    const items = (results ?? []).map((row) => ({
      id: Number(row.id),
      name: row.name,
      subLabel: row.sub_label,
      baseHp: row.base_hp,
      baseAtk: row.base_atk,
      baseSpd: row.base_spd,
    }));

    return Response.json(
      { items, limit: MONSTER_SEARCH_RESULT_LIMIT },
      {
        headers: {
          "Cache-Control": "public, max-age=60",
        },
      },
    );
  } catch (err) {
    console.error("Failed to query monsters:", err);
    return Response.json(
      { error: "Failed to fetch monsters" },
      { status: 500 },
    );
  }
}
