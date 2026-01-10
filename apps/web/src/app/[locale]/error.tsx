"use client";

import ErrorDisplay from "@web/src/components/ui/common/ErrorDisplay";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorProps) {
  const t = useTranslations("PAGES.ERROR");
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Unhandled error:", error);
  }, [error]);

  const handleReset = () => {
    reset();
  };

  return (
    <ErrorDisplay
      error={error}
      message={t("UNEXPECTED_ERROR_MESSAGE")}
      returnLink="#"
      returnText={t("TRY_AGAIN")}
      showDetails={process.env.NODE_ENV === "development"}
      title={t("SOMETHING_WENT_WRONG")}
      onClick={handleReset}
    />
  );
}
