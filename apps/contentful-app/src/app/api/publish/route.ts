import { env } from "@app/env";
import {
  handleAppRequest,
  InvalidAppRequest,
  requireEntryId,
} from "@app/lib/app-route";
import * as cma from "@app/lib/contentful/cma";
import { findConfig, localeCodeOf } from "@app/lib/contentful/translate-blog";
import { requestRevalidate } from "@app/lib/revalidate-client";
import type { Locale } from "@bloxswaps/common";

/** Publishes one entry — the draft/changed translations the panel surfaces. */
export async function POST(request: Request) {
  return handleAppRequest(request, async ({ body }) => {
    const entryId = requireEntryId(body);
    const cmaToken = env.managementToken;

    const entry = await cma.getEntry(entryId, cmaToken);
    // The management token can write anything in the space, so the entry id
    // from the request is held to the content types this panel manages.
    const config = findConfig(entry);
    if (!config)
      throw new InvalidAppRequest(
        "This panel does not manage entries of that content type",
      );

    await cma.publishEntry(entryId, entry.sys.version, cmaToken);

    const locale = localeCodeOf(entry);
    const slug = entry.fields.slug?.["en-US"];
    if (config.contentType !== "blog" || !locale || !slug)
      return { revalidated: [] };

    return {
      revalidated: await requestRevalidate({
        targets: [{ locale: locale as Locale, slug }],
      }),
    };
  });
}
