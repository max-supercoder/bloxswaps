"use client";

import { permanentRedirect } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useLocale } from "next-intl";

export default function UnauthorizedPage() {
  const locale = useLocale();
  const openLoginModal = useAuthStore((state) => state.openLoginModal);
  openLoginModal();
  return permanentRedirect({ href: "/", locale });
}
