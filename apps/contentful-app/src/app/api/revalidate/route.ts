import { env } from "@app/env";
import { handleAppRequest, requireEntryId } from "@app/lib/app-route";
import { resolveSourceMesh } from "@app/lib/contentful/blog-translation-status";
import * as cma from "@app/lib/contentful/cma";
import { localeCodeOf } from "@app/lib/contentful/translate-blog";
import { type BlogTarget, requestRevalidate } from "@app/lib/revalidate-client";
import type { Locale } from "@bloxswaps/common";

export async function POST(request: Request) {
  return handleAppRequest(request, async ({ body }) => {
    const cmaToken = env.managementToken;
    const entry = await cma.getEntry(requireEntryId(body), cmaToken);

    // Only blog pages have the slug-based revalidation endpoint. Category and
    // author caches are busted by the Contentful publish webhook instead.
    if (entry.sys.contentType?.sys.id !== "blog") return { revalidated: [] };

    const { source, alternates } = await resolveSourceMesh(entry, cmaToken);

    const targets = [source, ...alternates].flatMap<BlogTarget>((item) => {
      const locale = localeCodeOf(item);
      const slug = item.fields.slug?.["en-US"];
      return locale && slug ? [{ locale: locale as Locale, slug }] : [];
    });

    return { revalidated: await requestRevalidate({ targets }) };
  });
}
