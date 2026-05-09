"use client";

import { toast } from "@heroui/react";
import {
  LOCALIZED_TOAST_EVENT,
  type LocalizedToastDetail,
} from "@web/src/lib/toast-events";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

export default function LocalizedToasts() {
  const t = useTranslations();

  useEffect(() => {
    function handleToast(e: Event) {
      const { titleKey, descriptionKey, values, color } = (
        e as CustomEvent<LocalizedToastDetail>
      ).detail;

      toast[color](t(titleKey as never, values as never), {
        description: descriptionKey
          ? t(descriptionKey as never, values as never)
          : undefined,
      });
    }

    window.addEventListener(LOCALIZED_TOAST_EVENT, handleToast);
    return () => window.removeEventListener(LOCALIZED_TOAST_EVENT, handleToast);
  }, [t]);

  return null;
}
