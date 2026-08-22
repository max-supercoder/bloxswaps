"use client";

import { Button } from "@heroui/react";
import { PackageIcon, SignInIcon } from "@phosphor-icons/react";
import { useOwnProfileQuery } from "@web/src/hooks/inventory/useInventoryTrackerQueries";
import { Link } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { OwnProfilePanel, ProfileLoading } from "./ProfilePanel";

export default function YourProfilePanel() {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.YOURS");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const { data: profile, isLoading } = useOwnProfileQuery();

  if (!isInitialized || (isAuthenticated && isLoading)) {
    return <ProfileLoading />;
  }

  if (!isAuthenticated) {
    return (
      <EmptyState
        description={t("SIGNED_OUT_DESCRIPTION")}
        icon={<SignInIcon className="h-6 w-6 text-accent" weight="duotone" />}
        title={t("SIGNED_OUT_TITLE")}
      >
        <Button
          className="rounded-lg bg-red-grad transition-opacity hover:opacity-90"
          variant="primary"
          onPress={openLoginModal}
        >
          {t("SIGN_IN")}
        </Button>
      </EmptyState>
    );
  }

  if (!profile) return null;

  if (!profile.inventory?.length) {
    return (
      <EmptyState
        description={t("NO_INVENTORY_DESCRIPTION")}
        icon={<PackageIcon className="h-6 w-6 text-accent" weight="duotone" />}
        title={t("NO_INVENTORY_TITLE")}
      >
        <Link
          className="inline-flex h-10 items-center rounded-lg bg-red-grad px-5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          href="/trade-mm2"
        >
          {t("IMPORT_INVENTORY")}
        </Link>
      </EmptyState>
    );
  }

  return <OwnProfilePanel profile={profile} />;
}

function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-overlay px-6 py-20 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl border border-accent/25 bg-accent/10">
        {icon}
      </div>
      <div className="max-w-md">
        <h2 className="text-lg font-bold text-white">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/45">
          {description}
        </p>
      </div>
      {children}
    </div>
  );
}
