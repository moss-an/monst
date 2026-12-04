import type { D1Database } from "@cloudflare/workers-types";
import { isDynamicFeaturesEnabled } from "./status-shares";

export interface AssistSkillsRouteEnv {
  monst_db: D1Database;
  ENABLE_DYNAMIC_FEATURES?: string;
}

interface AssistSkillRow {
  id: string;
  name: string;
  sub_label: string;
  assist_skill: string;
  shot_skill: string;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function handleAssistSkillsRequest(
  request: Request,
  url: URL,
  env: AssistSkillsRouteEnv,
): Promise<Response> {
  if (!isDynamicFeaturesEnabled(env)) {
    return Response.json({ error: "Not Found" }, { status: 404 });
  }

  if (request.method !== "GET") {
    return Response.json({ error: "Method Not Allowed" }, { status: 405 });
  }

  const rawQuery = (url.searchParams.get("q") ?? "").trim();

  try {
    let results: AssistSkillRow[] | undefined;

    if (!rawQuery) {
      const res = await env.monst_db
        .prepare(
          `SELECT id, name, sub_label, assist_skill, shot_skill
           FROM monsters
           WHERE TRIM(assist_skill) != ''
           ORDER BY id ASC
           LIMIT 50`,
        )
        .all<AssistSkillRow>();
      results = res.results;
    } else {
      const pattern = `%${escapeLike(rawQuery)}%`;
      const res = await env.monst_db
        .prepare(
          `SELECT id, name, sub_label, assist_skill, shot_skill
           FROM monsters
           WHERE TRIM(assist_skill) != ''
             AND (
               assist_skill LIKE ?1 ESCAPE '\\'
               OR name LIKE ?1 ESCAPE '\\'
               OR sub_label LIKE ?1 ESCAPE '\\'
             )
           ORDER BY id ASC
           LIMIT 50`,
        )
        .bind(pattern)
        .all<AssistSkillRow>();
      results = res.results;
    }

    const items = (results ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      subLabel: row.sub_label,
      assistSkill: row.assist_skill,
      shotSkill: row.shot_skill,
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
    console.error("Failed to query assist skills:", err);
    return Response.json(
      { error: "Failed to fetch assist skills" },
      { status: 500 },
    );
  }
}
