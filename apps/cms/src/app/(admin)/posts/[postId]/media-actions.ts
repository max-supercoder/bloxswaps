"use server";

import { uploadImage } from "../../../../lib/admin/media";
import { getSession } from "../../../../lib/auth/session";

/**
 * Server actions are public endpoints, so the session check belongs here — an unauthenticated
 * upload would otherwise write to the bucket the public site serves from.
 */
export async function uploadImageAction(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("No file was uploaded");

  return uploadImage(file);
}
