/// <reference types="@cloudflare/workers-types" />

import {
  handleMonstersRequest,
  type MonstersRouteEnv,
} from "./routes/monsters";

export interface Env extends MonstersRouteEnv {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/monsters") {
      return handleMonstersRequest(request, url, env);
    }

    return env.ASSETS.fetch(request);
  },
};
