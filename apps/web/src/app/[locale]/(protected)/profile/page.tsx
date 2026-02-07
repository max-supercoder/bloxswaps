import { permanentRedirect } from "@web/src/i18n/navigation";
import { isValidLocale } from "@web/src/i18n/utils";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ProfilePage({ params }: PageProps<"/[locale]/profile">) {
  const { locale } = await params;
  permanentRedirect({
    href: "/",
    locale: isValidLocale(locale) ? locale : "en",
  });
  return <></>;
}
