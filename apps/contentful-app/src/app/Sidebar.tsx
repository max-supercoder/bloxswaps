"use client";

import type {
  BlogTranslationStatus,
  DeeplUsage,
  LocaleStatus,
  PublishResponse,
  RelatedCoverage,
  RevalidateResponse,
  SourceIssue,
  TranslateResponse,
} from "@app/lib/app-types";
import { defaultLocale, toHreflang } from "@bloxswaps/common";
import { init, type SidebarAppSDK } from "@contentful/app-sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./sidebar.module.css";

const STATUS_PATH = "/api/status";
const TRANSLATE_PATH = "/api/translate";
const REVALIDATE_PATH = "/api/revalidate";
const PUBLISH_PATH = "/api/publish";

// DeepL reports unlimited plans as an absurd limit rather than omitting it.
const UNLIMITED_CHARS = 1e12;

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
const localeName = (locale: string) =>
  languageNames.of(toHreflang(locale)) ?? locale;

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const TIME_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

function timeAgo(iso: string) {
  const elapsed = Date.now() - Date.parse(iso);
  for (const [unit, ms] of TIME_UNITS)
    if (elapsed >= ms)
      return relativeTime.format(-Math.floor(elapsed / ms), unit);
  return "just now";
}

const formatChars = (count: number) =>
  count >= 1000
    ? `${(count / 1000).toFixed(count >= 10_000 ? 0 : 1)}k`
    : String(count);

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

// Field ids read as content-model camelCase: "seoMetaTitle" is "seo meta title".
const fieldName = (id: string) => id.replace(/([A-Z])/g, " $1").toLowerCase();

// Row headings for the per-field controls, sentence case except the acronyms.
const ACRONYM_LABELS: Record<string, string> = {
  faq: "FAQ",
  seoMetaTitle: "SEO meta title",
  seoMetaDescription: "SEO meta description",
};

const fieldLabel = (id: string) =>
  ACRONYM_LABELS[id] ??
  fieldName(id).replace(/^./, (first) => first.toUpperCase());

const listNames = (ids: string[]) => {
  const names = ids.map(fieldName);
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};

/**
 * A translation is worth redoing when English moved *and* the move touched
 * prose. An edit that only swapped the hero image leaves `drift` empty, and a
 * post whose history doesn't reach back far enough leaves it null.
 */
const isBehind = (row: LocaleStatus) =>
  row.stale && (row.drift === null || row.drift.length > 0);

const isUnpublished = (row: LocaleStatus) =>
  row.publishState === "draft" || row.publishState === "changed";

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

/**
 * Calls one of our app routes with a Contentful-signed request. The signature
 * covers method, path and body, so all three must match what we send.
 */
async function signedFetch<T>(
  sdk: SidebarAppSDK,
  path: string,
  payload: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const appDefinitionId = sdk.ids.app;
  if (!appDefinitionId)
    throw new Error("This app is not installed in the current space.");

  const body = JSON.stringify(payload);
  const headers = { "Content-Type": "application/json" };

  const { additionalHeaders } = await sdk.cma.appSignedRequest.create(
    { appDefinitionId },
    { method: "POST", path, headers, body },
  );

  const response = await fetch(path, {
    method: "POST",
    headers: { ...headers, ...additionalHeaders },
    body,
    signal,
  });

  const json = await response.json();
  if (!response.ok) throw new Error(json?.message ?? response.statusText);
  return json as T;
}

/** One entry to translate, and how much of it. */
interface Job {
  entryId: string;
  /** Absent means every field. */
  fields?: string[];
  /** Absent means the run's own locale list. */
  locales?: string[];
}

interface Run {
  jobs: Job[];
  /** The entry in flight. */
  entryId: string;
  total: number;
  done: number;
  /** Locales still queued for the entry in flight; the first is the one running. */
  pending: string[];
}

