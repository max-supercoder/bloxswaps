import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";
import type { Request } from "express";

const timeout: number = parseInt(process.env.TIMEOUT || "120000", 10);

// Max x-ratelimit-reset seconds we're willing to wait inline and retry.
// Covers the block API (w=60, reset ≤ 60s). ZenRows absorbs 429s transparently so the bot sees 200.
const RATE_LIMIT_INLINE_RETRY_MAX_RESET_S = 65;
// 2 attempts: initial + 1 retry after waiting the reset window.
// One retry cycle (≤ 65s wait) stays comfortably under the 120s timeout.
const RATE_LIMIT_MAX_RETRIES = 2;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let attempts = 0;
let successes = 0;
let failures = 0;

export function getZenRowsStats() {
  return {
    attempts,
    success: successes,
    failure: failures,
    successRate:
      attempts > 0 ? `${Math.round((successes / attempts) * 100)}%` : null,
  };
}

// EU + NA countries for geo-rotation on CSRF endpoints
const GEO_COUNTRIES = [
  "us",
  "ca", // North America
  "gb",
  "de",
  "fr",
  "nl",
  "se",
  "pl", // Europe
] as const;
let geoIndex = 0;

export function nextGeoCountry(): string {
  const country = GEO_COUNTRIES[geoIndex % GEO_COUNTRIES.length];
  geoIndex++;
  return country;
}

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

function buildHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === "string") headers[k] = v;
    else if (Array.isArray(v)) headers[k] = v.join(", ");
  }
  HEADERS_TO_STRIP.forEach((h) => {
    delete headers[h];
  });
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

export async function makeZenRowsRequest(
  req: Request,
  targetUrl: string,
  outgoingBody?: unknown,
  geoCountry?: string,
): Promise<AxiosResponse | undefined> {
  const user = process.env.ZENROWS_USER;
  const basePass = process.env.ZENROWS_PASS;
  const pass = geoCountry ? `${basePass}_country-${geoCountry}` : basePass;
  const host = process.env.ZENROWS_HOST || "superproxy.zenrows.com";
  const port = parseInt(process.env.ZENROWS_PORT || "1337", 10);

  if (!user || !pass) {
    console.warn("[ZenRows] No credentials configured — skipping.");
    return undefined;
  }

  attempts++;

  const instance = axios.create({
    timeout,
    proxy: {
      host,
      port,
      auth: { username: user, password: pass },
      protocol: "http",
    },
    decompress: true,
    responseType: "json",
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });

  let lastResponse: AxiosResponse | undefined;

  for (let attempt = 1; attempt <= RATE_LIMIT_MAX_RETRIES; attempt++) {
    try {
      const response = await instance({
        url: targetUrl,
        method: req.method as AxiosRequestConfig["method"],
        headers: { ...buildHeaders(req), host: new URL(targetUrl).host },
        data: outgoingBody,
        validateStatus: () => true,
      });

      if (response.status === 429) {
        const resetSecs = parseInt(
          (response.headers["x-ratelimit-reset"] as string) || "1",
          10,
        );
        if (
          resetSecs <= RATE_LIMIT_INLINE_RETRY_MAX_RESET_S &&
          attempt < RATE_LIMIT_MAX_RETRIES
        ) {
          const jitterMs = Math.floor(Math.random() * 300);
          const waitMs = resetSecs * 1000 + jitterMs;
          console.log(
            `[ZenRows] 429 ${req.method} ${targetUrl} — reset in ${resetSecs}s, waiting ${waitMs}ms (attempt ${attempt}/${RATE_LIMIT_MAX_RETRIES})`,
          );
          lastResponse = response;
          await sleep(waitMs);
          continue;
        }
        failures++;
        return response;
      }

      if (response.status < 500) successes++;
      else failures++;
      return response;
    } catch (err: unknown) {
      failures++;
      console.error(
        `[ZenRows] Failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      return undefined;
    }
  }

  console.warn(
    `[ZenRows] Rate limit retries exhausted for ${req.method} ${targetUrl}`,
  );
  return lastResponse;
}
