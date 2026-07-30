"use client";

import type {
  BlogTranslationStatus,
  LocaleStatus,
  RevalidateResponse,
  TranslateResponse,
} from "@app/lib/app-types";
import { defaultLocale, toHreflang } from "@bloxswaps/common";
import { init, type SidebarAppSDK } from "@contentful/app-sdk";
import { useCallback, useEffect, useState } from "react";
import styles from "./sidebar.module.css";

const STATUS_PATH = "/api/status";
const TRANSLATE_PATH = "/api/translate";
const REVALIDATE_PATH = "/api/revalidate";

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
const localeName = (locale: string) =>
  languageNames.of(toHreflang(locale)) ?? locale;

/**
 * Calls one of our app routes with a Contentful-signed request. The signature
 * covers method, path and body, so all three must match what we send.
 */
async function signedFetch<T>(
  sdk: SidebarAppSDK,
  path: string,
  payload: Record<string, unknown>,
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
  });

  const json = await response.json();
  if (!response.ok) throw new Error(json?.message ?? response.statusText);
  return json as T;
}

export default function Sidebar() {
  const [sdk, setSdk] = useState<SidebarAppSDK | null>(null);
  const [status, setStatus] = useState<BlogTranslationStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [revalidating, setRevalidating] = useState(false);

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
      setLoadError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    if (sdk) void refresh(sdk);
  }, [sdk, refresh]);

  const translate = useCallback(
    async (instance: SidebarAppSDK, targetLocales: string[]) => {
      setFeedback(null);
      setPending(targetLocales);
      setRowErrors({});

      let succeeded = 0;
      // One request per locale: a single long post can take minutes, and this
      // way each row resolves as it finishes instead of all-or-nothing.
      for (const locale of targetLocales) {
        try {
          await signedFetch<TranslateResponse>(instance, TRANSLATE_PATH, {
            entryId: instance.ids.entry,
            targets: [locale],
          });
          succeeded += 1;
        } catch (error) {
          setRowErrors((prev) => ({
            ...prev,
            [locale]: (error as Error).message,
          }));
        }
        setPending((prev) => prev.filter((l) => l !== locale));
      }

      const failed = targetLocales.length - succeeded;
      setFeedback({
        text: failed
          ? `Translated ${succeeded} of ${targetLocales.length} locales — ${failed} failed.`
          : `Translated ${succeeded} locale${succeeded === 1 ? "" : "s"} and refreshed the live pages.`,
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
      setFeedback({ text: (error as Error).message, isError: true });
    } finally {
      setRevalidating(false);
    }
  }, []);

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

  const targets = status.statuses.filter((s) => !s.isSource && s.translatable);
  const missing = targets.filter((s) => !s.entryId);
  const busy = pending.length > 0 || revalidating;

  return (
    <div className={styles.root}>
      <section className={styles.section}>
        <h2 className={styles.heading}>Translations</h2>
        {status.currentLocale !== defaultLocale && (
          <p className={styles.note}>
            You're viewing the {localeName(status.currentLocale)} version.
            Translations are generated from the English source.
          </p>
        )}

        <ul className={styles.list}>
          {status.statuses.map((row) => (
            <LocaleRow
              key={row.locale}
              row={row}
              busy={busy}
              pending={pending.includes(row.locale)}
              error={rowErrors[row.locale]}
              onTranslate={() => translate(sdk, [row.locale])}
            />
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonPrimary}`}
          disabled={busy || missing.length === 0}
          onClick={() =>
            translate(
              sdk,
              missing.map((s) => s.locale),
            )
          }
        >
          {missing.length
            ? `Translate ${missing.length} missing language${missing.length === 1 ? "" : "s"}`
            : "All languages translated"}
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonSecondary}`}
          disabled={busy}
          onClick={() =>
            translate(
              sdk,
              targets.map((s) => s.locale),
            )
          }
        >
          Retranslate all {targets.length} languages
        </button>
      </section>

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

function LocaleRow({
  row,
  busy,
  pending,
  error,
  onTranslate,
}: {
  row: LocaleStatus;
  busy: boolean;
  pending: boolean;
  error?: string;
  onTranslate: () => void;
}) {
  const dotClass = error
    ? `${styles.dot} ${styles.dotError}`
    : row.entryId
      ? `${styles.dot} ${styles.dotPresent}`
      : styles.dot;

  return (
    <li className={styles.row}>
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
          {pending ? "Translating…" : row.entryId ? "Redo" : "Translate"}
        </button>
      )}

      {error && <p className={styles.rowError}>{error}</p>}
    </li>
  );
}
