import { NextResponse } from "next/server";
import { UnauthorizedAppRequest, verifyAppRequest } from "./verify-app-request";

interface AppRouteContext {
  body: Record<string, unknown>;
}

export class InvalidAppRequest extends Error {}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unexpected error";

const errorStatus = (error: unknown) => {
  if (error instanceof UnauthorizedAppRequest) return 401;
  if (error instanceof InvalidAppRequest) return 400;
  return 500;
};

function parseBody(rawBody: string): Record<string, unknown> {
  if (!rawBody) return {};

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new InvalidAppRequest("Body is not valid JSON");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
    throw new InvalidAppRequest("Body must be a JSON object");

  return parsed as Record<string, unknown>;
}

/**
 * Wraps an app route: verifies the signed request, then runs the handler and
 * maps thrown errors onto responses. Routes are POST-only, since the signature
 * covers the path without its query string.
 */
export async function handleAppRequest<T>(
  request: Request,
  handler: (context: AppRouteContext) => Promise<T>,
): Promise<NextResponse> {
  const rawBody = await request.text();

  try {
    verifyAppRequest(request, rawBody);
    return NextResponse.json(await handler({ body: parseBody(rawBody) }));
  } catch (error) {
    return NextResponse.json(
      { message: errorMessage(error) },
      { status: errorStatus(error) },
    );
  }
}

export function requireEntryId(body: Record<string, unknown>): string {
  const entryId = body.entryId;
  if (typeof entryId !== "string" || !entryId)
    throw new InvalidAppRequest("entryId is required");
  return entryId;
}
