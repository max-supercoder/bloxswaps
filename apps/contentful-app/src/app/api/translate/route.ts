import { env } from "@app/env";
import { handleAppRequest, requireEntryId } from "@app/lib/app-route";
import { resolveSourceMesh } from "@app/lib/contentful/blog-translation-status";
import * as cma from "@app/lib/contentful/cma";
import { translateEntry } from "@app/lib/contentful/translate-blog";
import type { TargetLocale } from "@app/lib/contentful/translate-blog.types";
import { type BlogTarget, requestRevalidate } from "@app/lib/revalidate-client";
import { defaultLocale } from "@bloxswaps/common";

// A single locale can take minutes on a long post; the sidebar sends one per call.
export const maxDuration = 300;

function parseStrings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((v): v is string => typeof v === "string");
  return items.length ? items : undefined;
}

export async function POST(request: Request) {
  return handleAppRequest(request, async ({ body }) => {
    const entryId = requireEntryId(body);
    const targets = parseStrings(body.targets) as TargetLocale[] | undefined;
    // Absent means every field; a subset only applies to existing translations.
    const fields = parseStrings(body.fields);
    const cmaToken = env.managementToken;

    // Translation always runs from the English source, even when the sidebar
    // was opened on one of the translations.
    const entry = await cma.getEntry(entryId, cmaToken);
    const { source, alternates } = await resolveSourceMesh(entry, cmaToken);
    const result = await translateEntry(source, alternates, targets, fields);

    // Only blog pages have the slug-based revalidation endpoint. Category and
    // author caches are busted by the Contentful publish webhook instead, so
    // skip the explicit call for them.
    if (result.contentType !== "blog") return result;

    const revalidateTargets: BlogTarget[] = result.translated.flatMap((t) =>
      t.slug ? [{ locale: t.locale, slug: t.slug }] : [],
    );
    const sourceSlug = source.fields.slug?.["en-US"];
    if (sourceSlug)
      revalidateTargets.unshift({ locale: defaultLocale, slug: sourceSlug });

    const revalidated = await requestRevalidate({ targets: revalidateTargets });

    return { ...result, revalidated };
  });
}
