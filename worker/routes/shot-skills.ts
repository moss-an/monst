import type { D1Database } from "@cloudflare/workers-types";
import { isDynamicFeaturesEnabled } from "./status-shares";

export interface ShotSkillsRouteEnv {
  monst_db: D1Database;
  ENABLE_DYNAMIC_FEATURES?: string;
}

export type SortOrder = "asc" | "desc";

interface ShotSkillRow {
  id: number;
  name: string;
  sub_label: string;
  assist_skill: string;
  shot_skill: string;
}

const DEFAULT_LIMIT = 10;
const MAX_OFFSET = 10000;
const MAX_KEYWORDS = 10;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function parseKeywords(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/[\s　]+/)
    .filter(Boolean)
    .slice(0, MAX_KEYWORDS);
}

function parseOffset(rawOffset: string | null): number {
  if (!rawOffset) return 0;
  const parsed = Number.parseInt(rawOffset, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, MAX_OFFSET);
}

function parseSortOrder(rawOrder: string | null): SortOrder {
  return rawOrder === "asc" ? "asc" : "desc";
}

export async function handleShotSkillsRequest(
  request: Request,
  url: URL,
  env: ShotSkillsRouteEnv,
): Promise<Response> {
  if (!isDynamicFeaturesEnabled(env)) {
    return Response.json({ error: "Not Found" }, { status: 404 });
  }

  if (request.method !== "GET") {
    return Response.json({ error: "Method Not Allowed" }, { status: 405 });
  }

  const rawQuery = url.searchParams.get("q") ?? "";
  const keywords = parseKeywords(rawQuery);
  const offset = parseOffset(url.searchParams.get("offset"));
  const order = parseSortOrder(url.searchParams.get("order"));
  const orderClause = order === "asc" ? "ORDER BY id ASC" : "ORDER BY id DESC";
  const fetchLimit = DEFAULT_LIMIT + 1;

  try {
    let rows: ShotSkillRow[] | undefined;

    if (keywords.length === 0) {
      const res = await env.monst_db
        .prepare(
          `SELECT id, name, sub_label, assist_skill, shot_skill
           FROM monsters
           WHERE TRIM(shot_skill) != ''
           ${orderClause}
           LIMIT ?1 OFFSET ?2`,
        )
        .bind(fetchLimit, offset)
        .all<ShotSkillRow>();
      rows = res.results;
    } else {
      const clauses: string[] = [];
      const bindings: Array<string | number> = [];
      let paramIndex = 1;

      for (const kw of keywords) {
        const idx = paramIndex++;
        clauses.push(
          `(shot_skill LIKE ?${idx} ESCAPE '\\' OR name LIKE ?${idx} ESCAPE '\\')`,
        );
        bindings.push(`%${escapeLike(kw)}%`);
      }

      const limitIdx = paramIndex++;
      const offsetIdx = paramIndex++;
      bindings.push(fetchLimit, offset);

      const sql = `SELECT id, name, sub_label, assist_skill, shot_skill
           FROM monsters
           WHERE TRIM(shot_skill) != ''
             AND ${clauses.join(" AND ")}
           ${orderClause}
           LIMIT ?${limitIdx} OFFSET ?${offsetIdx}`;

      const res = await env.monst_db
        .prepare(sql)
        .bind(...bindings)
        .all<ShotSkillRow>();
      rows = res.results;
    }

    const rawList = rows ?? [];
    const hasMore = rawList.length > DEFAULT_LIMIT;
    const sliced = hasMore ? rawList.slice(0, DEFAULT_LIMIT) : rawList;

    const items = sliced.map((row) => ({
      id: row.id,
      name: row.name,
      subLabel: row.sub_label,
      assistSkill: row.assist_skill,
      shotSkill: row.shot_skill,
    }));

    return Response.json(
      { items, hasMore },
      {
        headers: {
          "Cache-Control": "public, max-age=60",
        },
      },
    );
  } catch (err) {
    console.error("Failed to query shot skills:", err);
    return Response.json(
      { error: "Failed to fetch shot skills" },
      { status: 500 },
    );
  }
}
