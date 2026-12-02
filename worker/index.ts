/// <reference types="@cloudflare/workers-types" />

export interface Env {
  ASSETS: Fetcher;
  monst_db: D1Database;
}

interface MonsterRow {
  id: string;
  name: string;
  sub_label: string;
  base_hp: number;
  base_atk: number;
  base_spd: number;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/monsters") {
      if (request.method !== "GET") {
        return Response.json({ error: "Method Not Allowed" }, { status: 405 });
      }

      const rawQuery = (url.searchParams.get("q") ?? "").trim();
      if (!rawQuery) {
        return Response.json({ items: [] });
      }

      try {
        const pattern = `%${escapeLike(rawQuery)}%`;
        const { results } = await env.monst_db
          .prepare(
            `SELECT id, name, sub_label, base_hp, base_atk, base_spd
             FROM monsters
             WHERE name LIKE ?1 ESCAPE '\\'
                OR sub_label LIKE ?1 ESCAPE '\\'
             ORDER BY id ASC
             LIMIT 20`,
          )
          .bind(pattern)
          .all<MonsterRow>();

        const items = (results ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          subLabel: row.sub_label,
          baseHp: row.base_hp,
          baseAtk: row.base_atk,
          baseSpd: row.base_spd,
        }));

        return Response.json(
          { items },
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

    return env.ASSETS.fetch(request);
  },
};
