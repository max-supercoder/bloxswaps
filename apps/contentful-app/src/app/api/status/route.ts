import { env } from "@app/env";
import { handleAppRequest, requireEntryId } from "@app/lib/app-route";
import { getBlogTranslationStatus } from "@bloxswaps/contentful";

export async function POST(request: Request) {
  return handleAppRequest(request, ({ body }) =>
    getBlogTranslationStatus(requireEntryId(body), env.managementToken),
  );
}
