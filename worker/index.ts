/// <reference types="@cloudflare/workers-types" />

import {
  handleAssistSkillsRequest,
  type AssistSkillsRouteEnv,
} from "./routes/assist-skills";
import {
  handleShotSkillsRequest,
  type ShotSkillsRouteEnv,
} from "./routes/shot-skills";
import {
  handleMonstersRequest,
  type MonstersRouteEnv,
} from "./routes/monsters";
import {
  handleStatusSharesRequest,
  isDynamicFeaturesEnabled,
  type StatusSharesRouteEnv,
} from "./routes/status-shares";

export interface Env
  extends
    MonstersRouteEnv,
    StatusSharesRouteEnv,
    AssistSkillsRouteEnv,
    ShotSkillsRouteEnv {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/monsters") {
      return handleMonstersRequest(request, url, env);
    }

    if (url.pathname === "/api/assist-skills") {
      return handleAssistSkillsRequest(request, url, env);
    }

    if (url.pathname === "/api/shot-skills") {
      return handleShotSkillsRequest(request, url, env);
    }

    if (url.pathname.startsWith("/api/status-shares")) {
      return handleStatusSharesRequest(request, url, env);
    }

    if (/^\/status-calc\/s\/[0-9A-Za-z_-]+\/?$/.test(url.pathname)) {
      if (!isDynamicFeaturesEnabled(env)) {
        return new Response("Not Found", { status: 404 });
      }
      const assetUrl = new URL("/status-calc/", url.origin);
      return env.ASSETS.fetch(new Request(assetUrl.toString(), request));
    }

    return env.ASSETS.fetch(request);
  },
};
