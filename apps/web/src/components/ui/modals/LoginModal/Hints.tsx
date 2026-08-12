"use client";

import { Kbd } from "@heroui/react";
import { useTranslations } from "next-intl";

export function EnterHint({ label }: { label: string }) {
  return (
    <div className="hidden justify-end lg:flex">
      <div className="flex items-center gap-1 text-xs text-white/60">
        <span>{label}</span>
        <Kbd className="border border-border bg-default px-2 py-0.5 text-accent">
          <Kbd.Abbr keyValue="enter" />
        </Kbd>
      </div>
    </div>
  );
}

export function VerifyHint() {
  const t = useTranslations("LOGIN_MODAL");

  return (
    <div className="hidden justify-center lg:flex">
      <div className="flex items-center gap-1 text-xs text-white/60">
        <span>{t("PRESS_ENTER_TO_VERIFY")}</span>
        <Kbd className="border border-border bg-default px-2 py-0.5 text-accent">
          <Kbd.Abbr keyValue="enter" />
        </Kbd>
      </div>
    </div>
  );
}
