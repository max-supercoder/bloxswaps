import { redirect } from "next/navigation";

// The CMS has no landing page of its own — posts are what an editor comes here for. The session
// gate lives in the (admin) layout, which renders its own no-access state.
export default function HomePage() {
  redirect("/posts");
}
