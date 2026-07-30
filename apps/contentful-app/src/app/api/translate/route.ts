import { env } from "@app/env";
import { handleAppRequest, requireEntryId } from "@app/lib/app-route";
import { getBlogTranslationStatus } from "@app/lib/contentful/blog-translation-status";
import { translateBlogEntry } from "@app/lib/contentful/translate-blog";
import type { TargetLocale } from "@app/lib/contentful/translate-blog.types";
import { type BlogTarget, requestRevalidate } from "@app/lib/revalidate-client";
import { defaultLocale } from "@bloxswaps/common";

// A single locale can take minutes on a long post; the sidebar sends one per call.
export const maxDuration = 300;

function parseTargets(value: unknown): TargetLocale[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const targets = value.filter((v): v is TargetLocale => typeof v === "string");
  return targets.length ? targets : undefined;
}

export async function POST(request: Request) {
  return handleAppRequest(request, async ({ body }) => {
    const entryId = requireEntryId(body);
    const targets = parseTargets(body.targets);

    // Translation always runs from the English source, even when the sidebar
    // was opened on one of the translations.
    const { sourceEntryId, statuses } = await getBlogTranslationStatus(
      entryId,
      env.managementToken,
    );
    const result = await translateBlogEntry(sourceEntryId, targets);

    const revalidateTargets: BlogTarget[] = result.translated.map((t) => ({
      locale: t.locale,
      slug: t.slug,
    }));
    const sourceSlug = statuses.find((s) => s.isSource)?.slug;
    if (sourceSlug)
      revalidateTargets.unshift({ locale: defaultLocale, slug: sourceSlug });

    const revalidated = await requestRevalidate({ targets: revalidateTargets });

    return { ...result, revalidated };
  });
}
