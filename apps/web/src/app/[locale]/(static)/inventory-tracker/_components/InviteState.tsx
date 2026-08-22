"use client";

import { Button } from "@heroui/react";
import { useOwnedAffiliateCode } from "@web/src/hooks/user/useAffiliateQueries";
import { useCopyToClipboard } from "@web/src/hooks/util/useCopyToClipboard";
import { Link } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { useAuthStore } from "@web/src/stores/auth";
import { useLocale, useTranslations } from "next-intl";
import { SITE_HOST } from "../constants";

export default function InviteState() {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.INVITE");
  const locale = useLocale();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const { code } = useOwnedAffiliateCode();
  const { isCopied, copy } = useCopyToClipboard();

  const localePrefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  const referralLink = code
    ? `${SITE_HOST}${localePrefix}/trade-mm2?ref=${code}`
    : "";

  return (
    <section className="flex flex-col items-center gap-6 rounded-2xl border border-border bg-overlay bg-[radial-gradient(80%_120%_at_50%_50%,rgba(112,104,184,0.10),transparent_70%)] px-6 py-20 text-center">
      <SadFace />

      <div className="max-w-4xl">
        <h2 className="text-2xl font-bold text-white sm:text-3xl">
          {t("TITLE")}
        </h2>
        <p className="mt-3 text-sm text-white/45">{t("DESCRIPTION")}</p>
      </div>

      {!isAuthenticated ? (
        <Button
          className="rounded-lg bg-red-grad transition-opacity hover:opacity-90"
          variant="primary"
          onPress={openLoginModal}
        >
          {t("SIGN_IN_TO_INVITE")}
        </Button>
      ) : referralLink ? (
        <div className="flex w-full max-w-xl items-center gap-3 rounded-2xl border border-white/[0.06] bg-surface p-2.5 ps-6">
          <span className="min-w-0 flex-1 truncate text-start text-[15px] text-white/45">
            {referralLink}
          </span>
          <Button
            className="h-11 shrink-0 rounded-xl bg-red-grad px-6 text-[15px] font-semibold transition-opacity hover:opacity-90"
            variant="primary"
            onPress={() => copy(`https://${referralLink}`)}
          >
            {isCopied ? t("LINK_COPIED") : t("COPY_LINK")}
          </Button>
        </div>
      ) : (
        <Link
          className="inline-flex h-10 items-center rounded-lg bg-red-grad px-5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          href={{ pathname: "/profile", query: { tab: "affiliate" } }}
        >
          {t("CREATE_CODE")}
        </Link>
      )}
    </section>
  );
}

function SadFace() {
  return (
    <svg
      width="180"
      height="180"
      viewBox="0 0 180 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M155.296 142.987C157.165 147.308 155.176 152.324 150.859 154.188C146.538 156.062 141.525 154.071 139.655 149.751C131.438 130.75 112.017 118.471 90.1704 118.471C67.821 118.471 48.2809 130.742 40.3956 149.728C39.0321 153.006 35.8592 154.983 32.5216 154.983C31.4308 154.983 30.3259 154.776 29.255 154.333C24.9089 152.523 22.8495 147.535 24.6533 143.192C35.1917 117.82 60.91 101.427 90.1675 101.427C118.814 101.433 144.379 117.743 155.296 142.987ZM30.9451 42.631C30.9451 32.9079 38.8333 25.0168 48.5593 25.0168C58.2825 25.0168 66.1707 32.905 66.1707 42.631C66.1707 52.3627 58.2825 60.2509 48.5593 60.2509C38.8333 60.2481 30.9451 52.3599 30.9451 42.631ZM110.813 42.631C110.813 32.9079 118.706 25.0168 128.432 25.0168C138.156 25.0168 146.044 32.905 146.044 42.631C146.044 52.3627 138.159 60.2509 128.432 60.2509C118.706 60.2509 110.813 52.3599 110.813 42.631Z"
        fill="#959BAA"
        fillOpacity="0.3"
      />
    </svg>
  );
}
