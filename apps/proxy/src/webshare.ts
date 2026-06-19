import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
} from "axios";
import type { Request } from "express";

import {
  cleanIdleSockets,
  getOrCreateHttpsAgent,
  httpAgent,
  recreateHttpsAgentIfNeeded,
} from "./agents.js";
import {
  getNextProxy,
  incrementRequestCount,
  invalidateSession,
  markProxyFailure,
  markProxySuccess,
  trackSession429,
} from "./proxy-pool.js";

const timeout: number = parseInt(process.env.TIMEOUT || "120000", 10);
const retries: number = parseInt(process.env.RETRIES || "10", 10);

const HEADERS_TO_STRIP = [
  "proxykey",
  "postman-token",
  "host",
  "hostname",
  "connection",
  "x-country",
  "x-session-id",
  "content-length",
  "accept-encoding",
  "content-encoding",
  "transfer-encoding",
  "te",
  "proxy-connection",
  "upgrade",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip",
  "via",
  "forwarded",
];

function createJsonInstance(
  countryCode?: string,
  sessionKey?: string,
): AxiosInstance {
  return axios.create({
    timeout,
    httpAgent,
    httpsAgent: getOrCreateHttpsAgent(),
    proxy: getNextProxy(countryCode, sessionKey),
    decompress: true,
    responseType: "json",
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
}

function createStreamInstance(
  countryCode?: string,
  sessionKey?: string,
): AxiosInstance {
  return axios.create({
    timeout,
    httpAgent,
    httpsAgent: getOrCreateHttpsAgent(),
    proxy: getNextProxy(countryCode, sessionKey),
    decompress: true,
    responseType: "stream",
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
}

function buildHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === "string") headers[k] = v;
    else if (Array.isArray(v)) headers[k] = v.join(", ");
  }
  for (const h of HEADERS_TO_STRIP) delete headers[h];
  if (!headers["user-agent"])
    headers["user-agent"] =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
  if (!headers.accept) headers.accept = "application/json, text/plain, */*";
  if (!headers["accept-language"])
    headers["accept-language"] = "en-US,en;q=0.9";
  headers["sec-ch-ua"] =
    '"Google Chrome";v="142", "Chromium";v="142", "Not?A_Brand";v="24"';
  headers["sec-ch-ua-mobile"] = "?0";
  headers["sec-ch-ua-platform"] = '"Windows"';
  headers["sec-fetch-dest"] = "empty";
  headers["sec-fetch-mode"] = "cors";
  headers["sec-fetch-site"] = "same-site";
  // Real browsers send these for CORS requests; sec-fetch-site=same-site claims
  // a roblox.com origin, so back the claim with a matching Origin/Referer.
  if (!headers.origin) headers.origin = "https://www.roblox.com";
  if (!headers.referer) headers.referer = "https://www.roblox.com/";
  return headers;
}

export async function makeWebshareRequest(
  req: Request,
  targetUrl: string,
  countryCode?: string,
  // biome-ignore lint/suspicious/noExplicitAny: request body can be any type
  outgoingBody?: any,
  sessionKey?: string,
): Promise<AxiosResponse | undefined> {
  let attempt = 1;
  let axiosInstance: AxiosInstance | null = null;
  let needsNewInstance = true;
  let useJsonMode = !sessionKey;
  // Last 429 seen this run. Returned (not thrown) on exhaustion — even if later attempts
  // hit 5xx — because a rate-limit persists and throwing would send request.ts to ZenRows,
  // which can't fix it. Pure 5xx / conn-error runs (no 429) still throw → ZenRows.
  let lastRateLimitResponse: AxiosResponse | undefined;

  while (attempt <= retries) {
    if (needsNewInstance) {
      if (sessionKey) {
        axiosInstance = createStreamInstance(countryCode, sessionKey);
        useJsonMode = false;
      } else if (
        targetUrl.includes("/v1/") ||
        targetUrl.includes("/v2/") ||
        targetUrl.includes("/api/")
      ) {
        axiosInstance = createJsonInstance(countryCode);
        useJsonMode = true;
      } else {
        axiosInstance = createStreamInstance(countryCode);
        useJsonMode = false;
      }
      needsNewInstance = false;
    }

    const config: AxiosRequestConfig = {
      url: targetUrl,
      method: req.method as AxiosRequestConfig["method"],
      headers: { ...buildHeaders(req), host: new URL(targetUrl).host },
      data: outgoingBody,
      validateStatus: () => true,
    };

    const proxyObj =
      axiosInstance?.defaults?.proxy &&
      typeof axiosInstance.defaults.proxy === "object"
        ? axiosInstance.defaults.proxy
        : null;
    // Failure tracking keys on the backbone slot port — the per-slot id carried on the proxy
    // object. The host (p.webshare.io) is shared across slots, so the port is what's unique.
    const proxySlot = proxyObj?.port;
    const proxyHost = proxyObj
      ? `${proxyObj.host}:${proxyObj.port}`
      : "unknown";

    try {
      if (!axiosInstance) throw new Error("Axios instance not initialized");

      const response = await axiosInstance(config);

      if (response.status === 429) {
        lastRateLimitResponse = response;
        incrementRequestCount();
        if (sessionKey) {
          trackSession429(sessionKey, targetUrl);
          invalidateSession(sessionKey);
        }
        recreateHttpsAgentIfNeeded();
        needsNewInstance = true;
        attempt++;
        continue;
      }

      if (response.status >= 500) {
        console.error(
          `[ERR] ${req.method} ${targetUrl} via ${proxyHost} — HTTP ${response.status} (attempt ${attempt}/${retries})`,
        );
        if (proxySlot) markProxyFailure(proxySlot);
        if (sessionKey) invalidateSession(sessionKey);
        recreateHttpsAgentIfNeeded();
        needsNewInstance = true;
        attempt++;
        continue;
      }

      if (proxySlot) markProxySuccess(proxySlot);
      cleanIdleSockets();
      return response;
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      const code = err.code || "";
      const isConnReset =
        code === "ECONNRESET" ||
        code === "ECONNREFUSED" ||
        code === "ETIMEDOUT" ||
        code === "ENOTFOUND";
      console.error(
        `[ERR] ${req.method} ${targetUrl} via ${proxyHost} — ${code}: ${err.message} (attempt ${attempt}/${retries})`,
      );

      if (isConnReset) {
        if (proxySlot) markProxyFailure(proxySlot);
        if (sessionKey) invalidateSession(sessionKey);
        recreateHttpsAgentIfNeeded();
        needsNewInstance = true;
        attempt++;
        continue;
      }

      if (useJsonMode && attempt === 1) {
        useJsonMode = false;
        needsNewInstance = true;
        attempt = 1;
        continue;
      }

      if (attempt >= retries) {
        if (lastRateLimitResponse) return lastRateLimitResponse;
        console.error(
          `Max retries reached for ${targetUrl}. Final error:`,
          err.message,
        );
        throw error;
      }

      needsNewInstance = true;
      attempt++;
    } finally {
      if (attempt > retries) axiosInstance = null;
    }
  }

  if (lastRateLimitResponse) return lastRateLimitResponse;
  throw new Error("Max retries reached");
}
