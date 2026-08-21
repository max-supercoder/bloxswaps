import { env } from "@cms/env.mts";
import { REVALIDATE_TIMEOUT_MS } from "../../constants/content";

interface PostTarget {
  locale: string;
  slug: string;
}

/** Both are needed to reach the web app, so they are read as one value rather than two. */
const config = () =>
  env.WEB_APP_URL && env.REVALIDATE_SECRET
    ? { webUrl: env.WEB_APP_URL, secret: env.REVALIDATE_SECRET }
    : null;

/**
 * Purges the web app's cache when published content changes. The blog pages are ISR, so without
 * this call an editor's publish would not reach readers until that window expires.
 *
 * A failed purge must not fail the save that triggered it: the content is already committed, and
 * the ISR window still refreshes the page eventually. It is logged loudly instead, so a
 * misconfigured secret or URL is visible rather than silently serving stale pages.
 */
async function send(body: {
  all?: boolean;
  targets?: PostTarget[];
  paths?: string[];
}) {
  const settings = config();
  if (!settings) {
    console.error(
      "WEB_APP_URL and REVALIDATE_SECRET are not both set — the public site keeps serving cached pages until their ISR window expires",
    );
    return;
  }

  try {
    const response = await fetch(`${settings.webUrl}/api/revalidate/content`, {
      method: "POST",
      headers: { "Content-Type": "application/json", secret: settings.secret },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
    });

    if (!response.ok)
      throw new Error(`${response.status} ${response.statusText}`);
  } catch (error) {
    console.error(
      `Failed to revalidate the web cache: ${(error as Error).message}`,
    );
  }
}

/// Refreshes the given post pages and their locales' blog indexes.
export const revalidatePosts = (targets: PostTarget[]) =>
  targets.length ? send({ targets }) : undefined;

/// Refreshes a CMS-managed route in every locale after its copy, meta or FAQs change.
export const revalidatePages = (paths: string[]) =>
  paths.length ? send({ paths }) : undefined;

/// Refreshes every content cache — for deletes and author or category edits.
export const revalidateAll = () => send({ all: true });
