import type { D1Database } from "@cloudflare/workers-types";
import {
  MAX_SHARE_ID_RETRY,
  MAX_SHARE_MEMO_LENGTH,
  MAX_SHARE_PAYLOAD_BYTES,
  MAX_SHARE_REQUEST_BYTES,
  MAX_SHARE_TITLE_LENGTH,
  SHARE_GET_CACHE_MAX_AGE_SECONDS,
  SHARE_ID_ALPHABET,
  SHARE_ID_LENGTH,
  SHARE_ID_REGEX,
  SHARE_TTL_MS,
} from "../constants";

export interface StatusSharesRouteEnv {
  monst_db: D1Database;
  ENABLE_DYNAMIC_FEATURES?: string;
}

interface StatusShareRow {
  id: string;
  schema_version: number;
  title: string;
  memo: string;
  payload_json: string;
  created_at: number;
  expires_at: number;
}

interface CreateShareRequestBody {
  schemaVersion?: unknown;
  title?: unknown;
  memo?: unknown;
  payload?: unknown;
}

export function isDynamicFeaturesEnabled(env: {
  ENABLE_DYNAMIC_FEATURES?: string;
}): boolean {
  return env.ENABLE_DYNAMIC_FEATURES === "true";
}

function generateShareId(length: number = SHARE_ID_LENGTH): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  const alphabetLen = SHARE_ID_ALPHABET.length;
  let result = "";
  for (let i = 0; i < length; i++) {
    result += SHARE_ID_ALPHABET[bytes[i] % alphabetLen];
  }
  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

async function handleCreateShare(
  request: Request,
  env: StatusSharesRouteEnv,
): Promise<Response> {
  const contentLengthHeader = request.headers.get("Content-Length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (
      Number.isFinite(declaredLength) &&
      declaredLength > MAX_SHARE_REQUEST_BYTES
    ) {
      return Response.json(
        { error: "リクエストサイズが上限を超えています" },
        { status: 413 },
      );
    }
  }

  const rawText = await request.text();
  if (getUtf8ByteLength(rawText) > MAX_SHARE_REQUEST_BYTES) {
    return Response.json(
      { error: "リクエストサイズが上限を超えています" },
      { status: 413 },
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return Response.json(
      { error: "不正なJSON形式です" },
      { status: 400 },
    );
  }

  if (!isPlainObject(parsedBody)) {
    return Response.json(
      { error: "リクエストボディが不正です" },
      { status: 400 },
    );
  }

  const body = parsedBody as CreateShareRequestBody;
  if (!isPlainObject(body.payload)) {
    return Response.json(
      { error: "共有する計算条件（payload）が不正です" },
      { status: 400 },
    );
  }

  const payloadJson = JSON.stringify(body.payload);
  if (getUtf8ByteLength(payloadJson) > MAX_SHARE_PAYLOAD_BYTES) {
    return Response.json(
      { error: "共有データのサイズが上限を超えています" },
      { status: 413 },
    );
  }

  const title =
    typeof body.title === "string"
      ? body.title.trim().slice(0, MAX_SHARE_TITLE_LENGTH)
      : "";
  const memo =
    typeof body.memo === "string"
      ? body.memo.trim().slice(0, MAX_SHARE_MEMO_LENGTH)
      : "";
  const schemaVersion =
    typeof body.schemaVersion === "number" &&
    Number.isInteger(body.schemaVersion) &&
    body.schemaVersion > 0
      ? body.schemaVersion
      : 1;

  const now = Date.now();
  const expiresAt = now + SHARE_TTL_MS;

  for (let attempt = 0; attempt < MAX_SHARE_ID_RETRY; attempt++) {
    const id = generateShareId(SHARE_ID_LENGTH);
    try {
      await env.monst_db
        .prepare(
          `INSERT INTO status_shares
             (id, schema_version, title, memo, payload_json, created_at, expires_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        )
        .bind(id, schemaVersion, title, memo, payloadJson, now, expiresAt)
        .run();

      return Response.json(
        {
          id,
          url: `/s/${id}`,
          createdAt: now,
          expiresAt,
        },
        {
          status: 201,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.toUpperCase().includes("UNIQUE")) {
        continue;
      }
      throw err;
    }
  }

  return Response.json(
    { error: "共有IDの発行に失敗しました。時間をおいて再試行してください。" },
    { status: 500 },
  );
}

async function handleGetShare(
  id: string,
  env: StatusSharesRouteEnv,
): Promise<Response> {
  if (!SHARE_ID_REGEX.test(id)) {
    return Response.json({ error: "Not Found" }, { status: 404 });
  }

  const row = await env.monst_db
    .prepare(
      `SELECT id, schema_version, title, memo, payload_json, created_at, expires_at
       FROM status_shares
       WHERE id = ?1
       LIMIT 1`,
    )
    .bind(id)
    .first<StatusShareRow>();

  const now = Date.now();
  if (!row || row.expires_at <= now) {
    return Response.json({ error: "Not Found" }, { status: 404 });
  }

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(row.payload_json);
  } catch {
    return Response.json(
      { error: "共有データの読み込みに失敗しました" },
      { status: 500 },
    );
  }

  return Response.json(
    {
      id: row.id,
      schemaVersion: row.schema_version,
      title: row.title,
      memo: row.memo,
      payload: parsedPayload,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": `public, max-age=${SHARE_GET_CACHE_MAX_AGE_SECONDS}, s-maxage=${SHARE_GET_CACHE_MAX_AGE_SECONDS}`,
      },
    },
  );
}

export async function handleStatusSharesRequest(
  request: Request,
  url: URL,
  env: StatusSharesRouteEnv,
): Promise<Response> {
  if (!isDynamicFeaturesEnabled(env)) {
    return Response.json({ error: "Not Found" }, { status: 404 });
  }

  const pathname = url.pathname.replace(/\/+$/, "");

  try {
    if (pathname === "/api/status-shares") {
      if (request.method === "POST") {
        return handleCreateShare(request, env);
      }
      return Response.json({ error: "Method Not Allowed" }, { status: 405 });
    }

    const match = pathname.match(/^\/api\/status-shares\/([^/]+)$/);
    if (match) {
      if (request.method === "GET") {
        return handleGetShare(match[1], env);
      }
      return Response.json({ error: "Method Not Allowed" }, { status: 405 });
    }

    return Response.json({ error: "Not Found" }, { status: 404 });
  } catch (err) {
    console.error("Failed to handle status shares request:", err);
    return Response.json(
      { error: "共有処理中にエラーが発生しました" },
      { status: 500 },
    );
  }
}
