import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";
import crypto from "crypto";
import dotenv from "dotenv";
import express, { NextFunction, Request, Response } from "express";
import http from "http";
import https from "https";
import morgan from "morgan";

import { getCountryCode } from "./constants/countries.js";
import { isValidHostname } from "./constants/hostnames.js";

dotenv.config();

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(morgan("combined"));

// Increased timeout for better handling of large responses
const timeout: number = parseInt(process.env.TIMEOUT || "120000"); // Increased from 50000 to 120000
const retries: number = parseInt(process.env.RETRIES || "3");
const port: string | number = process.env.PORT || "3000";

const isLocal = process.env.NODE_ENV === "development";
app.set("subdomain offset", isLocal ? 0 : 1);

// Webshare single rotating proxy configuration
// Expected envs (see .env.example):
// - PROXY_HOST (e.g. p.webshare.io)
// - PROXY_PORT (e.g. 80)
// - PROXY_USERNAME_BASE (your Webshare username prefix)
// - PROXY_PASSWORD (your Webshare password)
// - PROXY_COUNTRY (optional default country code, e.g. eg)
const proxyHost = process.env.PROXY_HOST || "p.webshare.io";
const proxyPort = Number(process.env.PROXY_PORT || 80);
const proxyUsernameBase = process.env.PROXY_USERNAME_BASE || process.env.PROXY_USERNAME || "";
const proxyPassword = process.env.PROXY_PASSWORD || "";
const defaultProxyCountry = process.env.PROXY_COUNTRY;

let requestCount = 0;

/**
 * Function to get proxy credentials with optional country code.
 * @param countryCode - The ISO 3166-1 alpha-2 country code or "all".
 * @returns The proxy configuration object for Axios.
 */
function getProxyCredentials(countryCode?: string) {
  if (!proxyHost || !proxyPort || !proxyUsernameBase || !proxyPassword) {
    throw new Error("Proxy configuration incomplete. Please set PROXY_HOST, PROXY_PORT, PROXY_USERNAME_BASE and PROXY_PASSWORD.");
  }

  // Webshare rotating proxy requires the country to be part of the username.
  // Format: <base>-<CC>-rotate  or  <base>-rotate (for any country)
  const cc = (countryCode && countryCode !== "all")
    ? countryCode
    : (defaultProxyCountry || "");
  const username = cc
    ? `${proxyUsernameBase}-${cc.toUpperCase()}-rotate`
    : `${proxyUsernameBase}-rotate`;

  const proxyConfig = {
    protocol: "http", // Webshare rotating proxy over HTTP (CONNECT for HTTPS targets)
    host: proxyHost,
    port: proxyPort,
    auth: {
      username,
      password: proxyPassword,
    },
  } as const;

  console.log(`Using proxy ${proxyConfig.host}:${proxyConfig.port} (user ${username}) for request ${requestCount}`);
  return proxyConfig as any;
}

const nodeOrderedCipherList = crypto.constants.defaultCipherList.split(":");
const fixedCipherList = nodeOrderedCipherList.slice(0, 3);

// Create reusable agents to prevent memory leaks with increased timeouts
const httpAgent = new http.Agent({
  keepAlive: true,
  timeout: 120000, // Increased from 60000
  maxSockets: 50, // Increased from 20
  maxFreeSockets: 10, // Increased from 5
  keepAliveMsecs: 30000, // Increased from 15000
  scheduling: 'fifo'
});

let httpsAgent: https.Agent;
let lastAgentRecreation = 0;
const AGENT_RECREATION_THROTTLE = 30000; // Only recreate agent once per 30 seconds

// Helper function to clean idle sockets from both agents
function cleanIdleSockets() {
  if (httpAgent && typeof (httpAgent as any).destroyIdleSockets === 'function') {
    (httpAgent as any).destroyIdleSockets();
  }
  if (httpsAgent && typeof (httpsAgent as any).destroyIdleSockets === 'function') {
    (httpsAgent as any).destroyIdleSockets();
  }
}

// Periodic cleanup of idle sockets (backup for low-traffic periods)
setInterval(cleanIdleSockets, 120000); // Increased from 60000 to 120000

function shuffleCipherList() {
  const shuffledCipherList = nodeOrderedCipherList
    .slice(3)
    .map((cipher) => ({ cipher, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ cipher }) => cipher);

  return [...fixedCipherList, ...shuffledCipherList].join(":");
}

function createHttpsAgent() {
  return new https.Agent({
    keepAlive: true,
    rejectUnauthorized: false,
    ciphers: shuffleCipherList(),
    honorCipherOrder: true,
    minVersion: "TLSv1.2",
    maxVersion: "TLSv1.3",
    maxSockets: 50, // Increased from 20
    maxFreeSockets: 10, // Increased from 5
    keepAliveMsecs: 30000, // Increased from 15000
    scheduling: 'fifo'
  });
}

