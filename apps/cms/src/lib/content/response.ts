import { NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "../../constants/content";

/// The public site unwraps `{ data }`, so every read endpoint has to ship the envelope.
export const contentJson = (data: unknown) => NextResponse.json({ data });

/// A miss is an ordinary outcome — the consumer turns 404 into `notFound()`, and only other
/// non-2xx statuses make it throw.
export const contentNotFound = (message: string) =>
  NextResponse.json({ message }, { status: 404 });

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
});

/// Throws a ZodError on nonsense input; the route turns that into a 400.
export const parsePagination = (searchParams: URLSearchParams) =>
  paginationSchema.parse({
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });

export const badRequest = (message: string) =>
  NextResponse.json({ message }, { status: 400 });
