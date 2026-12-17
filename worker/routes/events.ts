import type { KVNamespace } from "@cloudflare/workers-types";

export interface EventsRouteEnv {
  EVENTS_KV?: KVNamespace;
  EVENTS_KV_KEY?: string;
}

export type EventCategory =
  | "quest"
  | "campaign"
  | "gacha"
  | "character"
  | "other";

export interface CalendarEvent {
  id: string;
  title: string;
  category: EventCategory;
  start_at: string;
  end_at: string;
  source_url: string;
  note: string;
}

interface StoredCalendarPayload {
  generated_at?: unknown;
  timezone?: unknown;
  events?: unknown;
}

const VALID_CATEGORIES = new Set<EventCategory>([
  "quest",
  "campaign",
  "gacha",
  "character",
  "other",
]);

function normalizeCategory(raw: unknown): EventCategory {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase() as EventCategory;
  return VALID_CATEGORIES.has(value) ? value : "other";
}

function parseDateParam(raw: string | null): number | null {
  if (!raw) return null;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? null : ms;
}

function parseSortableTime(value: string | undefined): number {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return Number.POSITIVE_INFINITY;
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

function compareEventsByEndThenStart(
  a: Pick<CalendarEvent, "start_at" | "end_at">,
  b: Pick<CalendarEvent, "start_at" | "end_at">,
): number {
  const endDiff = parseSortableTime(a.end_at) - parseSortableTime(b.end_at);
  if (endDiff !== 0) return endDiff;
  return parseSortableTime(a.start_at) - parseSortableTime(b.start_at);
}

function sanitizeEvent(raw: unknown): CalendarEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const id = String(record.id ?? "").trim();
  const title = String(record.title ?? "").trim();
  const startAt = String(record.start_at ?? "").trim();
  if (!title || !startAt) return null;

  const endAt = String(record.end_at ?? "").trim() || startAt;
  const sourceUrl = String(record.source_url ?? "").trim();
  const note = typeof record.note === "string" ? record.note : "";

  return {
    id: id || `${title}-${startAt}`,
    title,
    category: normalizeCategory(record.category),
    start_at: startAt,
    end_at: endAt,
    source_url: sourceUrl,
    note,
  };
}

export async function handleEventsRequest(
  request: Request,
  url: URL,
  env: EventsRouteEnv,
): Promise<Response> {
  if (request.method !== "GET") {
    return Response.json({ error: "Method Not Allowed" }, { status: 405 });
  }

  if (!env.EVENTS_KV) {
    return Response.json(
      { error: "EVENTS_KV binding is not configured" },
      { status: 500 },
    );
  }

  try {
    const kvKey = env.EVENTS_KV_KEY?.trim() || "monst_calendar_events";
    const raw = await env.EVENTS_KV.get(kvKey, { type: "text" });

    if (typeof raw !== "string" || !raw.trim()) {
      return Response.json(
        {
          generated_at: null,
          timezone: "Asia/Tokyo",
          count: 0,
          events: [],
        },
        {
          headers: {
            "Cache-Control": "public, max-age=300",
          },
        },
      );
    }

    const parsed = JSON.parse(raw) as StoredCalendarPayload;
    const rawEvents = Array.isArray(parsed.events) ? parsed.events : [];
    const sanitized = rawEvents
      .map(sanitizeEvent)
      .filter((item): item is CalendarEvent => item !== null);

    const categoryParam =
      url.searchParams.get("category")?.trim().toLowerCase() ?? "";
    const fromMs = parseDateParam(url.searchParams.get("from"));
    const toMs = parseDateParam(url.searchParams.get("to"));
    const windowDaysParam = url.searchParams.get("window_days");

    let effectiveFromMs = fromMs;
    let effectiveToMs = toMs;

    if (effectiveFromMs === null && effectiveToMs === null && windowDaysParam) {
      const days = Number(windowDaysParam);
      if (Number.isFinite(days) && days > 0) {
        const now = Date.now();
        const halfSpanMs = days * 24 * 60 * 60 * 1000;
        effectiveFromMs = now - halfSpanMs;
        effectiveToMs = now + halfSpanMs;
      }
    }

    const events = sanitized
      .filter((ev) => {
        if (categoryParam && categoryParam !== "all") {
          if (!VALID_CATEGORIES.has(categoryParam as EventCategory)) {
            return false;
          }
          if (ev.category !== categoryParam) {
            return false;
          }
        }

        const startMs = Date.parse(ev.start_at);
        const endMs = Date.parse(ev.end_at || ev.start_at);

        if (
          effectiveFromMs !== null &&
          !Number.isNaN(endMs) &&
          endMs < effectiveFromMs
        ) {
          return false;
        }
        if (
          effectiveToMs !== null &&
          !Number.isNaN(startMs) &&
          startMs > effectiveToMs
        ) {
          return false;
        }

        return true;
      })
      .sort(compareEventsByEndThenStart);

    return Response.json(
      {
        generated_at:
          typeof parsed.generated_at === "string" ? parsed.generated_at : null,
        timezone:
          typeof parsed.timezone === "string" ? parsed.timezone : "Asia/Tokyo",
        count: events.length,
        events,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  } catch (err) {
    console.error("Failed to load events from KV:", err);
    return Response.json({ error: "Failed to load events" }, { status: 500 });
  }
}
