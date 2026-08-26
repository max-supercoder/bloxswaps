"use client";

import { updateContentSettingAction } from "@cms/app/(admin)/settings/actions";
import { PANEL_CLASS } from "@cms/constants/admin";
import type { ContentSettingKey } from "@cms/lib/content/settings";
import { cn, Switch } from "@heroui/react";
import { CheckIcon, WarningIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";

interface Toggle {
  key: ContentSettingKey;
  label: string;
  description: string;
  /// Set when the row would write a value nothing in the app reads. Such a row renders without a
  /// switch — a disabled one still claims an on or off state, which is the lie being avoided.
  unavailable?: string;
}

/**
 * Ordered by how often an editor meets them: the meta description check stops a publish today, the
 * FAQ toggle changes what ships, and scheduling is the one that does not work yet.
 */
const TOGGLES: Toggle[] = [
  {
    key: "content.requireMetaDescription",
    label: "Require a meta description",
    description:
      "Blocks publishing while an approved translation has none. Off means Google writes the search snippet itself, from whatever it finds in the article.",
  },
  {
    key: "content.faqSchema",
    label: "FAQ schema markup",
    description:
      "Adds FAQPage structured data to pages that have FAQs, so the questions can appear in search results. Turn it off if the same questions are already marked up elsewhere on the site.",
  },
  {
    key: "content.autoPublishScheduled",
    label: "Auto-publish scheduled posts",
    description:
      "Posts given a publish date go live on their own, without anyone opening the editor.",
    unavailable:
      "Nothing runs the schedule yet, so a scheduled post sits at its date until someone publishes it by hand. Shown rather than hidden because that is worth knowing before you schedule one.",
  },
];

export function PublishingSettings({
  values,
}: {
  values: Record<ContentSettingKey, boolean>;
}) {
  const [settings, setSettings] = useState(values);
  const [savingKey, setSavingKey] = useState<ContentSettingKey | null>(null);
  const [savedKey, setSavedKey] = useState<ContentSettingKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  /**
   * No Save button: three switches behind one would leave an editor wondering which of them they
   * had actually committed. The switch moves before the round trip so it answers the click, and
   * moves back if the write fails — the only state that can lie here is one that stays put.
   */
  const toggle = (key: ContentSettingKey, value: boolean) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setError(null);
    setSavedKey(null);
    setSavingKey(key);

    startTransition(async () => {
      try {
        await updateContentSettingAction(key, value);
        setSavedKey(key);
      } catch (caught) {
        setSettings((current) => ({ ...current, [key]: !value }));
        setError((caught as Error).message);
      } finally {
        setSavingKey(null);
      }
    });
  };

  return (
    <section className={cn(PANEL_CLASS, "overflow-hidden")}>
      <header className="border-border/40 border-b px-5 py-4">
        <h2 className="font-bold text-foreground text-sm">Publishing</h2>
        <p className="mt-0.5 text-[11px] text-foreground/40">
          Checks the CMS runs when content goes live. They apply to everyone,
          and take effect on the next publish.
        </p>
      </header>

      {error && (
        <p className="border-danger/30 border-b bg-danger/10 px-5 py-2.5 text-danger text-xs">
          {error}
        </p>
      )}

      {TOGGLES.map((toggleItem) => (
        <div
          className="flex items-start justify-between gap-6 border-border/40 border-b px-5 py-4 last:border-b-0"
          key={toggleItem.key}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "font-bold text-[13px]",
                  toggleItem.unavailable
                    ? "text-foreground/45"
                    : "text-foreground",
                )}
              >
                {toggleItem.label}
              </span>

              {toggleItem.unavailable && (
                <span className="rounded-full border border-border/60 px-2 py-0.5 font-bold text-[9px] text-foreground/30 uppercase tracking-wider">
                  Unavailable
                </span>
              )}

              {savingKey === toggleItem.key && (
                <span className="font-bold text-[10px] text-foreground/35 uppercase tracking-wider">
                  Saving…
                </span>
              )}
              {savedKey === toggleItem.key && (
                <span className="flex items-center gap-1 font-bold text-[10px] text-success uppercase tracking-wider">
                  <CheckIcon size={10} weight="bold" />
                  Saved
                </span>
              )}
            </div>

            <p className="mt-1 max-w-lg text-[11px] text-foreground/40 leading-relaxed">
              {toggleItem.description}
            </p>

            {toggleItem.unavailable && (
              <p className="mt-2.5 flex max-w-lg gap-2 rounded-md border border-warning/25 bg-warning/5 px-2.5 py-2 text-[11px] text-warning/90 leading-relaxed">
                <WarningIcon
                  className="mt-px shrink-0"
                  size={12}
                  weight="fill"
                />
                {toggleItem.unavailable}
              </p>
            )}
          </div>

          {!toggleItem.unavailable && (
            <Switch
              aria-label={toggleItem.label}
              className="mt-0.5 shrink-0"
              isDisabled={savingKey === toggleItem.key}
              isSelected={settings[toggleItem.key]}
              onChange={(value) => toggle(toggleItem.key, value)}
              size="sm"
            >
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch>
          )}
        </div>
      ))}
    </section>
  );
}
