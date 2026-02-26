import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { NextFunction, Request, Response } from 'express';

import {
  cleanIdleSockets,
  getOrCreateHttpsAgent,
  httpAgent,
  recreateHttpsAgentIfNeeded,
} from './agents.js';
import { getCountryCode } from './constants/countries.js';
import { isValidHostname } from './constants/hostnames.js';
import {
  getNextProxy,
  getProxyCount,
  getRequestCount,
  getSessionKey,
  incrementRequestCount,
  invalidateSession,
  markProxyFailure,
  markProxySuccess,
  trackSession429,
} from './proxy-pool.js';

const timeout: number = parseInt(process.env.TIMEOUT || '120000');
const retries: number = parseInt(process.env.RETRIES || '10');

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Max x-ratelimit-reset seconds we're willing to wait inline and retry.
// Covers both short-window (w=1) and long-window (block API, w=60, reset ≤ 60s).
// Proxy absorbs 429s transparently so the bot always sees 200.
const RATE_LIMIT_INLINE_RETRY_MAX_RESET_S = 65;
// 2 attempts: initial + 1 retry after waiting the reset window.
// One retry cycle for the block API (≤ 65s wait) stays comfortably under the 120s timeout.
const RATE_LIMIT_MAX_RETRIES = 2;

// ZenRows fallback stats
let zenRowsAttempts = 0;
let zenRowsSuccess = 0;
let zenRowsFailure = 0;

export function getZenRowsStats() {
  return {
    attempts: zenRowsAttempts,
    success: zenRowsSuccess,
    failure: zenRowsFailure,
    successRate: zenRowsAttempts > 0 ? `${Math.round((zenRowsSuccess / zenRowsAttempts) * 100)}%` : null,
  };
}

// EU + NA countries for ZenRows geo-rotation on CSRF endpoints
const ZENROWS_GEO_COUNTRIES = [
  'us', 'ca',                          // North America
  'gb', 'de', 'fr', 'nl', 'se', 'pl', // Europe
] as const;
let zenRowsGeoIndex = 0;

function nextZenRowsCountry(): string {
  const country = ZENROWS_GEO_COUNTRIES[zenRowsGeoIndex % ZENROWS_GEO_COUNTRIES.length];
  zenRowsGeoIndex++;
  return country;
}

