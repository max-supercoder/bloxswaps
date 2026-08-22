"use client";

import type { User } from "@bloxswaps/database";
import { Button, cn, Popover } from "@heroui/react";
import {
  CaretDownIcon,
  CheckIcon,
  CopyIcon,
  GlobeIcon,
  type Icon,
  LockKeyIcon,
  ProhibitIcon,
} from "@phosphor-icons/react";
import {
  usePublicProfileSettingQuery,
  useUpdatePublicProfile,
} from "@web/src/hooks/inventory/useInventoryTrackerQueries";
import { useCopyToClipboard } from "@web/src/hooks/util/useCopyToClipboard";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PREVIEW_PASSWORD_SHARING } from "../constants";
import GlowPanel, { POPOVER_RESET } from "./GlowPanel";
import { profileShareUrl } from "./ProfileHeaderCard";

const PASSWORD_WORDS = [
  "sunny",
  "frost",
  "comet",
  "amber",
  "lucky",
  "swift",
  "quiet",
  "brave",
  "spark",
  "pearl",
];

// Digits appended to the word; 8 of them keep the keyspace well past guessable
const PASSWORD_DIGITS = 8;

// Rejection sampling, so no value in range is likelier than another
function randomBelow(max: number) {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const draw = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(draw);
    value = draw[0] as number;
  } while (value >= limit);
  return value % max;
}

const generatePassword = () =>
  [
    "mm2",
    PASSWORD_WORDS[randomBelow(PASSWORD_WORDS.length)],
    Array.from({ length: PASSWORD_DIGITS }, () => randomBelow(10)).join(""),
  ].join("-");

const OPTIONS = [
  {
    id: "public",
    labelKey: "PUBLIC",
    triggerLabelKey: "PUBLIC",
    descriptionKey: "PUBLIC_DESC",
    Icon: GlobeIcon,
  },
  {
    id: "password",
    labelKey: "PASSWORD",
    triggerLabelKey: "PASSWORD_SHORT",
    descriptionKey: "PASSWORD_DESC",
    Icon: LockKeyIcon,
  },
  {
    id: "private",
    labelKey: "PRIVATE",
    triggerLabelKey: "PRIVATE",
    descriptionKey: "PRIVATE_DESC",
    Icon: ProhibitIcon,
  },
] as const satisfies readonly {
  id: string;
  labelKey: string;
  triggerLabelKey: string;
  descriptionKey: string;
  Icon: Icon;
}[];

type Visibility = (typeof OPTIONS)[number]["id"];

// Password sharing has no column on the User model yet — see PREVIEW_PASSWORD_SHARING
const VISIBILITIES = OPTIONS.filter(
  (option) => option.id !== "password" || PREVIEW_PASSWORD_SHARING,
);

export default function VisibilityMenu({
  robloxUserId,
}: {
  robloxUserId: User["robloxUserId"];
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.VISIBILITY");
  const { data: settings } = usePublicProfileSettingQuery();
  const { mutate: updatePublicProfile, isPending } = useUpdatePublicProfile();
  const [isPasswordSelected, setIsPasswordSelected] = useState(false);
  const [password, setPassword] = useState(generatePassword);
  const { copiedKey, copy } = useCopyToClipboard<"password" | "link">();

  const active: Visibility = isPasswordSelected
    ? "password"
    : settings?.publicProfile
      ? "public"
      : "private";
  const activeOption =
    VISIBILITIES.find((option) => option.id === active) ?? OPTIONS[0];
  const ActiveIcon = activeOption.Icon;

  function selectVisibility(id: Visibility) {
    setIsPasswordSelected(id === "password");
    if (id !== "password") updatePublicProfile(id === "public");
  }

  return (
    <div className="text-end">
      <p className="text-xs text-white/35">{t("LABEL")}</p>
      <Popover>
        <Popover.Trigger>
          <button
            className="mt-1.5 flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-white transition-colors hover:border-white/20 disabled:opacity-60"
            disabled={isPending}
            type="button"
          >
            <ActiveIcon size={16} weight="duotone" />
            {t(activeOption.triggerLabelKey)}
            <CaretDownIcon className="text-white/50" size={14} />
          </button>
        </Popover.Trigger>
        <Popover.Content className={POPOVER_RESET} placement="bottom end">
          <GlowPanel className="w-[26rem] max-w-[calc(100vw-2rem)]">
            <div className="p-2">
              {VISIBILITIES.map(({ id, labelKey, descriptionKey, Icon }) => {
                const isActive = id === active;
                return (
                  <div key={id}>
                    <button
                      aria-checked={isActive}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-3 text-start transition-colors hover:bg-white/5",
                        isActive && "border-white/10 bg-white/[0.04]",
                      )}
                      disabled={isPending}
                      role="menuitemradio"
                      type="button"
                      onClick={() => selectVisibility(id)}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.03]">
                        <Icon
                          className="text-white/60"
                          size={18}
                          weight="duotone"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-white">
                          {t(labelKey)}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-white/40">
                          {t(descriptionKey)}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 rounded-full border-2 transition-colors",
                          isActive
                            ? "border-accent bg-accent"
                            : "border-white/15 bg-transparent",
                        )}
                      />
                    </button>
                    {id === "password" && isActive ? (
                      <div className="flex flex-col gap-2 px-1 pb-2 pt-2">
                        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1.5 ps-4">
                          <span className="min-w-0 flex-1 truncate text-start text-[15px] text-white">
                            {password}
                          </span>
                          <button
                            aria-label={t("COPY_PASSWORD")}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/50 transition-colors hover:bg-white/5 hover:text-white"
                            type="button"
                            onClick={() => copy(password, "password")}
                          >
                            {copiedKey === "password" ? (
                              <CheckIcon className="text-accent" size={16} />
                            ) : (
                              <CopyIcon size={16} />
                            )}
                          </button>
                          <button
                            className="h-9 shrink-0 rounded-lg border border-white/10 px-3 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                            type="button"
                            onClick={() => setPassword(generatePassword())}
                          >
                            {t("NEW_PASSWORD")}
                          </button>
                        </div>
                        <Button
                          className="h-11 w-full rounded-xl bg-red-grad text-[15px] font-semibold transition-opacity hover:opacity-90"
                          variant="primary"
                          onPress={() =>
                            copy(
                              `${profileShareUrl(robloxUserId)}?p=${password}`,
                              "link",
                            )
                          }
                        >
                          {copiedKey === "link"
                            ? t("LINK_COPIED")
                            : t("COPY_LINK_WITH_PASSWORD")}
                        </Button>
                        <p className="px-1 text-start text-xs text-white/35">
                          {t("PASSWORD_HINT")}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </GlowPanel>
        </Popover.Content>
      </Popover>
    </div>
  );
}