function getOrCreateHttpsAgent() {
  if (!httpsAgent) {
    httpsAgent = createHttpsAgent();
  }
  return httpsAgent;
}

/**
 * Creates a new Axios instance with JSON response type for API endpoints
 * @param countryCode - Optional country code to modify proxy credentials.
 * @returns Configured Axios instance.
 */
function createAxiosInstance(countryCode?: string): AxiosInstance {
  const proxyConfig = getProxyCredentials(countryCode);

  return axios.create({
    timeout: timeout,
    httpAgent: httpAgent,
    httpsAgent: getOrCreateHttpsAgent(),
    proxy: proxyConfig,
    decompress: true,
    responseType: "json", // Use JSON response type to get complete objects
    maxContentLength: Infinity, // Allow unlimited content length
    maxBodyLength: Infinity, // Allow unlimited body length
  });
}

/**
 * Creates a new Axios instance with stream response type for non-JSON content
 * @param countryCode - Optional country code to modify proxy credentials.
 * @returns Configured Axios instance.
 */
function createAxiosInstanceStream(countryCode?: string): AxiosInstance {
  const proxyConfig = getProxyCredentials(countryCode);

  return axios.create({
    timeout: timeout,
    httpAgent: httpAgent,
    httpsAgent: getOrCreateHttpsAgent(),
    proxy: proxyConfig,
    decompress: true,
    responseType: "stream", // Use stream for non-JSON content
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
}

app.get("/health", (_req: Request, res: Response) => {
  res.send("OK");
});


/**
 * Main request handler for processing and proxying requests.
 * @param req - The Express Request object.
 * @param res - The Express Response object.
 * @param next - The Express NextFunction.
 */
async function requestHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<any> {
  try {
    let targetUrl: string;
    let countryCode: string | undefined;

    const key = process.env.KEY;
    const proxyKey = req.headers["proxykey"] as string | undefined;

    if (key && proxyKey !== key) {
      return res.status(407).send("Missing or invalid PROXYKEY header.");
    }

    const hostname = req.headers["hostname"] as string | undefined;

    if (!hostname) {
      return res.status(400).send("Missing 'hostname' header.");
    }

    if (!isValidHostname(hostname)) {
      return res.status(400).send("Invalid 'hostname' header.");
    }

    const countryHeader = req.headers["x-country"] as string | undefined;
    if (countryHeader) {
      const retrievedCountryCode = getCountryCode(countryHeader);
      if (retrievedCountryCode) {
        countryCode = retrievedCountryCode;
      } else {
        return res.status(400).send("Invalid 'x-country' header.");
      }
    }

    const query = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';
    targetUrl = `https://${hostname}${req.path}${query}`;

    const response = await makeRequest(req, 1, targetUrl, countryCode);
    requestCount++;

    if (response) {
      const hopByHopHeaders = [
        "connection",
        "keep-alive",
        "proxy-authenticate",
        "proxy-authorization",
        "te",
        "trailer",
        "transfer-encoding",
        "upgrade",
        "proxy-connection",
      ];

      const responseHeaders = { ...response.headers };

      hopByHopHeaders.forEach((header) => {
        delete responseHeaders[header];
        delete responseHeaders[header.toLowerCase()];
      });

      res.set(responseHeaders);
      res.status(response.status);

      // Handle response based on type
      if (typeof response.data === 'object' && response.data !== null) {
        // JSON response - send as JSON
        console.log(`Sending JSON response: ${JSON.stringify(response.data).length} characters`);
        res.json(response.data);
      } else if (response.data && response.data.pipe) {
        // Stream response - pipe directly without buffering
        console.log('Sending stream response');
        response.data.pipe(res);
      } else {
        // Other response types
        console.log(`Sending other response type: ${typeof response.data}`);
        res.send(response.data);
      }
    } else {
      res.status(500).send("Internal server error. Response is undefined.");
    }
  } catch (error: any) {
    requestCount++;
    console.error("An error occurred in requestHandler:", error);
    next(error);
  }
}

app.all("*", requestHandler);

/**
 * Iterative function to handle retries and proxy rotation (prevents stack overflow).
 * @param req - The Express Request object.
 * @param initialAttempt - Initial attempt number.
 * @param targetUrl - The URL to forward the request to.
 * @param countryCode - Optional country code for proxy configuration.
 * @returns AxiosResponse or undefined.
 */
async function makeRequest(
  req: Request,
  initialAttempt: number,
  targetUrl: string,
  countryCode?: string
): Promise<AxiosResponse | undefined> {
  let attempt = initialAttempt;
  let axiosInstance: AxiosInstance | null = null;
  let needsNewInstance = true;
  let useJsonMode = true; // Default to JSON mode

  while (attempt <= retries) {
    // Only create new instance when needed (first attempt or after 429)
    if (needsNewInstance) {
      // Use JSON mode for API endpoints, stream mode for others
      if (targetUrl.includes('/v1/') || targetUrl.includes('/v2/') || targetUrl.includes('/api/')) {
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

    const config: AxiosRequestConfig = {
      url: targetUrl,
      method: req.method as AxiosRequestConfig["method"],
      headers: {
        ...req.headers,
        host: new URL(targetUrl).host,
      },
      data: req.body,
      validateStatus: () => true,
    };

    delete config.headers!["proxykey"];
    delete config.headers!["postman-token"];
    delete config.headers!["host"];
    delete config.headers!["connection"];
    delete config.headers!["x-country"];
    delete config.headers!["x-forwarded-for"];
    delete config.headers!["x-forwarded-proto"];
    delete config.headers!["x-forwarded-port"];
    delete config.headers!["x-amzn-trace-id"];
    delete config.headers!["hostname"];
    delete config.headers!["referer"];

    console.log("Forwarding request:", { url: config.url, method: config.method, headers: config.headers });

    try {
      if (!axiosInstance) {
        throw new Error("Axios instance not initialized");
      }

      const response = await axiosInstance(config);

      if (response.status === 429) {
        requestCount++;

        // Only recreate HTTPS agent if enough time has passed (throttle recreation)
        const now = Date.now();
        if (now - lastAgentRecreation > AGENT_RECREATION_THROTTLE) {
          // Use destroyIdleSockets if available (Node v18+), otherwise use destroy
          if (httpsAgent && typeof (httpsAgent as any).destroyIdleSockets === 'function') {
            (httpsAgent as any).destroyIdleSockets();
          } else if (httpsAgent) {
            httpsAgent.destroy();
          }

          // Create new HTTPS agent with shuffled cipher list for 429 retries
          httpsAgent = createHttpsAgent();
          lastAgentRecreation = now;
          needsNewInstance = true; // Force new instance creation
        }

        attempt++;
        continue; // Continue to next iteration instead of recursive call
      }

      // Clean idle sockets after successful response
      cleanIdleSockets();
      return response;
    } catch (error: any) {
      console.error(`Attempt ${attempt}/${retries} failed for ${targetUrl}:`, {
        message: error.message,
        code: error.code,
        status: error.response?.status,
        proxyHost: axiosInstance?.defaults?.proxy && typeof axiosInstance.defaults.proxy === 'object' ? axiosInstance.defaults.proxy.host : 'unknown',
        isAxiosError: axios.isAxiosError(error),
        errorType: error.constructor.name,
        useJsonMode: useJsonMode
      });

      // If JSON mode failed, try stream mode
      if (useJsonMode && attempt === 1) {
        console.log('JSON mode failed, trying stream mode...');
        useJsonMode = false;
        needsNewInstance = true;
        attempt = 1; // Reset attempt counter
        continue;
      }

      if (axios.isAxiosError(error)) {
        if (error.response) {
          // Clean idle sockets after error response too
          cleanIdleSockets();
          return error.response;
        }
      }

      // If this is the last attempt, throw the error
      if (attempt >= retries) {
        console.error(`Max retries reached for ${targetUrl}. Final error:`, error.message);
        throw error;
      }

      attempt++;
      continue; // Try again on next iteration
    } finally {
      // Only clear reference on final exit, not on retries
      if (attempt > retries) {
        axiosInstance = null;
      }
    }
  }

  throw new Error("Max retries reached");
}

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Express error handler:", err);
  res.status(500).send("Internal Server Error");
});

const server = app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

server.on('error', (err: any) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use`);
    process.exit(1);
  }
  throw err;
});

// Graceful shutdown handling
function gracefulShutdown(_signal: string) {
  server.close((err) => {
    if (err) {
      console.error('Error during server shutdown:', err);
      process.exit(1);
    }

    // Close HTTP and HTTPS agents - prefer destroyIdleSockets if available
    if (httpAgent) {
      if (typeof (httpAgent as any).destroyIdleSockets === 'function') {
        (httpAgent as any).destroyIdleSockets();
      } else {
        httpAgent.destroy();
      }
    }

    if (httpsAgent) {
      if (typeof (httpsAgent as any).destroyIdleSockets === 'function') {
        (httpsAgent as any).destroyIdleSockets();
      } else {
        httpsAgent.destroy();
      }
    }

    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
}

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});
