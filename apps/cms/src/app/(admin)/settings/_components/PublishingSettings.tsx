"use client";

import { updateContentSettingAction } from "@cms/app/(admin)/settings/actions";
import { PANEL_CLASS } from "@cms/constants/admin";
import { CONTENT_SETTING_NAMES } from "@cms/constants/content";
import type { ContentSettingKey } from "@cms/lib/content/settings";
import { cn, Switch } from "@heroui/react";
import { CheckIcon, WarningIcon } from "@phosphor-icons/react";
import { type ReactNode, useState, useTransition } from "react";

interface Toggle {
  key: ContentSettingKey;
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
    description:
      "Blocks publishing while an approved translation has none. Off means Google writes the search snippet itself, from whatever it finds in the article.",
  },
  {
    key: "content.faqSchema",
    description:
      "Adds FAQPage structured data to pages that have FAQs, so the questions can appear in search results. Turn it off if the same questions are already marked up elsewhere on the site.",
  },
  {
    key: "content.autoPublishScheduled",
    description:
      "Posts given a publish date go live on their own, without anyone opening the editor. Off means a scheduled post waits at its date until someone publishes it by hand.",
  },
];

export function PublishingSettings({
  missingMeta,
  values,
}: {
  /// Posts the check would reject, split by what switching it on does to each: the live ones stay
  /// live, the scheduled ones stop publishing at their date. Neither is obvious from a switch.
  missingMeta: { published: number; scheduled: number };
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
                {CONTENT_SETTING_NAMES[toggleItem.key]}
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

            {toggleItem.unavailable && <Note>{toggleItem.unavailable}</Note>}

            {toggleItem.key === "content.requireMetaDescription" && (
              <MissingMetaNote {...missingMeta} />
            )}
          </div>

          {!toggleItem.unavailable && (
            <Switch
              aria-label={CONTENT_SETTING_NAMES[toggleItem.key]}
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

/// Both notes on this screen say the same kind of thing — something is true that the switch beside
/// it does not tell you — so they look the same.
function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2.5 flex max-w-lg gap-2 rounded-md border border-warning/25 bg-warning/5 px-2.5 py-2 text-[11px] text-warning/90 leading-relaxed">
      <WarningIcon className="mt-px shrink-0" size={12} weight="fill" />
      {children}
    </p>
  );
}

/// Two independent sentences, not one with a clause hanging off it: either count can be zero, and
/// a sentence that reads as a continuation of one that was never printed is worse than no note.
function MissingMetaNote({
  published,
  scheduled,
}: {
  published: number;
  scheduled: number;
}) {
  if (!published && !scheduled) return null;

  const posts = (count: number) => `${count} post${count === 1 ? "" : "s"}`;

  return (
    <Note>
      {published > 0 && (
        <>
          {posts(published)} already published{" "}
          {published === 1 ? "has" : "have"} no meta description. Switching this
          on leaves {published === 1 ? "it" : "them"} live — the check runs when
          a post is published or scheduled, not over what is already out there.{" "}
        </>
      )}
      {scheduled > 0 && (
        <>
          {posts(scheduled)} scheduled {scheduled === 1 ? "has" : "have"} no
          meta description, so {scheduled === 1 ? "it" : "they"} will not
          publish at {scheduled === 1 ? "its" : "their"} date until someone
          writes one.
        </>
      )}
    </Note>
  );
}
