import { env } from "@app/env";
import { handleAppRequest, requireEntryId } from "@app/lib/app-route";
import { getBlogTranslationStatus } from "@app/lib/contentful/blog-translation-status";
import { requestRevalidate } from "@app/lib/revalidate-client";

export async function POST(request: Request) {
  return handleAppRequest(request, async ({ body }) => {
    const { statuses } = await getBlogTranslationStatus(
      requireEntryId(body),
      env.managementToken,
    );

    const targets = statuses
      .filter((s) => s.entryId && s.slug)
      .map((s) => ({ locale: s.locale, slug: s.slug as string }));

    return { revalidated: await requestRevalidate({ targets }) };
  });
}