function createAxiosInstance(countryCode?: string, sessionKey?: string): AxiosInstance {
  const proxyConfig = getNextProxy(countryCode, sessionKey);

  return axios.create({
    timeout,
    httpAgent,
    httpsAgent: getOrCreateHttpsAgent(),
    proxy: proxyConfig,
    decompress: true,
    responseType: 'json',
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
}

function createAxiosInstanceStream(countryCode?: string, sessionKey?: string): AxiosInstance {
  const proxyConfig = getNextProxy(countryCode, sessionKey);

  return axios.create({
    timeout,
    httpAgent,
    httpsAgent: getOrCreateHttpsAgent(),
    proxy: proxyConfig,
    decompress: true,
    responseType: 'stream',
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
}

export async function requestHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<any> {
  try {
    let targetUrl: string;
    let countryCode: string | undefined;

    const key = process.env.PROXY_KEY;
    const proxyKey = req.headers['proxykey'] as string | undefined;

    if (key && proxyKey !== key) {
      return res.status(407).send('Missing or invalid PROXYKEY header.');
    }

    const hostname = req.headers['hostname'] as string | undefined;

    if (!hostname) {
      return res.status(400).send("Missing 'hostname' header.");
    }

    if (!isValidHostname(hostname)) {
      return res.status(400).send("Invalid 'hostname' header.");
    }

    const countryHeader = req.headers['x-country'] as string | undefined;
    if (countryHeader) {
      const retrievedCountryCode = getCountryCode(countryHeader);
      if (retrievedCountryCode) {
        countryCode = retrievedCountryCode;
      } else {
        return res.status(400).send("Invalid 'x-country' header.");
      }
    }

    const sessionKey = getSessionKey(req.headers.cookie);

    const query = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';
    targetUrl = `https://${hostname}${req.path}${query}`;

    let outgoingBody: any = req.body;
    const isEmptyObject =
      typeof outgoingBody === 'object' &&
      outgoingBody !== null &&
      Object.keys(outgoingBody).length === 0;
    if (
      (outgoingBody === undefined || outgoingBody === null || isEmptyObject) &&
      (req as any).rawBody?.length
    ) {
      const raw = (req as any).rawBody;
      try {
        outgoingBody = JSON.parse(raw.toString());
      } catch {
        outgoingBody = raw;
      }
    }

    // auth.roblox.com → ZenRows with geo-rotation (CSRF token fetching needs geo diversity)
    // Any other request with x-csrf-token (e.g. block API) → ZenRows, no geo lock (full global pool)
    // Everything else → Webshare primary, ZenRows fallback
    const isAuthEndpoint = hostname === 'auth.roblox.com';
    const hasCsrf = !!req.headers['x-csrf-token'];

    let response: AxiosResponse | undefined;
    if (isAuthEndpoint || hasCsrf) {
      const geoCountry = isAuthEndpoint ? nextZenRowsCountry() : undefined;
      console.log(`[ZenRows] Primary for ${hostname}${geoCountry ? ` (geo=${geoCountry})` : ' (global pool)'}`);
      response = await makeZenRowsRequest(req, targetUrl, outgoingBody, geoCountry);
      if (!response) {
        console.log(`[ZenRows] Failed for ${hostname}, falling back to Webshare...`);
        response = await makeRequest(req, 1, targetUrl, countryCode, outgoingBody, sessionKey);
      }
    } else {
      try {
        response = await makeRequest(req, 1, targetUrl, countryCode, outgoingBody, sessionKey);
      } catch (webshareErr: unknown) {
        console.log(`[ZenRows] Webshare failed for ${targetUrl}, trying ZenRows fallback...`);
        response = await makeZenRowsRequest(req, targetUrl, outgoingBody);
        if (!response) {
          throw webshareErr;
        }
      }
    }
    incrementRequestCount();

    if (response) {
      const hopByHopHeaders = [
        'connection',
        'keep-alive',
        'proxy-authenticate',
        'proxy-authorization',
        'te',
        'trailer',
        'transfer-encoding',
        'upgrade',
        'proxy-connection',
      ];

      const responseHeaders = { ...response.headers };

      hopByHopHeaders.forEach((header) => {
        delete responseHeaders[header];
        delete responseHeaders[header.toLowerCase()];
      });

      res.set(responseHeaders);

      const validStatus =
        typeof response.status === 'number' && response.status >= 100 && response.status <= 599
          ? response.status
          : 502;
      if (validStatus !== response.status) {
        console.warn(
          `Upstream returned invalid status (${response.status}); using ${validStatus} instead`
        );
      }
      res.status(validStatus);

      if (response.data && typeof (response.data as any).pipe === 'function') {
        console.log('Sending stream response');
        response.data.pipe(res);
      } else if (Buffer.isBuffer(response.data)) {
        console.log('Sending buffer response');
        res.type('application/octet-stream').send(response.data);
      } else if (typeof response.data === 'object' && response.data !== null) {
        let jsonLength: number | null = null;
        try {
          jsonLength = JSON.stringify(response.data).length;
        } catch (err: any) {
          console.warn(
            'Could not stringify response data for logging (possible circular structure)',
            err?.message || err
          );
        }

        if (jsonLength !== null) {
          console.log(`Sending JSON response: ${jsonLength} characters`);
        } else {
          console.log('Sending JSON response');
        }

        res.json(response.data);
      } else {
        const dataType = typeof response.data;
        console.log(`Sending other response type: ${dataType}`);

        if (dataType === 'number') {
          res.type('text/plain').send(String(response.data));
        } else {
          res.send(response.data);
        }
      }
    } else {
      res.status(500).send('Internal server error. Response is undefined.');
    }
  } catch (error: any) {
    incrementRequestCount();
    console.error('An error occurred in requestHandler:', error);
    next(error);
  }
}

export function healthHandler(_req: Request, res: Response) {
  res.json({
    status: 'OK',
    proxyCount: getProxyCount(),
    requestCount: getRequestCount(),
    zenRows: getZenRowsStats(),
  });
}

async function makeRequest(
  req: Request,
  initialAttempt: number,
  targetUrl: string,
  countryCode?: string,
  outgoingBody?: any,
  sessionKey?: string
): Promise<AxiosResponse | undefined> {
  let attempt = initialAttempt;
  let axiosInstance: AxiosInstance | null = null;
  let needsNewInstance = true;
  let useJsonMode = !sessionKey;

  while (attempt <= retries) {
    if (needsNewInstance) {
      if (sessionKey) {
        axiosInstance = createAxiosInstanceStream(countryCode, sessionKey);
        useJsonMode = false;
        console.log('Using stream mode for sticky session');
      } else if (
        targetUrl.includes('/v1/') ||
        targetUrl.includes('/v2/') ||
        targetUrl.includes('/api/')
      ) {
        axiosInstance = createAxiosInstance(countryCode);
        useJsonMode = true;
        console.log('Using JSON mode for API response');
      } else {
        axiosInstance = createAxiosInstanceStream(countryCode);
        useJsonMode = false;
        console.log('Using stream mode for non-API response');
      }
      needsNewInstance = false;
    }

    const sanitizedHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') sanitizedHeaders[k] = v;
      else if (Array.isArray(v)) sanitizedHeaders[k] = v.join(', ');
    }

    // Strip proxy-internal and proxy-revealing headers
    [
      'proxykey',
      'postman-token',
      'host',
      'hostname',
      'connection',
      'x-country',
      'x-session-id',
      'content-length',
      'accept-encoding',
      'content-encoding',
      'transfer-encoding',
      'te',
      'proxy-connection',
      'upgrade',
      'x-forwarded-for',
      'x-forwarded-host',
      'x-forwarded-proto',
      'x-real-ip',
      'via',
      'forwarded',
    ].forEach((header) => {
      delete sanitizedHeaders[header];
    });

    // Inject Chrome-like browser headers if not already present
    if (!sanitizedHeaders['user-agent']) {
      sanitizedHeaders['user-agent'] =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    }
    if (!sanitizedHeaders['accept']) {
      sanitizedHeaders['accept'] = 'application/json, text/plain, */*';
    }
    if (!sanitizedHeaders['accept-language']) {
      sanitizedHeaders['accept-language'] = 'en-US,en;q=0.9';
    }
    sanitizedHeaders['sec-ch-ua'] =
      '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"';
    sanitizedHeaders['sec-ch-ua-mobile'] = '?0';
    sanitizedHeaders['sec-ch-ua-platform'] = '"Windows"';
    sanitizedHeaders['sec-fetch-dest'] = 'empty';
    sanitizedHeaders['sec-fetch-mode'] = 'cors';
    sanitizedHeaders['sec-fetch-site'] = 'same-site';

    const config: AxiosRequestConfig = {
      url: targetUrl,
      method: req.method as AxiosRequestConfig['method'],
      headers: {
        ...sanitizedHeaders,
        host: new URL(targetUrl).host,
      },
      data: outgoingBody,
      validateStatus: () => true,
    };

    const proxyObj =
      axiosInstance?.defaults?.proxy && typeof axiosInstance.defaults.proxy === 'object'
        ? axiosInstance.defaults.proxy
        : null;
    const proxyIp = proxyObj?.host || '';
    const proxyHost = proxyObj ? `${proxyObj.host}:${proxyObj.port}` : 'unknown';

    try {
      if (!axiosInstance) {
        throw new Error('Axios instance not initialized');
      }

      const headers = config.headers as Record<string, string>;
      const cookie = headers.cookie || '';
      const csrf = headers['x-csrf-token'] || '';
      console.log(
        `[REQ] ${config.method} ${config.url} proxy=${proxyHost} cookie=${cookie ? `${cookie.slice(0, 20)}…` : 'none'} csrf=${csrf ? `${csrf.slice(0, 12)}…` : 'none'} attempt=${attempt}`
      );

      const t0 = Date.now();
      const response = await axiosInstance(config);
      const ms = Date.now() - t0;

      // Capture all response headers for every response
      const allResHeaders: Record<string, string> = {};
      for (const [h, v] of Object.entries(response.headers)) {
        if (v != null) allResHeaders[h] = String(v);
      }

      const isStream = response.data && typeof (response.data as { pipe?: unknown }).pipe === 'function';
      let bodyPreview: string;
      if (isStream) {
        bodyPreview = '[stream]';
      } else if (typeof response.data === 'object' && response.data !== null) {
        try { bodyPreview = JSON.stringify(response.data).slice(0, 300); } catch { bodyPreview = '[circular]'; }
      } else {
        bodyPreview = String(response.data).slice(0, 300);
      }
      console.log(`[RES] ${response.status} ${config.method} ${config.url} via ${proxyHost} in ${ms}ms`, allResHeaders, `| ${bodyPreview}`);

      if (response.status === 429) {
        incrementRequestCount();

        // Log every response header so nothing is missed
        const allResHeaders: Record<string, string> = {};
        for (const [h, v] of Object.entries(response.headers)) {
          if (v != null) allResHeaders[h] = String(v);
        }

        console.log(
          `[429] ${req.method} ${targetUrl} via ${proxyHost} in ${ms}ms (attempt ${attempt}/${retries})`,
          allResHeaders
        );

        if (sessionKey) {
          trackSession429(sessionKey, targetUrl);
          invalidateSession(sessionKey);
        }

        recreateHttpsAgentIfNeeded();
        needsNewInstance = true;
        attempt++;
        continue;
      }

      // Mark proxy as working on successful response
      if (proxyIp) markProxySuccess(proxyIp);

      console.log(`[${response.status}] ${req.method} ${targetUrl} via ${proxyHost}`);
      cleanIdleSockets();
      return response;
    } catch (error: any) {
      const code = error.code || '';
      const isConnReset = code === 'ECONNRESET' || code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || code === 'ENOTFOUND';

      console.error(`[ERR] ${req.method} ${targetUrl} via ${proxyHost} — ${code}: ${error.message} (attempt ${attempt}/${retries})`);

      // On connection errors, track failure and rotate IP immediately
      if (isConnReset) {
        if (proxyIp) markProxyFailure(proxyIp);
        if (sessionKey) {
          invalidateSession(sessionKey);
        }
        recreateHttpsAgentIfNeeded();
        needsNewInstance = true;
        attempt++;
        continue;
      }

      if (useJsonMode && attempt === 1) {
        console.log('JSON mode failed, trying stream mode...');
        useJsonMode = false;
        needsNewInstance = true;
        attempt = 1;
        continue;
      }

      if (axios.isAxiosError(error)) {
        if (error.response) {
          cleanIdleSockets();
          return error.response;
        }
      }

      if (attempt >= retries) {
        console.error(`Max retries reached for ${targetUrl}. Final error:`, error.message);
        throw error;
      }

      needsNewInstance = true;
      attempt++;
      continue;
    } finally {
      if (attempt > retries) {
        axiosInstance = null;
      }
    }
  }

  throw new Error('Max retries reached');
}

const ZENROWS_HEADERS_TO_STRIP = [
  'proxykey', 'postman-token', 'host', 'hostname', 'connection',
  'x-country', 'x-session-id', 'content-length', 'accept-encoding',
  'content-encoding', 'transfer-encoding', 'te', 'proxy-connection',
  'upgrade', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto',
  'x-real-ip', 'via', 'forwarded',
];

async function makeZenRowsRequest(
  req: Request,
  targetUrl: string,
  outgoingBody?: unknown,
  geoCountry?: string
): Promise<AxiosResponse | undefined> {
  const user = process.env.ZENROWS_USER || '';
  const basePass = process.env.ZENROWS_PASS || '';
  const pass = geoCountry ? `${basePass}_country-${geoCountry}` : basePass;
  const host = process.env.ZENROWS_HOST || 'superproxy.zenrows.com';
  const port = parseInt(process.env.ZENROWS_PORT || '1337', 10);

  if (!user || !pass) {
    console.warn('[ZenRows] No credentials configured — skipping fallback.');
    return undefined;
  }

  zenRowsAttempts++;

  const sanitizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === 'string') sanitizedHeaders[k] = v;
    else if (Array.isArray(v)) sanitizedHeaders[k] = v.join(', ');
  }
  ZENROWS_HEADERS_TO_STRIP.forEach((h) => { delete sanitizedHeaders[h]; });

  if (!sanitizedHeaders['user-agent']) {
    sanitizedHeaders['user-agent'] =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  }
  if (!sanitizedHeaders['accept']) sanitizedHeaders['accept'] = 'application/json, text/plain, */*';
  if (!sanitizedHeaders['accept-language']) sanitizedHeaders['accept-language'] = 'en-US,en;q=0.9';
  sanitizedHeaders['sec-ch-ua'] = '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"'; // eslint-disable-line dot-notation
  sanitizedHeaders['sec-ch-ua-mobile'] = '?0'; // eslint-disable-line dot-notation
  sanitizedHeaders['sec-ch-ua-platform'] = '"Windows"'; // eslint-disable-line dot-notation
  sanitizedHeaders['sec-fetch-dest'] = 'empty'; // eslint-disable-line dot-notation
  sanitizedHeaders['sec-fetch-mode'] = 'cors'; // eslint-disable-line dot-notation
  sanitizedHeaders['sec-fetch-site'] = 'same-site'; // eslint-disable-line dot-notation

  const instance = axios.create({
    timeout,
    proxy: { host, port, auth: { username: user, password: pass }, protocol: 'http' },
    decompress: true,
    responseType: 'json',
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });

  let lastResponse: AxiosResponse | undefined;

  for (let attempt = 1; attempt <= RATE_LIMIT_MAX_RETRIES; attempt++) {
    try {
      const response = await instance({
        url: targetUrl,
        method: req.method as AxiosRequestConfig['method'],
        headers: { ...sanitizedHeaders, host: new URL(targetUrl).host },
        data: outgoingBody,
        validateStatus: () => true,
      });

      if (response.status === 429) {
        const resetSecs = parseInt((response.headers['x-ratelimit-reset'] as string) || '1', 10);

        if (resetSecs <= RATE_LIMIT_INLINE_RETRY_MAX_RESET_S && attempt < RATE_LIMIT_MAX_RETRIES) {
          // Short window — wait out the reset and retry transparently.
          // Jitter spreads concurrent retries so they don't all fire simultaneously.
          const jitterMs = Math.floor(Math.random() * 300);
          const waitMs = resetSecs * 1000 + jitterMs;
          console.log(
            `[ZenRows] 429 ${req.method} ${targetUrl} — reset in ${resetSecs}s, waiting ${waitMs}ms (attempt ${attempt}/${RATE_LIMIT_MAX_RETRIES})`
          );
          lastResponse = response;
          await sleep(waitMs);
          continue;
        }

        // Long window (e.g. block API w=60) or retries exhausted — surface to caller.
        zenRowsFailure++;
        const resHeaders: Record<string, string> = {};
        for (const [h, v] of Object.entries(response.headers)) {
          if (v != null) resHeaders[h] = String(v);
        }
        console.log(`[ZenRows] OK ${response.status} ${req.method} ${targetUrl}`, resHeaders, `| body: ${JSON.stringify(response.data).slice(0, 500)}`);
        return response;
      }

      const ok = response.status < 500;
      if (ok) zenRowsSuccess++; else zenRowsFailure++;

      const resHeaders: Record<string, string> = {};
      for (const [h, v] of Object.entries(response.headers)) {
        if (v != null) resHeaders[h] = String(v);
      }

      const bodySnippet = typeof response.data === 'object'
        ? JSON.stringify(response.data).slice(0, 500)
        : String(response.data).slice(0, 500);
      console.log(`[ZenRows] ${ok ? 'OK' : 'ERR'} ${response.status} ${req.method} ${targetUrl}`, resHeaders, `| body: ${bodySnippet}`);
      return response;
    } catch (err: unknown) {
      zenRowsFailure++;
      console.error(`[ZenRows] Failed: ${err instanceof Error ? err.message : String(err)}`);
      return undefined;
    }
  }

  // Retries exhausted — return last 429 so caller can decide what to do.
  console.warn(`[ZenRows] Rate limit retries exhausted for ${req.method} ${targetUrl}`);
  return lastResponse;
}
