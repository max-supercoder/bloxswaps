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

interface Run {
  /** Which entry is being translated — the post itself, or a linked author/category. */
  entryId: string;
  total: number;
  /** Locales still queued; the first is the one in flight. */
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
      entryId: string = instance.ids.entry,
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setFeedback(null);
      setRowErrors({});
      setRun({ entryId, total: targetLocales.length, pending: targetLocales });

      let succeeded = 0;
      // One request per locale: a single long post can take minutes, and this
      // way each row resolves as it finishes instead of all-or-nothing.
      for (const locale of targetLocales) {
        if (controller.signal.aborted) break;
        try {
          await signedFetch<TranslateResponse>(
            instance,
            TRANSLATE_PATH,
            { entryId, targets: [locale] },
            controller.signal,
          );
          succeeded += 1;
        } catch (error) {
          if (controller.signal.aborted) break;
          setRowErrors((prev) => ({ ...prev, [locale]: errorText(error) }));
        }
        setRun((prev) =>
          prev
            ? { ...prev, pending: prev.pending.filter((l) => l !== locale) }
            : prev,
        );
      }

      const cancelled = controller.signal.aborted;
      const failed = cancelled ? 0 : targetLocales.length - succeeded;
      setRun(null);
      abortRef.current = null;

      setFeedback({
        text: cancelled
          ? `Stopped after ${plural(succeeded, "language")}. The rest were left untouched.`
          : failed
            ? `Translated ${succeeded} of ${targetLocales.length} languages — ${failed} failed.`
            : `Translated ${plural(succeeded, "language")} and refreshed the live pages.`,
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
        <p className={styles.note}>Loading translations…</p>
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
  const outdated = targets.filter((s) => s.stale);
  const blocking = status.issues.filter((issue) => issue.blocking);
  const busy = run !== null || revalidating || publishing !== null;
  const entryRun = run?.entryId === sdk.ids.entry ? run : null;

  const estimate = (count: number) =>
    status.charsPerLocale
      ? ` · ≈ ${formatChars(status.charsPerLocale * count)} chars`
      : "";

  return (
    <div className={styles.root}>
      {status.issues.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Before translating</h2>
          <ul className={styles.issues}>
            {status.issues.map((issue) => (
              <IssueRow key={issue.field} issue={issue} />
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.heading}>Translations</h2>
        {status.currentLocale !== defaultLocale && (
          <p className={styles.note}>
            You're viewing the {localeName(status.currentLocale)} version.
            Translations are generated from the English source.
          </p>
        )}
        {outdated.length > 0 && source?.updatedAt && (
          <p className={styles.note}>
            English was edited {timeAgo(source.updatedAt)} —{" "}
            {plural(outdated.length, "translation")} predate that change.
          </p>
        )}

        <ul className={styles.list}>
          {status.statuses.map((row) => (
            <LocaleRow
              key={row.locale}
              row={row}
              busy={busy}
              pending={!!entryRun?.pending.includes(row.locale)}
              publishing={publishing === row.entryId}
              isCurrent={row.entryId === sdk.ids.entry}
              error={rowErrors[row.locale]}
              onTranslate={() => translate(sdk, [row.locale])}
              onPublish={() => row.entryId && publish(sdk, row.entryId)}
              onOpen={() => row.entryId && openEntry(sdk, row.entryId)}
            />
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        {run ? (
          <Progress run={run} onCancel={() => abortRef.current?.abort()} />
        ) : (
          <>
            <button
              type="button"
              className={`${styles.button} ${styles.buttonPrimary}`}
              disabled={busy || missing.length === 0 || blocking.length > 0}
              onClick={() =>
                translate(
                  sdk,
                  missing.map((s) => s.locale),
                )
              }
            >
              {missing.length
                ? `Translate ${plural(missing.length, "missing language")}${estimate(missing.length)}`
                : "All languages translated"}
            </button>
            {outdated.length > 0 && (
              <button
                type="button"
                className={`${styles.button} ${missing.length ? styles.buttonSecondary : styles.buttonPrimary}`}
                disabled={busy || blocking.length > 0}
                onClick={() =>
                  translate(
                    sdk,
                    outdated.map((s) => s.locale),
                  )
                }
              >
                {`Update ${plural(outdated.length, "out-of-date language")}${estimate(outdated.length)}`}
              </button>
            )}
            <button
              type="button"
              className={`${styles.button} ${styles.buttonSecondary}`}
              disabled={busy || targets.length === 0 || blocking.length > 0}
              onClick={() =>
                translate(
                  sdk,
                  targets.map((s) => s.locale),
                )
              }
            >
              {`Retranslate all ${targets.length} languages${estimate(targets.length)}`}
            </button>
          </>
        )}
        {blocking.length > 0 && (
          <p className={styles.note}>
            Fix the blocking problems above to enable translation.
          </p>
        )}
        {status.usage && <Usage usage={status.usage} />}
      </section>

      {status.related.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Linked entries</h2>
          <p className={styles.note}>
            A translated post falls back to the English author or category when
            that language is missing here.
          </p>
          <ul className={styles.list}>
            {status.related.map((related) => (
              <RelatedRow
                key={related.field}
                related={related}
                busy={busy}
                pending={run?.entryId === related.entryId}
                onTranslate={() =>
                  translate(sdk, related.missingLocales, related.entryId)
                }
                onOpen={() => openEntry(sdk, related.entryId)}
              />
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.heading}>Publishing</h2>
        <p className={styles.note}>
          Pages are cached. Use this after publishing or editing to push the
          change live immediately instead of waiting for the cache to expire.
        </p>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonSecondary}`}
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
    </div>
  );
}

function Progress({ run, onCancel }: { run: Run; onCancel: () => void }) {
  const done = run.total - run.pending.length;
  const current = run.pending[0];

  return (
    <div className={styles.progress}>
      <div className={styles.progressText}>
        <span>
          {current ? `Translating ${localeName(current)}…` : "Finishing…"}
        </span>
        <span className={styles.code}>
          {done}/{run.total}
        </span>
      </div>
      <div className={styles.bar}>
        <div
          className={styles.barFill}
          style={{ width: `${(done / run.total) * 100}%` }}
        />
      </div>
      <button
        type="button"
        className={`${styles.button} ${styles.buttonSecondary}`}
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
  const used = Math.min(usage.characterCount / usage.characterLimit, 1);

  return (
    <div className={styles.usage}>
      <div
        className={styles.progressText}
        title={`${usage.characterCount.toLocaleString()} characters translated this billing period`}
      >
        <span>DeepL usage</span>
        <span className={styles.code}>
          {unlimited
            ? `${formatChars(usage.characterCount)} chars this period`
            : `${formatChars(usage.characterCount)} / ${formatChars(usage.characterLimit)} chars`}
        </span>
      </div>
      {!unlimited && (
        <div className={styles.bar}>
          <div
            className={`${styles.barFill} ${used > 0.9 ? styles.barFillWarn : ""}`}
            style={{ width: `${used * 100}%` }}
          />
        </div>
      )}
    </div>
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
  /** The entry the sidebar is already open on — no point offering to open it. */
  isCurrent: boolean;
  error?: string;
  onTranslate: () => void;
  onPublish: () => void;
  onOpen: () => void;
}) {
  const unpublished =
    row.publishState === "draft" || row.publishState === "changed";
  const dotClass = error
    ? `${styles.dot} ${styles.dotError}`
    : !row.entryId
      ? styles.dot
      : row.stale || unpublished
        ? `${styles.dot} ${styles.dotWarn}`
        : `${styles.dot} ${styles.dotPresent}`;

  return (
    <li className={styles.row}>
      <div className={styles.rowMain}>
        <span className={dotClass} />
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
              ? "Translating…"
              : row.stale
                ? "Update"
                : row.entryId
                  ? "Redo"
                  : "Translate"}
          </button>
        )}
      </div>

      {row.entryId && (
        <div className={styles.meta}>
          {row.stale && <span className={styles.pillWarn}>Out of date</span>}
          {row.publishState === "draft" && (
            <span className={styles.pillWarn}>Draft</span>
          )}
          {row.publishState === "changed" && (
            <span className={styles.pillWarn}>Unpublished edits</span>
          )}
          {unpublished && (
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
          className={`${styles.dot} ${related.missingLocales.length ? styles.dotWarn : styles.dotPresent}`}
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
            {pending
              ? "Translating…"
              : `Translate ${related.missingLocales.length}`}
          </button>
        )}
      </div>
      <div className={styles.meta}>
        <span className={styles.status}>{related.field}</span>
        <button type="button" className={styles.textButton} onClick={onOpen}>
          Edit
        </button>
      </div>
    </li>
  );
}
