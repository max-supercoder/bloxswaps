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
} from './proxy-pool.js';

const timeout: number = parseInt(process.env.TIMEOUT || '120000');
const retries: number = parseInt(process.env.RETRIES || '3');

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

    const response = await makeRequest(req, 1, targetUrl, countryCode, outgoingBody, sessionKey);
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
  res.json({ status: 'OK', proxyCount: getProxyCount(), requestCount: getRequestCount() });
}

export async function debugProxyHandler(_req: Request, res: Response) {
  const results: Record<string, any> = {};
  const instance = createAxiosInstance();

  // Test 1: httpbin (general proxy connectivity)
  try {
    const httpbinRes = await instance.get('https://httpbin.org/get', {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      validateStatus: () => true,
    });
    results.httpbin = { status: httpbinRes.status, origin: httpbinRes.data?.origin };
  } catch (error: any) {
    results.httpbin = { error: error.message, code: error.code };
  }

  // Test 2: Roblox API through proxy
  try {
    const robloxRes = await instance.get('https://users.roblox.com/v1/users/1', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json',
        host: 'users.roblox.com',
      },
      validateStatus: () => true,
    });
    results.roblox = { status: robloxRes.status, body: robloxRes.data };
  } catch (error: any) {
    results.roblox = { error: error.message, code: error.code };
  }

  // Test 3: Roblox API WITHOUT proxy (direct from container)
  try {
    const directRes = await axios.get('https://users.roblox.com/v1/users/1', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json',
      },
      timeout: 10000,
      validateStatus: () => true,
    });
    results.robloxDirect = { status: directRes.status, body: directRes.data };
  } catch (error: any) {
    results.robloxDirect = { error: error.message, code: error.code };
  }

  res.json(results);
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

    const sanitizedHeaders: Record<string, any> = {
      ...req.headers,
    };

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
      'x-forwarded-proto',
      'x-forwarded-port',
      'x-amzn-trace-id',
      'referer',
    ].forEach((header) => {
      delete sanitizedHeaders[header];
    });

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

    try {
      if (!axiosInstance) {
        throw new Error('Axios instance not initialized');
      }

      console.log('Outgoing request:', {
        url: config.url,
        method: config.method,
        headers: config.headers,
        body: config.data,
        bodyType: typeof config.data,
        proxy: axiosInstance.defaults.proxy,
      });

      const response = await axiosInstance(config);

      console.log('Upstream response:', {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: typeof response.data === 'object' ? JSON.stringify(response.data).slice(0, 500) : String(response.data).slice(0, 500),
      });

      if (response.status === 429) {
        incrementRequestCount();

        if (sessionKey) {
          invalidateSession(sessionKey);
        }

        recreateHttpsAgentIfNeeded();
        needsNewInstance = true;
        attempt++;
        continue;
      }

      cleanIdleSockets();
      return response;
    } catch (error: any) {
      console.error(`Attempt ${attempt}/${retries} failed for ${targetUrl}:`, {
        message: error.message,
        code: error.code,
        status: error.response?.status,
        proxyHost:
          axiosInstance?.defaults?.proxy && typeof axiosInstance.defaults.proxy === 'object'
            ? axiosInstance.defaults.proxy.host
            : 'unknown',
        isAxiosError: axios.isAxiosError(error),
        errorType: error.constructor.name,
        useJsonMode,
      });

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
