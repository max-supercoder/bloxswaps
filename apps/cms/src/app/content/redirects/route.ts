import type { NextRequest } from "next/server";
import {
  badRequest,
  contentJson,
  contentNotFound,
} from "../../../lib/content/response";
import { findRedirect } from "../../../lib/content/taxonomy";

/// Only ever hit on a 404, so there is no traffic to protect and the consumer leaves it uncached.
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path");
  if (!path) return badRequest("path is required");

  const redirect = await findRedirect(path);
  if (!redirect) return contentNotFound(`No redirect for ${path}`);

  return contentJson(redirect);
}
