"use client";

import { Button, SearchField } from "@heroui/react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useRouter } from "@web/src/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

export default function LookupBar() {
  const t = useTranslations("INVENTORY_TRACKER.LOOKUP");
  const router = useRouter();
  const [value, setValue] = useState("");

  const handleSubmit = () => {
    const username = value.trim();
    if (!username) return;
    router.push({ pathname: "/users/[username]", params: { username } });
  };

  return (
    <form
      className="flex w-full items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit();
      }}
    >
      <SearchField
        aria-label={t("PLACEHOLDER")}
        className="flex-1"
        value={value}
        onChange={setValue}
      >
        <SearchField.Group className="flex h-11 items-center rounded-xl border border-border/50 bg-overlay transition-colors focus-within:border-accent/70">
          <SearchField.SearchIcon className="ms-4 h-4 w-4 text-gray-400" />
          <SearchField.Input
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-white outline-none placeholder:text-white/40"
            placeholder={t("PLACEHOLDER")}
          />
          {value ? (
            <SearchField.ClearButton
              aria-label={t("CLEAR")}
              className="me-2 h-7 w-7 rounded text-white/50 transition-colors hover:text-white"
              onPress={() => setValue("")}
            />
          ) : null}
        </SearchField.Group>
      </SearchField>
      <Button
        className="h-11 gap-1.5 rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
        type="submit"
      >
        <MagnifyingGlassIcon size={16} weight="bold" />
        {t("SUBMIT")}
      </Button>
    </form>
  );
}
