import { env } from "@app/env";
import { handleAppRequest, requireEntryId } from "@app/lib/app-route";
import { requestRevalidate } from "@app/lib/revalidate-client";
import { getBlogTranslationStatus } from "@bloxswaps/contentful";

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
