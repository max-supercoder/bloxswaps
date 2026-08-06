import { env } from "@app/env";
import { handleAppRequest, requireEntryId } from "@app/lib/app-route";
import * as cma from "@app/lib/contentful/cma";
import { localeCodeOf } from "@app/lib/contentful/translate-blog";
import { requestRevalidate } from "@app/lib/revalidate-client";
import type { Locale } from "@bloxswaps/common";

/** Publishes one entry — the draft/changed translations the panel surfaces. */
export async function POST(request: Request) {
  return handleAppRequest(request, async ({ body }) => {
    const entryId = requireEntryId(body);
    const cmaToken = env.managementToken;

    const entry = await cma.getEntry(entryId, cmaToken);
    await cma.publishEntry(entryId, entry.sys.version, cmaToken);

    const locale = localeCodeOf(entry);
    const slug = entry.fields.slug?.["en-US"];
    if (entry.sys.contentType?.sys.id !== "blog" || !locale || !slug)
      return { revalidated: [] };

    return {
      revalidated: await requestRevalidate({
        targets: [{ locale: locale as Locale, slug }],
      }),
    };
  });
}
