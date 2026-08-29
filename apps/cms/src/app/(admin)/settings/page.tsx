import { defaultLocale, locales } from "@bloxswaps/common";
import { PANEL_CLASS } from "@cms/constants/admin";
import { env } from "@cms/env";
import {
  countPublishedPostsMissingMeta,
  listContentSettings,
} from "@cms/lib/admin/settings";
import { cn } from "@heroui/react";
import { PublishingSettings } from "./_components/PublishingSettings";

/// Mirrors the bypass in `getSession`: in development there is no proxy in front of the app, so
/// the identity on this request came from AUTH_DEV_EMAIL rather than from a verified token.
const isLocalIdentity =
  process.env.NODE_ENV !== "production" && Boolean(env.AUTH_DEV_EMAIL);

interface Fact {
  label: string;
  value: string;
  isReady: boolean;
  /// Shown only when the answer is no: what stops working, and which variable fixes it.
  note?: string;
}

export default async function SettingsPage() {
  const [values, missingMeta] = await Promise.all([
    listContentSettings(),
    countPublishedPostsMissingMeta(),
  ]);

  const canPurge = Boolean(env.WEB_APP_URL && env.REVALIDATE_SECRET);
  // The same three `uploadImage` demands. Credentials are deliberately absent from the list —
  // deployed, the task role supplies them and the SDK finds them without any variable being set.
  const canUpload = Boolean(
    env.AWS_REGION && env.S3_BUCKET && env.S3_PUBLIC_URL,
  );

  const facts: Fact[] = [
    {
      label: "Sign-in",
      value: isLocalIdentity
        ? `Local development — ${env.AUTH_DEV_EMAIL}`
        : "Cognito, through the load balancer",
      isReady: isLocalIdentity || Boolean(env.AUTH_ALB_ARN),
      note: "No identity can be verified, so every request lands on the no-access page. Needs AUTH_ALB_ARN.",
    },
    {
      label: "Public site",
      value: env.WEB_APP_URL ?? "Not set",
      isReady: Boolean(env.WEB_APP_URL),
      note: "Where published content appears. Needs WEB_APP_URL.",
    },
    {
      label: "Cache purge on publish",
      value: canPurge ? "Working" : "Not configured",
      isReady: canPurge,
      note: "A publish still succeeds, but readers keep the old copy until the site's own revalidate window passes. Needs WEB_APP_URL and REVALIDATE_SECRET.",
    },
    {
      label: "Image upload",
      value: canUpload ? "Working" : "Not configured",
      isReady: canUpload,
      note: "Adding an image to an article fails at the upload. Needs AWS_REGION, S3_BUCKET and S3_PUBLIC_URL.",
    },
    {
      label: "Locales",
      value: `${defaultLocale.toUpperCase()} source · ${locales.length} shipped`,
      isReady: true,
    },
  ];

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="font-bold text-2xl">Settings</h1>
        <p className="mt-1 max-w-xl text-foreground/50 text-xs">
          How the CMS behaves: what it checks before content goes live, and what
          the deployment it is running in is able to do.
        </p>
      </div>

      <PublishingSettings missingMeta={missingMeta} values={values} />

      {/* Read-only on purpose. These are set in the environment the app boots with, and a field
          that accepts an edit it cannot apply is a worse answer than showing where they live. */}
      <section className={cn(PANEL_CLASS, "overflow-hidden")}>
        <header className="border-border/40 border-b px-5 py-4">
          <h2 className="font-bold text-foreground text-sm">This deployment</h2>
          <p className="mt-0.5 text-[11px] text-foreground/40">
            Set outside the CMS and not editable here — but they are the answer
            when something you did quietly did not happen.
          </p>
        </header>

        <dl>
          {facts.map((fact) => (
            <div
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-border/40 border-b px-5 py-3 last:border-b-0"
              key={fact.label}
            >
              <dt className="flex min-w-44 items-center gap-2 text-foreground/55 text-xs">
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    fact.isReady ? "bg-success" : "bg-warning",
                  )}
                />
                {fact.label}
              </dt>

              <dd className="min-w-0 flex-1">
                <span
                  className={cn(
                    "break-all font-mono text-[11px]",
                    fact.isReady ? "text-foreground/80" : "text-warning",
                  )}
                >
                  {fact.value}
                </span>
                {!fact.isReady && fact.note && (
                  <p className="mt-1 max-w-lg text-[11px] text-foreground/40 leading-relaxed">
                    {fact.note}
                  </p>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
