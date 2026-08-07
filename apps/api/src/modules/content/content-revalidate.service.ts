import type { Page, PostTranslation } from "@bloxswaps/database";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { REVALIDATE_TIMEOUT_MS } from "./content.constants";

interface PostTarget {
  locale: PostTranslation["locale"];
  slug: PostTranslation["slug"];
}

/**
 * Purges the web app's cache when published content changes. The blog pages are ISR with a 24h
 * window, so without this call an editor's publish would not reach readers until that expires.
 */
@Injectable()
export class ContentRevalidateService {
  private readonly logger = new Logger(ContentRevalidateService.name);

  constructor(private readonly configService: ConfigService) {}

  /** Refreshes the given post pages and their locales' blog indexes. */
  revalidatePosts(targets: PostTarget[]) {
    if (!targets.length) return;
    return this.send({ targets });
  }

  /** Refreshes a CMS-managed route in every locale after its copy, meta or FAQs change. */
  revalidatePages(paths: Page["path"][]) {
    if (!paths.length) return;
    return this.send({ paths });
  }

  /** Refreshes every content cache — for deletes and author/category edits. */
  revalidateAll() {
    return this.send({ all: true });
  }

  /**
   * A failed purge must not fail the publish that triggered it: the content is already committed,
   * and the ISR window still refreshes the page eventually. It is logged loudly instead so a
   * misconfigured secret or URL is visible rather than silently serving stale pages.
   */
  private async send(body: {
    all?: boolean;
    targets?: PostTarget[];
    paths?: Page["path"][];
  }) {
    const webUrl = this.configService.get<string>("WEB_APP_URL");
    const secret = this.configService.get<string>("REVALIDATE_SECRET");

    if (!webUrl || !secret) {
      this.logger.warn(
        "WEB_APP_URL or REVALIDATE_SECRET is not set — the public site will serve stale content until its ISR window expires",
      );
      return;
    }

    try {
      const response = await fetch(`${webUrl}/api/revalidate/content`, {
        method: "POST",
        headers: { "Content-Type": "application/json", secret },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
      });

      if (!response.ok)
        throw new Error(`${response.status} ${response.statusText}`);
    } catch (error) {
      this.logger.error(
        `Failed to revalidate the web cache: ${(error as Error).message}`,
      );
    }
  }
}
