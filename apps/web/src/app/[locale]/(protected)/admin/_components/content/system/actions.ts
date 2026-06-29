"use server";

import { getSession } from "@web/src/app/actions";
import { RELATED_ITEMS_TAG } from "@web/src/lib/api/inventory";
import { revalidateTag } from "next/cache";

// Force every value/detail page to re-fetch its "Similar Items" on next view.
// The API in-memory cache is already cleared on each group mutation, so the
// refetch reflects the latest grouping immediately.
export async function revalidateValuePages() {
  const session = await getSession();
  if (!session.user || !session.user.roles.length) {
    throw new Error("Unauthorized");
  }

  revalidateTag(RELATED_ITEMS_TAG, { expire: 0 });
}
