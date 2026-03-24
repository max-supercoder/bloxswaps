"use server";

import { translateBlogEntry } from "@web/src/lib/contentful/translate-blog";
import { revalidateTag } from "next/cache";

export async function triggerTranslation(entryId: string) {
  const result = await translateBlogEntry(entryId);
  revalidateTag("contentful-blog-list", { expire: 0 });
  return result;
}
