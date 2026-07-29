import { env } from "@app/env";
import type { CanonicalRequest } from "@contentful/node-apps-toolkit";
import { verifyRequest } from "@contentful/node-apps-toolkit";

// Contentful signs with a timestamp; anything older than this is a replay.
const REQUEST_TTL_SECONDS = 60;

export class UnauthorizedAppRequest extends Error {}

export interface AppRequestContext {
  userId: string;
  spaceId: string;
  environmentId: string;
}

/**
 * Verifies a request signed by the Contentful sidebar via
 * `sdk.cma.appSignedRequest.create`. The signature covers method, path and
 * body, so the caller must pass the exact raw body string it received.
 */
export function verifyAppRequest(
  request: Request,
  rawBody?: string,
): AppRequestContext {
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  const canonicalRequest: CanonicalRequest = {
    method: request.method as CanonicalRequest["method"],
    path: new URL(request.url).pathname,
    headers,
    ...(rawBody ? { body: rawBody } : {}),
  };

  let valid: boolean;
  try {
    valid = verifyRequest(
      env.appSigningSecret,
      canonicalRequest,
      REQUEST_TTL_SECONDS,
    );
  } catch {
    throw new UnauthorizedAppRequest("Could not verify app request signature");
  }
  if (!valid) throw new UnauthorizedAppRequest("Invalid app request signature");

  const spaceId = headers["x-contentful-space-id"];
  const environmentId = headers["x-contentful-environment-id"];
  const userId = headers["x-contentful-user-id"];

  if (spaceId !== env.contentfulSpaceId)
    throw new UnauthorizedAppRequest(
      `Request from unexpected space ${spaceId}`,
    );
  if (environmentId !== env.contentfulEnvironment)
    throw new UnauthorizedAppRequest(
      `Request from unexpected environment ${environmentId}`,
    );
  if (!userId)
    throw new UnauthorizedAppRequest("Request is missing Contentful context");

  return { userId, spaceId, environmentId };
}
