"use server";

import { translateBlogEntry } from "@web/src/lib/contentful/translate-blog";
import { revalidatePath, revalidateTag } from "next/cache";

export async function triggerTranslation(entryId: string) {
  const result = await translateBlogEntry(entryId);
  revalidateTag("contentful-blog-list", { expire: 0 });

  for (const t of result.translated) {
    revalidatePath(`/${t.locale}/blog/${t.slug}`);
  }

  return result;
}
