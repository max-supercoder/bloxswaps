"use client";

import { defaultLocale, locales } from "@bloxswaps/common";
import type { SettingRequestResponseDto } from "@bloxswaps/dto";
import { Card, Spinner, Switch } from "@heroui/react";
import env from "@web/env.mts";
import { useUpdateContentSetting } from "@web/src/hooks/admin/useAdminMutations";
import { useAdminSettings } from "@web/src/hooks/admin/useAdminSettingsQuery";
import { motion } from "motion/react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";

// Only the keys that change CMS behaviour. Anything shown here has to actually gate something —
// a toggle that writes a row nothing reads is worse than no toggle at all.
const PUBLISHING_TOGGLES: {
  key: keyof SettingRequestResponseDto;
  label: string;
  description: string;
}[] = [
  {
    key: "content.autoPublishScheduled",
    label: "Auto-publish scheduled posts",
    description:
      "Posts with a scheduled date go live automatically. Off means they wait for someone to publish them by hand.",
  },
  {
    key: "content.requireMetaDescription",
    label: "Require meta description",
    description:
      "Block publishing when an approved translation has no meta description.",
  },
  {
    key: "content.faqSchema",
    label: "FAQ schema markup",
    description:
      "Output FAQPage structured data on CMS pages that have FAQs. Turn off if the same questions are already marked up elsewhere.",
  },
];

function ReadOnlyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/20 py-2.5 last:border-b-0">
      <span className="text-xs text-white/60">{label}</span>
      <span className="font-mono text-xs text-white/80">{value}</span>
    </div>
  );
}

export default function ContentSettings() {
  const { data: settings, isPending } = useAdminSettings();
  const updateSetting = useUpdateContentSetting();

  if (isPending)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );

  return (
    <motion.div
      animate="show"
      className="flex max-w-2xl flex-col gap-4"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/30 bg-overlay p-4">
          <div className="mb-1 text-sm font-semibold text-white">General</div>
          {/* Deliberately read-only: these are build-time values, and an editable field that
              silently fails to change anything is a worse lie than showing where they live. */}
          <div className="mb-3 text-[11px] text-white/30">
            Set at deploy time — shown here so the CMS reflects the live site
          </div>
          <ReadOnlyRow label="Site name" value={env.NEXT_PUBLIC_SITE_NAME} />
          <ReadOnlyRow
            label="Site domain"
            value={env.NEXT_PUBLIC_SITE_DOMAIN}
          />
          <ReadOnlyRow
            label="Source locale"
            value={defaultLocale.toUpperCase()}
          />
          <ReadOnlyRow
            label="Translated locales"
            value={`${locales.length} configured`}
          />
        </Card>
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/30 bg-overlay p-4">
          <div className="mb-3 text-sm font-semibold text-white">
            Publishing
          </div>
          {PUBLISHING_TOGGLES.map(({ key, label, description }) => (
            <div
              key={key}
              className="flex items-start justify-between gap-4 border-b border-border/20 py-3 last:border-b-0"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-white">{label}</div>
                <div className="mt-0.5 text-[11px] text-white/40">
                  {description}
                </div>
              </div>
              <Switch
                isDisabled={updateSetting.isPending}
                isSelected={Boolean(settings?.[key])}
                onChange={(isSelected) =>
                  updateSetting.mutate({ [key]: isSelected })
                }
              >
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch>
            </div>
          ))}
        </Card>
      </motion.div>
    </motion.div>
  );
}
