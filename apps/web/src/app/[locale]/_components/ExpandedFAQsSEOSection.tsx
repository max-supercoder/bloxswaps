import env from "@web/env.mts";
import { Link } from "@web/src/i18n/navigation";
import { getTranslations } from "next-intl/server";

export default async function ExpandedFAQsSEOSection() {
  const t = await getTranslations("PAGES.HOME_PAGE.EXPANDED_FAQS_SEO_SECTION");

  return (
    <section className="w-full bg-[#0F1219] pt-[280px] pb-[115px] -mt-[296px] px-9 sm:px-16 xl:px-56 2xl:px-72">
      <div className="mx-auto max-w-7xl">
        <div className="font-rubik text-base leading-[100%] space-y-8">
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white">
              {t("WHAT_IS_BLOXSWAPS.TITLE")}
            </h2>
            <p className="font-normal text-foreground/70">
              {t("WHAT_IS_BLOXSWAPS.PARAGRAPH_1")}
            </p>
            <p className="font-normal text-foreground/70">
              {t("WHAT_IS_BLOXSWAPS.PARAGRAPH_2")}
            </p>
          </div>

          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white">
              {t("HOW_CAN_I_USE_BLOXSWAPS.TITLE")}
            </h2>
            <p className="font-normal text-foreground/70">
              {t("HOW_CAN_I_USE_BLOXSWAPS.INTRO")}
            </p>
            <ol className="list-decimal list-inside space-y-4 text-foreground/70">
              <li>
                {t.rich("HOW_CAN_I_USE_BLOXSWAPS.STEPS.1", {
                  tradePageLink: (chunks) => (
                    <Link className="text-accent" href="/trade-mm2">
                      {chunks}
                    </Link>
                  ),
                })}
              </li>
              <li>{t("HOW_CAN_I_USE_BLOXSWAPS.STEPS.2")}</li>
              <li>{t("HOW_CAN_I_USE_BLOXSWAPS.STEPS.3")}</li>
              <li>{t("HOW_CAN_I_USE_BLOXSWAPS.STEPS.4")}</li>
              <li>{t("HOW_CAN_I_USE_BLOXSWAPS.STEPS.5")}</li>
              <li>{t("HOW_CAN_I_USE_BLOXSWAPS.STEPS.6")}</li>
              <li>{t("HOW_CAN_I_USE_BLOXSWAPS.STEPS.7")}</li>
              <li>{t("HOW_CAN_I_USE_BLOXSWAPS.STEPS.8")}</li>
            </ol>
            <p className="font-normal text-foreground/70">
              {t("HOW_CAN_I_USE_BLOXSWAPS.OUTRO")}
            </p>
          </div>

          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white">
              {t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.TITLE")}
            </h2>
            <p className="font-normal text-foreground/70">
              {t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.PARAGRAPH_1")}
            </p>
            <p className="font-normal text-foreground/70">
              {t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.INTRO")}
            </p>
            <ol className="list-decimal list-inside space-y-4 text-foreground/70">
              <li>{t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.STEPS.1")}</li>
              <li>{t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.STEPS.2")}</li>
              <li>{t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.STEPS.3")}</li>
              <li>{t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.STEPS.4")}</li>
            </ol>
            <p className="font-normal text-foreground/70">
              {t("HOW_CAN_I_USE_MY_BLOXSWAPS_COINS.OUTRO")}
            </p>
          </div>

          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white">
              {t("IS_BLOXSWAPS_SAFE.TITLE")}
            </h2>
            <p className="font-normal text-foreground/70">
              {t("IS_BLOXSWAPS_SAFE.PARAGRAPH_1")}
            </p>
          </div>

          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white">
              {t("TRADE_HELP.TITLE")}
            </h2>
            <p className="font-normal text-foreground/70">
              {t.rich("TRADE_HELP.PARAGRAPH_1", {
                discordLink: (chunks) => (
                  <a
                    className="text-accent"
                    href={env.NEXT_PUBLIC_SITE_DISCORD}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
          </div>

          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white">
              {t("VALUE_LIST.TITLE")}
            </h2>
            <p className="font-normal text-foreground/70">
              {t.rich("VALUE_LIST.PARAGRAPH_1", {
                valuesLink: (chunks) => (
                  <Link className="text-accent" href="/mm2-values">
                    {chunks}
                  </Link>
                ),
              })}
            </p>
            <p className="font-normal text-foreground/70">
              {t("VALUE_LIST.PARAGRAPH_2")}
            </p>
            <p className="font-normal text-foreground/70">
              {t("VALUE_LIST.PARAGRAPH_3")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