export default function Sidebar() {
  const [sdk, setSdk] = useState<SidebarAppSDK | null>(null);
  const [status, setStatus] = useState<BlogTranslationStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [revalidating, setRevalidating] = useState(false);
  const [publishing, setPublishing] = useState<string | null>(null);
  const [showSettled, setShowSettled] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    init<SidebarAppSDK>((instance) => {
      instance.window.startAutoResizer();
      setSdk(instance);
    });
  }, []);

  const refresh = useCallback(async (instance: SidebarAppSDK) => {
    try {
      setStatus(
        await signedFetch<BlogTranslationStatus>(instance, STATUS_PATH, {
          entryId: instance.ids.entry,
        }),
      );
      setLoadError(null);
    } catch (error) {
      setLoadError(errorText(error));
    }
  }, []);

  useEffect(() => {
    if (sdk) void refresh(sdk);
  }, [sdk, refresh]);

  const translate = useCallback(
    async (
      instance: SidebarAppSDK,
      targetLocales: string[],
      jobs: Job[] = [{ entryId: instance.ids.entry }],
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setFeedback(null);
      setRowErrors({});

      const localesFor = (job: Job) => job.locales ?? targetLocales;
      const total = jobs.reduce((sum, job) => sum + localesFor(job).length, 0);
      let succeeded = 0;
      let done = 0;

      // One request per entry and locale: a single long post can take minutes,
      // and this way each row resolves as it finishes instead of all-or-nothing.
      for (const job of jobs) {
        if (controller.signal.aborted) break;
        const { entryId, fields } = job;
        const jobLocales = localesFor(job);
        setRun({ jobs, entryId, total, done, pending: jobLocales });

        for (const locale of jobLocales) {
          if (controller.signal.aborted) break;
          try {
            await signedFetch<TranslateResponse>(
              instance,
              TRANSLATE_PATH,
              { entryId, targets: [locale], fields },
              controller.signal,
            );
            succeeded += 1;
          } catch (error) {
            if (controller.signal.aborted) break;
            setRowErrors((prev) => ({ ...prev, [locale]: errorText(error) }));
          }
          done += 1;
          setRun((prev) =>
            prev
              ? {
                  ...prev,
                  done,
                  pending: prev.pending.filter((l) => l !== locale),
                }
              : prev,
          );
        }
      }

      const cancelled = controller.signal.aborted;
      const failed = cancelled ? 0 : total - succeeded;
      setRun(null);
      abortRef.current = null;

      setFeedback({
        text: cancelled
          ? `Stopped after ${succeeded} of ${total}. The rest were left untouched.`
          : failed
            ? `Finished ${succeeded} of ${total}, ${failed} failed.`
            : `Translated ${plural(targetLocales.length, "language")} and refreshed the live pages.`,
        isError: failed > 0,
      });
      await refresh(instance);
    },
    [refresh],
  );

  const revalidate = useCallback(async (instance: SidebarAppSDK) => {
    setFeedback(null);
    setRevalidating(true);
    try {
      const result = await signedFetch<RevalidateResponse>(
        instance,
        REVALIDATE_PATH,
        { entryId: instance.ids.entry },
      );
      setFeedback({
        text: `Refreshed ${result.revalidated.length} cache entries. The live pages will show the latest content on the next load.`,
        isError: false,
      });
    } catch (error) {
      setFeedback({ text: errorText(error), isError: true });
    } finally {
      setRevalidating(false);
    }
  }, []);

  const publish = useCallback(
    async (instance: SidebarAppSDK, entryId: string) => {
      setFeedback(null);
      setPublishing(entryId);
      try {
        await signedFetch<PublishResponse>(instance, PUBLISH_PATH, { entryId });
        setFeedback({ text: "Published and refreshed.", isError: false });
        await refresh(instance);
      } catch (error) {
        setFeedback({ text: errorText(error), isError: true });
      } finally {
        setPublishing(null);
      }
    },
    [refresh],
  );

  const openEntry = useCallback(
    async (instance: SidebarAppSDK, entryId: string) => {
      await instance.navigator.openEntry(entryId, {
        slideIn: { waitForClose: true },
      });
      await refresh(instance);
    },
    [refresh],
  );

  if (loadError)
    return (
      <div className={styles.root}>
        <p className={`${styles.feedback} ${styles.feedbackError}`}>
          {loadError}
        </p>
      </div>
    );

  if (!sdk || !status)
    return (
      <div className={styles.root}>
        <output className={styles.skeleton} aria-label="Loading translations">
          <span className={styles.skeletonLine} />
          <span className={styles.skeletonLine} />
          <span className={styles.skeletonLine} />
        </output>
      </div>
    );

  if (status.notReady)
    return (
      <div className={styles.root}>
        <p className={styles.note}>{status.notReady}</p>
      </div>
    );

  const source = status.statuses.find((s) => s.isSource);
  const targets = status.statuses.filter((s) => !s.isSource && s.translatable);
  const missing = targets.filter((s) => !s.entryId);
  const translated = targets.filter((s) => s.entryId);
  const behind = translated.filter(isBehind);
  const unpublished = translated.filter(isUnpublished);
  // English moved, but over fields no translation carries.
  const unaffected = translated.filter((s) => s.stale && !isBehind(s));

  const needsWork = targets.filter(
    (row) => !row.entryId || isBehind(row) || isUnpublished(row),
  );
  const settled = targets.filter((row) => !needsWork.includes(row));

  const blocking = status.issues.filter((issue) => issue.blocking);
  const busy = run !== null || revalidating || publishing !== null;
  const entryRun = run?.entryId === sdk.ids.entry ? run : null;

  // The union of what English changed across every translation that's behind.
  const driftFields = [...new Set(behind.flatMap((row) => row.drift ?? []))];
  const driftUnknown = behind.some((row) => row.drift === null);
  // A run scoped to the changed fields, unless the history couldn't say.
  const driftScope =
    driftUnknown || !driftFields.length ? undefined : driftFields;

  // A row that's behind redoes only what moved; anything else is a full run.
  const scopeFor = (row: LocaleStatus) =>
    row.drift?.length ? row.drift : undefined;

  // One row per link field, so a single Tags control covers every linked tag.
  const linkFields = [...new Set(status.related.map((r) => r.field))].map(
    (field) => ({
      field,
      entryIds: status.related
        .filter((r) => r.field === field)
        .map((r) => r.entryId),
    }),
  );

  const headline = missing.length
    ? behind.length
      ? `${missing.length} missing, ${behind.length} behind English`
      : `${plural(missing.length, "language")} not translated yet`
    : behind.length
      ? `${plural(behind.length, "translation")} behind English`
      : unpublished.length
        ? `${plural(unpublished.length, "translation")} not published`
        : `All ${targets.length} languages up to date`;

  return (
    <div className={styles.root}>
      <header className={styles.summary}>
        <p
          className={`${styles.headline} ${needsWork.length ? "" : styles.headlineCalm}`}
        >
          {headline}
        </p>
        {status.currentLocale !== defaultLocale && (
          <p className={styles.note}>
            You are on the {localeName(status.currentLocale)} version. Every
            translation is generated from the English source.
          </p>
        )}
        {unaffected.length > 0 && (
          <p className={styles.note}>
            {plural(unaffected.length, "translation")} predate the last English
            edit, but it changed nothing they carry.
          </p>
        )}

        {run ? (
          <Progress run={run} onCancel={() => abortRef.current?.abort()} />
        ) : (
          missing.length > 0 && (
            <button
              type="button"
              className={`${styles.button} ${styles.buttonPrimary}`}
              disabled={busy || blocking.length > 0}
              onClick={() =>
                translate(
                  sdk,
                  missing.map((s) => s.locale),
                )
              }
            >
              Translate {plural(missing.length, "missing language")}
            </button>
          )
        )}
      </header>

      {status.issues.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Source problems</h2>
          <ul className={styles.plain}>
            {status.issues.map((issue) => (
              <IssueRow key={issue.field} issue={issue} />
            ))}
          </ul>
          {blocking.length > 0 && (
            <p className={styles.note}>
              Translation is blocked until these are fixed.
            </p>
          )}
        </section>
      )}

      {behind.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Changed in English</h2>
          <p className={styles.note}>
            {source?.updatedAt ? `Edited ${timeAgo(source.updatedAt)}. ` : ""}
            {driftUnknown
              ? "The version history does not reach back to when these translations were made, so every field gets redone."
              : `Compared against the version each translation was made from, ${listNames(driftFields)} moved.`}
          </p>
          {!driftUnknown && (
            <ul className={styles.plain}>
              {status.translatableFields.map((field) => (
                <DiffRow
                  key={field.id}
                  label={fieldLabel(field.id)}
                  changed={driftFields.includes(field.id)}
                />
              ))}
            </ul>
          )}
          <button
            type="button"
            className={`${styles.button} ${styles.buttonPrimary}`}
            disabled={busy || blocking.length > 0}
            onClick={() =>
              translate(
                sdk,
                behind.map((s) => s.locale),
                [{ entryId: sdk.ids.entry, fields: driftScope }],
              )
            }
          >
            {driftScope
              ? `Redo ${listNames(driftScope)} in ${plural(behind.length, "language")}`
              : `Retranslate ${plural(behind.length, "language")}`}
          </button>
        </section>
      )}

      {needsWork.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>
            Needs work <span className={styles.count}>{needsWork.length}</span>
          </h2>
          <ul className={styles.list}>
            {needsWork.map((row) => (
              <LocaleRow
                key={row.locale}
                row={row}
                busy={busy}
                pending={!!entryRun?.pending.includes(row.locale)}
                publishing={publishing === row.entryId}
                isCurrent={row.entryId === sdk.ids.entry}
                error={rowErrors[row.locale]}
                onTranslate={() =>
                  translate(
                    sdk,
                    [row.locale],
                    [{ entryId: sdk.ids.entry, fields: scopeFor(row) }],
                  )
                }
                onPublish={() => row.entryId && publish(sdk, row.entryId)}
                onOpen={() => row.entryId && openEntry(sdk, row.entryId)}
              />
            ))}
          </ul>
        </section>
      )}

      {settled.length > 0 && (
        <section className={styles.section}>
          <button
            type="button"
            className={styles.disclosure}
            aria-expanded={showSettled}
            onClick={() => setShowSettled((open) => !open)}
          >
            <span className={styles.chevron} data-open={showSettled} />
            {plural(settled.length, "language")} up to date
          </button>
          {showSettled && (
            <ul className={styles.list}>
              {settled.map((row) => (
                <LocaleRow
                  key={row.locale}
                  row={row}
                  busy={busy}
                  pending={!!entryRun?.pending.includes(row.locale)}
                  publishing={publishing === row.entryId}
                  isCurrent={row.entryId === sdk.ids.entry}
                  error={rowErrors[row.locale]}
                  onTranslate={() =>
                    translate(
                      sdk,
                      [row.locale],
                      [{ entryId: sdk.ids.entry, fields: scopeFor(row) }],
                    )
                  }
                  onPublish={() => row.entryId && publish(sdk, row.entryId)}
                  onOpen={() => row.entryId && openEntry(sdk, row.entryId)}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {translated.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Redo one field</h2>
          <p className={styles.note}>
            Rewrites a single field in the{" "}
            {plural(translated.length, "language")} already translated, and
            leaves everything else as it is.
          </p>
          <ul className={styles.list}>
            {status.translatableFields.map((field) => (
              <FieldRow
                key={field.id}
                label={fieldLabel(field.id)}
                detail={field.chars ? null : "Not set in English"}
                disabled={busy || !field.chars || blocking.length > 0}
                onTranslate={() =>
                  translate(
                    sdk,
                    translated.map((s) => s.locale),
                    [{ entryId: sdk.ids.entry, fields: [field.id] }],
                  )
                }
              />
            ))}
            {linkFields.map(({ field, entryIds }) => (
              <FieldRow
                key={field}
                label={fieldLabel(field)}
                detail={
                  entryIds.length === 1
                    ? "shared entry"
                    : `${entryIds.length} shared entries`
                }
                disabled={busy}
                // Redo the shared entries first, then re-point this post's
                // translations at them. Without the second pass the languages
                // get the entry but never the link.
                onTranslate={() =>
                  translate(
                    sdk,
                    translated.map((s) => s.locale),
                    [
                      ...entryIds.map((entryId) => ({ entryId })),
                      { entryId: sdk.ids.entry, fields: [field] },
                    ],
                  )
                }
              />
            ))}
          </ul>
          {linkFields.length > 0 && (
            <p className={styles.note}>
              Author, category and tags live in their own entries. Redoing one
              rewrites them, then points each translation of this post at the
              one for its language. Languages with no article yet are skipped,
              and get linked when one is translated. The rewrite also changes
              how they read on every other post linking them.
            </p>
          )}
          <button
            type="button"
            className={styles.disclosure}
            disabled={busy || blocking.length > 0}
            onClick={() =>
              translate(
                sdk,
                translated.map((s) => s.locale),
              )
            }
          >
            Or retranslate every field in all{" "}
            {plural(translated.length, "language")}
          </button>
        </section>
      )}

      {status.related.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Linked entries</h2>
          <ul className={styles.list}>
            {status.related.map((related) => (
              <RelatedRow
                key={related.entryId}
                related={related}
                busy={busy}
                pending={
                  !!run?.jobs.some((job) => job.entryId === related.entryId)
                }
                // Fill the linked entry's gaps, then re-point the translations
                // this post already has. Locales the post doesn't cover are
                // left alone; translating it later links them anyway.
                onTranslate={() =>
                  translate(sdk, related.missingLocales, [
                    { entryId: related.entryId },
                    {
                      entryId: sdk.ids.entry,
                      fields: [related.field],
                      locales: translated.map((s) => s.locale),
                    },
                  ])
                }
                onOpen={() => openEntry(sdk, related.entryId)}
              />
            ))}
          </ul>
          <p className={styles.note}>
            Translating a post creates the entries its language is missing.
            Filling one here covers every language at once, and re-points this
            post's translations at them.
          </p>
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.heading}>Live pages</h2>
        <p className={styles.note}>
          Pages are cached. Use this after editing by hand to push the change
          live instead of waiting for the cache to expire.
        </p>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonWide}`}
          disabled={busy}
          onClick={() => revalidate(sdk)}
        >
          {revalidating ? "Refreshing…" : "Refresh live pages now"}
        </button>
      </section>

      {feedback && (
        <p
          className={`${styles.feedback} ${feedback.isError ? styles.feedbackError : ""}`}
        >
          {feedback.text}
        </p>
      )}

      {status.usage && <Usage usage={status.usage} />}
    </div>
  );
}

function DiffRow({ label, changed }: { label: string; changed: boolean }) {
  return (
    <li className={`${styles.diff} ${changed ? styles.diffChanged : ""}`}>
      <span className={styles.diffLabel}>{label}</span>
      <span className={styles.diffState}>
        {changed ? "changed" : "unchanged"}
      </span>
    </li>
  );
}

function FieldRow({
  label,
  detail,
  disabled,
  onTranslate,
}: {
  label: string;
  /** Why the row is inert, or where its content lives. Null when unremarkable. */
  detail: string | null;
  disabled: boolean;
  onTranslate: () => void;
}) {
  return (
    <li className={styles.row}>
      <div className={styles.rowMain}>
        <span className={styles.label}>{label}</span>
        {detail && <span className={styles.status}>{detail}</span>}
        <button
          type="button"
          className={styles.button}
          disabled={disabled}
          onClick={onTranslate}
        >
          Redo
        </button>
      </div>
    </li>
  );
}

function Progress({ run, onCancel }: { run: Run; onCancel: () => void }) {
  const current = run.pending[0];

  return (
    <div className={styles.progress}>
      <div className={styles.progressText}>
        <span>
          {current ? `Translating ${localeName(current)}…` : "Finishing…"}
        </span>
        <span className={styles.code}>
          {run.done}/{run.total}
        </span>
      </div>
      <div className={styles.bar}>
        <div
          className={styles.barFill}
          style={{ width: `${(run.done / run.total) * 100}%` }}
        />
      </div>
      <button
        type="button"
        className={`${styles.button} ${styles.buttonWide}`}
        onClick={onCancel}
      >
        Stop after this language
      </button>
    </div>
  );
}

function Usage({ usage }: { usage: DeeplUsage }) {
  const unlimited =
    !usage.characterLimit || usage.characterLimit >= UNLIMITED_CHARS;

  return (
    <p
      className={styles.usage}
      title={`${usage.characterCount.toLocaleString()} characters translated this billing period`}
    >
      <span>DeepL this period</span>
      <span className={styles.code}>
        {unlimited
          ? `${formatChars(usage.characterCount)} chars`
          : `${formatChars(usage.characterCount)} / ${formatChars(usage.characterLimit)} chars`}
      </span>
    </p>
  );
}

function IssueRow({ issue }: { issue: SourceIssue }) {
  return (
    <li
      className={`${styles.issue} ${issue.blocking ? styles.issueBlocking : ""}`}
    >
      <strong className={styles.issueLabel}>{issue.label}</strong>{" "}
      {issue.message}
    </li>
  );
}

function LocaleRow({
  row,
  busy,
  pending,
  publishing,
  isCurrent,
  error,
  onTranslate,
  onPublish,
  onOpen,
}: {
  row: LocaleStatus;
  busy: boolean;
  pending: boolean;
  publishing: boolean;
  /** The entry the sidebar is already open on, so there's no point offering to open it. */
  isCurrent: boolean;
  error?: string;
  onTranslate: () => void;
  onPublish: () => void;
  onOpen: () => void;
}) {
  const behind = isBehind(row);
  const state = error
    ? "error"
    : !row.entryId
      ? "missing"
      : behind || isUnpublished(row)
        ? "warn"
        : "ok";

  return (
    <li className={styles.row}>
      <div className={styles.rowMain}>
        <span className={styles.dot} data-state={state} />
        <span className={styles.label}>
          {localeName(row.locale)}{" "}
          <span className={styles.code}>{row.locale}</span>
        </span>

        {row.isSource ? (
          <span className={styles.status}>Source</span>
        ) : !row.translatable ? (
          <span className={styles.status}>Unsupported</span>
        ) : (
          <button
            type="button"
            className={styles.button}
            disabled={busy}
            onClick={onTranslate}
          >
            {pending
              ? "Working…"
              : behind
                ? "Update"
                : row.entryId
                  ? "Redo"
                  : "Translate"}
          </button>
        )}
      </div>

      {row.entryId && (
        <div className={styles.meta}>
          {behind &&
            (row.drift?.length ? (
              <span className={styles.pill}>
                Behind on {listNames(row.drift)}
              </span>
            ) : (
              <span className={styles.pill}>Behind English</span>
            ))}
          {row.publishState === "draft" && (
            <span className={styles.pill}>Draft</span>
          )}
          {row.publishState === "changed" && (
            <span className={styles.pill}>Unpublished edits</span>
          )}
          {isUnpublished(row) && (
            <button
              type="button"
              className={styles.textButton}
              disabled={busy}
              onClick={onPublish}
            >
              {publishing ? "Publishing…" : "Publish"}
            </button>
          )}
          {row.url && (
            <a
              className={styles.textButton}
              href={row.url}
              target="_blank"
              rel="noreferrer"
            >
              View
            </a>
          )}
          {!isCurrent && (
            <button
              type="button"
              className={styles.textButton}
              onClick={onOpen}
            >
              Edit
            </button>
          )}
        </div>
      )}

      {error && <p className={styles.rowError}>{error}</p>}
    </li>
  );
}

function RelatedRow({
  related,
  busy,
  pending,
  onTranslate,
  onOpen,
}: {
  related: RelatedCoverage;
  busy: boolean;
  pending: boolean;
  onTranslate: () => void;
  onOpen: () => void;
}) {
  const total = related.translatedCount + related.missingLocales.length;

  return (
    <li className={styles.row}>
      <div className={styles.rowMain}>
        <span
          className={styles.dot}
          data-state={related.missingLocales.length ? "warn" : "ok"}
        />
        <span className={styles.label}>
          {related.title}{" "}
          <span className={styles.code}>
            {related.translatedCount}/{total}
          </span>
        </span>

        {related.missingLocales.length > 0 && (
          <button
            type="button"
            className={styles.button}
            disabled={busy}
            onClick={onTranslate}
          >
            {pending ? "Working…" : `Fill ${related.missingLocales.length}`}
          </button>
        )}
      </div>
      <div className={styles.meta}>
        <span className={styles.status}>{fieldName(related.field)}</span>
        <button type="button" className={styles.textButton} onClick={onOpen}>
          Edit
        </button>
      </div>
    </li>
  );
}
