import type { Page, PostTranslation } from "@bloxswaps/database";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { REVALIDATE_TIMEOUT_MS } from "./content.constants";

interface PostTarget {
  locale: PostTranslation["locale"];
  slug: PostTranslation["slug"];
}

/**
 * Purges the web app's cache when published content changes. The blog pages are ISR, so without
 * this call an editor's publish would not reach readers until that window expires.
 */
@Injectable()
export class ContentRevalidateService implements OnModuleInit {
  private readonly logger = new Logger(ContentRevalidateService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Missing config makes every publish quietly fail to reach readers, and the symptom an editor
   * reports is "the CMS is slow" rather than "the deployment is misconfigured". Say it once at
   * boot, where a deploy log will show it, instead of burying a warning in request logs.
   */
  onModuleInit() {
    if (this.config) return;

    this.logger.error(
      "WEB_APP_URL and REVALIDATE_SECRET are not both set — publishing will not refresh the public site, which keeps serving cached pages until their ISR window expires",
    );
  }

  /** Both are needed to reach the web app, so they are read as one value rather than two. */
  private get config() {
    const webUrl = this.configService.get<string>("WEB_APP_URL");
    const secret = this.configService.get<string>("REVALIDATE_SECRET");

    return webUrl && secret ? { webUrl, secret } : null;
  }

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
    // Already reported at boot — logging it per publish would only bury that one message.
    const config = this.config;
    if (!config) return;

    try {
      const response = await fetch(`${config.webUrl}/api/revalidate/content`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          secret: config.secret,
        },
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
