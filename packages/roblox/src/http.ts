import axios, { type AxiosRequestConfig } from "axios";
import { RobloxApiError } from "./errors";
import { makeEventTracker } from "./event-tracker";

export interface RequestContext {
  proxyUrl: string;
  proxyKey: string;
  csrfCache: Map<string, string>;
}

export interface RobloxRequestOptions {
  host: string;
  path: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  cookie?: string;
  body?: unknown;
  needsCsrf?: boolean;
  eventTracker?: boolean;
  maxRedirects?: number;
}

function buildHeaders(
  ctx: RequestContext,
  opts: RobloxRequestOptions,
): Record<string, string> {
  const headers: Record<string, string> = {
    proxykey: ctx.proxyKey,
    hostname: opts.host,
  };
  if (opts.cookie) {
    let cookie = `.ROBLOSECURITY=${opts.cookie};`;
    if (opts.eventTracker) cookie += ` ${makeEventTracker()}`;
    headers.Cookie = cookie;
  }
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  return headers;
}

export async function request<T>(
  ctx: RequestContext,
  opts: RobloxRequestOptions,
): Promise<{ status: number; headers: Record<string, unknown>; data: T }> {
  const headers = buildHeaders(ctx, opts);
  const config: AxiosRequestConfig = {
    url: `${ctx.proxyUrl}${opts.path}`,
    method: opts.method,
    headers,
    data: opts.body,
    maxRedirects: opts.maxRedirects ?? 5,
    validateStatus: () => true,
  };

  // CSRF tokens are per-cookie — only cache/retry when a cookie is present.
  if (opts.needsCsrf && opts.cookie) {
    const cached = ctx.csrfCache.get(opts.cookie);
    if (cached) headers["X-CSRF-TOKEN"] = cached;
  }

  let response = await axios.request<T>(config);

  // First request for a cookie has no cached token — Roblox 403s with the real token, cache it and retry once.
  if (opts.needsCsrf && opts.cookie && response.status === 403) {
    const token = response.headers["x-csrf-token"];
    if (typeof token === "string") {
      ctx.csrfCache.set(opts.cookie, token);
      headers["X-CSRF-TOKEN"] = token;
      response = await axios.request<T>(config);
    }
  }

  if (response.status < 200 || response.status >= 300)
    throw new RobloxApiError(response.status, response.data, response.headers);

  return {
    status: response.status,
    headers: response.headers,
    data: response.data,
  };
}
