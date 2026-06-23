import { routing } from "@web/src/i18n/routing";
import type { Locale } from "@web/src/i18n/utils";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) => {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.PRIVACY_POLICY",
  });
  return generateSEO({
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    alternates: {
      canonical: generateCanonicalUrl(
        "/privacy-policy",
        locale,
        routing.defaultLocale,
      ),
      languages: generateHreflangAlternates(
        "/privacy-policy",
        routing.locales,
        routing.defaultLocale,
      ),
    },
  });
};

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.PRIVACY_POLICY",
  });

  return (
    <main
      dir={locale === "ar" ? "rtl" : "ltr"}
      className="bg-primary min-h-screen pb-16 px-0 md:px-4 lg:px-8 relative"
    >
      {/* Background elements */}
      <div className="absolute inset-0 bg-custom-radial opacity-50 z-0" />
      <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-linear-to-t from-primary to-transparent z-0" />
      <div className="absolute top-0 left-0 w-full h-full bg-[url('/images/shadowed-bg.png')] bg-cover opacity-40" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] rounded-full bg-linear-to-r from-accent/5 via-transparent to-accent/5 blur-3xl" />

      {/* Content container */}
      <section className="relative z-10 container mx-auto px-4 py-12 sm:py-16 md:py-20 max-w-4xl">
        <div className="text-center mb-10">
          <h1 className="h1 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4 tracking-tight">
            {t("TITLE")}
          </h1>
          <p className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto">
            {t("EFFECTIVE_DATE")}
          </p>
        </div>

        <div className="bg-dark-blue-two rounded-xl border border-accent/10 p-6 sm:p-8 md:p-10 backdrop-blur-sm text-white/90 shadow-lg">
          <p className="mb-6 text-zinc-300">{t("INTRO")}</p>

          <div className="space-y-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_COLLECT_TITLE")}
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                {t("SECTION_COLLECT_BODY_1")}
              </p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>{t("SECTION_COLLECT_ITEM_1")}</li>
                <li>{t("SECTION_COLLECT_ITEM_2")}</li>
                <li>{t("SECTION_COLLECT_ITEM_3")}</li>
                <li>{t("SECTION_COLLECT_ITEM_4")}</li>
              </ul>

              <p className="mb-3 text-zinc-300">
                {t("SECTION_COLLECT_BODY_2")}
              </p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>{t("SECTION_COLLECT_NOT_ITEM_1")}</li>
                <li>{t("SECTION_COLLECT_NOT_ITEM_2")}</li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_USE_TITLE")}
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">{t("SECTION_USE_BODY_1")}</p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>{t("SECTION_USE_ITEM_1")}</li>
                <li>{t("SECTION_USE_ITEM_2")}</li>
                <li>{t("SECTION_USE_ITEM_3")}</li>
              </ul>

              <p className="text-zinc-300">{t("SECTION_USE_BODY_2")}</p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_COOKIES_TITLE")}
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                {t("SECTION_COOKIES_BODY_1")}
              </p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>{t("SECTION_COOKIES_ITEM_1")}</li>
                <li>{t("SECTION_COOKIES_ITEM_2")}</li>
              </ul>

              <p className="text-zinc-300">{t("SECTION_COOKIES_BODY_2")}</p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_DATA_PROTECTION_TITLE")}
                </span>
              </h2>
              <p className="text-zinc-300">
                {t("SECTION_DATA_PROTECTION_BODY")}
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_THIRD_PARTY_TITLE")}
                </span>
              </h2>
              <p className="text-zinc-300">{t("SECTION_THIRD_PARTY_BODY")}</p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_CHILDREN_TITLE")}
                </span>
              </h2>
              <p className="text-zinc-300">{t("SECTION_CHILDREN_BODY")}</p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_CHANGES_TITLE")}
                </span>
              </h2>
              <p className="text-zinc-300">{t("SECTION_CHANGES_BODY")}</p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  {t("SECTION_CONTACT_TITLE")}
                </span>
              </h2>
              <p className="text-zinc-300">
                {t("SECTION_CONTACT_BODY")}{" "}
                <a
                  className="text-accent hover:text-accent/80 hover:underline transition-all"
                  href="mailto:Support@bloxswaps.com"
                >
                  Support@bloxswaps.com
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
