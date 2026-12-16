/// <reference types="@cloudflare/workers-types" />

import {
  handleAssistSkillsRequest,
  type AssistSkillsRouteEnv,
} from "./routes/assist-skills";
import { handleEventsRequest, type EventsRouteEnv } from "./routes/events";
import {
  handleShotSkillsRequest,
  type ShotSkillsRouteEnv,
} from "./routes/shot-skills";
import {
  handleMonstersRequest,
  type MonstersRouteEnv,
} from "./routes/monsters";
import { handleSharesRequest, type SharesRouteEnv } from "./routes/shares";

export interface Env
  extends
    MonstersRouteEnv,
    SharesRouteEnv,
    AssistSkillsRouteEnv,
    ShotSkillsRouteEnv,
    EventsRouteEnv {
  ASSETS: Fetcher;
  ENABLE_DYNAMIC_FEATURES?: string;
}

function isDynamicFeaturesEnabled(env: {
  ENABLE_DYNAMIC_FEATURES?: string;
}): boolean {
  return env.ENABLE_DYNAMIC_FEATURES === "true";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/monsters") {
      if (!isDynamicFeaturesEnabled(env)) {
        return Response.json({ error: "Not Found" }, { status: 404 });
      }
      return handleMonstersRequest(request, url, env);
    }

    if (url.pathname === "/api/assist-skills") {
      if (!isDynamicFeaturesEnabled(env)) {
        return Response.json({ error: "Not Found" }, { status: 404 });
      }
      return handleAssistSkillsRequest(request, url, env);
    }

    if (url.pathname === "/api/shot-skills") {
      if (!isDynamicFeaturesEnabled(env)) {
        return Response.json({ error: "Not Found" }, { status: 404 });
      }
      return handleShotSkillsRequest(request, url, env);
    }

    if (url.pathname === "/api/events") {
      if (!isDynamicFeaturesEnabled(env)) {
        return Response.json({ error: "Not Found" }, { status: 404 });
      }
      return handleEventsRequest(request, url, env);
    }

    if (url.pathname.startsWith("/api/shares")) {
      if (!isDynamicFeaturesEnabled(env)) {
        return Response.json({ error: "Not Found" }, { status: 404 });
      }
      return handleSharesRequest(request, url, env);
    }

    const shareRouteMatch = url.pathname.match(
      /^\/([0-9a-z][0-9a-z-]{0,62}[0-9a-z])\/s\/([^/]+)\/?$/,
    );
    if (shareRouteMatch) {
      if (!isDynamicFeaturesEnabled(env)) {
        return new Response("Not Found", { status: 404 });
      }
      const toolSlug = shareRouteMatch[1];
      const shareId = shareRouteMatch[2];
      if (!/^[0-9A-Za-z]{6,32}$/.test(shareId)) {
        return new Response("Not Found", { status: 404 });
      }
      const assetUrl = new URL(`/${toolSlug}/`, url.origin);
      return env.ASSETS.fetch(new Request(assetUrl.toString(), request));
    }

    return env.ASSETS.fetch(request);
  },
};
