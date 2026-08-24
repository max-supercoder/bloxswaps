import { getSession } from "@cms/lib/auth/session";
import { prisma } from "@cms/lib/db";
import { redirect } from "next/navigation";

// The CMS has no landing page of its own — posts are what an editor comes here for. The session
// gate lives in the (admin) layout, so an anonymous visitor lands on /signed-out from there.
export default function HomePage() {
  redirect("/posts");
}
