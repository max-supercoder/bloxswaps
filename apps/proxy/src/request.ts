import type { AxiosResponse } from "axios";
import type { NextFunction, Request, Response } from "express";

import { getCountryCode } from "./constants/countries.js";
import { isValidHostname } from "./constants/hostnames.js";
import {
  getProxyCount,
  getRequestCount,
  getSessionKey,
  incrementRequestCount,
} from "./proxy-pool.js";
import { makeWebshareRequest } from "./webshare.js";
import { getZenRowsStats, makeZenRowsRequest, nextGeoCountry } from "./zenrows.js";

type RawBodyRequest = Request & { rawBody?: Buffer };

export async function requestHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    let targetUrl: string;
    let countryCode: string | undefined;

    const key = process.env.PROXY_KEY;
    const proxyKey = req.headers.proxykey as string | undefined;
    if (key && proxyKey !== key)
      return void res.status(407).send("Missing or invalid PROXYKEY header.");

    const hostname = req.headers.hostname as string | undefined;
    if (!hostname) return void res.status(400).send("Missing 'hostname' header.");
    if (!isValidHostname(hostname)) return void res.status(400).send("Invalid 'hostname' header.");

    const countryHeader = req.headers["x-country"] as string | undefined;
    if (countryHeader) {
      const retrievedCountryCode = getCountryCode(countryHeader);
      if (retrievedCountryCode) countryCode = retrievedCountryCode;
      else return void res.status(400).send("Invalid 'x-country' header.");
    }

    const sessionKey = getSessionKey(req.headers.cookie);
    const query = req.url.includes("?") ? req.url.substring(req.url.indexOf("?")) : "";
    targetUrl = `https://${hostname}${req.path}${query}`;

    const rawReq = req as RawBodyRequest;
    // biome-ignore lint/suspicious/noExplicitAny: req.body is typed as any by Express
    let outgoingBody: any = req.body;
    const isEmptyObject =
      typeof outgoingBody === "object" &&
      outgoingBody !== null &&
      Object.keys(outgoingBody as Record<string, unknown>).length === 0;
    if (
      (outgoingBody === undefined || outgoingBody === null || isEmptyObject) &&
      rawReq.rawBody?.length
    ) {
      try {
        outgoingBody = JSON.parse(rawReq.rawBody.toString());
      } catch {
        outgoingBody = rawReq.rawBody;
      }
    }

    // auth.roblox.com → ZenRows with geo-rotation (CSRF token fetching needs geo diversity)
    // Any other request with x-csrf-token (e.g. block API) → ZenRows, no geo lock (full global pool)
    // Everything else → Webshare primary, ZenRows fallback
    const isAuthEndpoint = hostname === "auth.roblox.com";
    const hasCsrf = !!req.headers["x-csrf-token"];

    let response: AxiosResponse | undefined;
    if (isAuthEndpoint || hasCsrf) {
      const geoCountry = isAuthEndpoint ? nextGeoCountry() : undefined;
      response = await makeZenRowsRequest(req, targetUrl, outgoingBody, geoCountry);
      if (!response)
        response = await makeWebshareRequest(
          req,
          1,
          targetUrl,
          countryCode,
          outgoingBody,
          sessionKey,
        );
    } else {
      try {
        response = await makeWebshareRequest(
          req,
          1,
          targetUrl,
          countryCode,
          outgoingBody,
          sessionKey,
        );
      } catch (webshareErr: unknown) {
        response = await makeZenRowsRequest(req, targetUrl, outgoingBody);
        if (!response) throw webshareErr;
      }
    }
    incrementRequestCount();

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

      const validStatus =
        typeof response.status === "number" && response.status >= 100 && response.status <= 599
          ? response.status
          : 502;
      if (validStatus !== response.status)
        console.warn(
          `Upstream returned invalid status (${response.status}); using ${validStatus} instead`,
        );
      res.status(validStatus);

      const data = response.data as unknown;
      if (data && typeof (data as { pipe?: unknown }).pipe === "function") {
        (data as NodeJS.ReadableStream).pipe(res);
      } else if (Buffer.isBuffer(data)) {
        res.type("application/octet-stream").send(data);
      } else if (typeof data === "object" && data !== null) {
        res.json(data);
      } else {
        if (typeof data === "number") res.type("text/plain").send(String(data));
        else res.send(data as string);
      }
    } else {
      res.status(500).send("Internal server error. Response is undefined.");
    }
  } catch (error: unknown) {
    incrementRequestCount();
    console.error("An error occurred in requestHandler:", error);
    next(error);
  }
}

export function healthHandler(_req: Request, res: Response): void {
  res.json({
    status: "OK",
    proxyCount: getProxyCount(),
    requestCount: getRequestCount(),
    zenRows: getZenRowsStats(),
  });
}
