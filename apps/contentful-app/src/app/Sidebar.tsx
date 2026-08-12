"use client";

import type {
  BlogTranslationStatus,
  DeeplUsage,
  LocaleStatus,
  PublishResponse,
  RelatedCoverage,
  RevalidateResponse,
  SourceIssue,
  TranslatableField,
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

// Field ids read as content-model camelCase — "seoMetaTitle" → "seo meta title".
const fieldName = (id: string) => id.replace(/([A-Z])/g, " $1").toLowerCase();

// Row headings for the per-field buttons — sentence case, except the acronyms.
const ACRONYM_LABELS: Record<string, string> = {
  faq: "FAQ",
  seoMetaTitle: "SEO meta title",
  seoMetaDescription: "SEO meta description",
};

const fieldLabel = (id: string) =>
  ACRONYM_LABELS[id] ??
  fieldName(id).replace(/^./, (first) => first.toUpperCase());

const fieldList = (fields: TranslatableField[]) =>
  fields.map((field) => fieldName(field.id)).join(", ");

const charsIn = (fields: TranslatableField[]) =>
  fields.reduce((total, field) => total + field.chars, 0);

type ScopeId = "all" | "body" | "meta";

const SCOPES: Array<{ id: ScopeId; label: string }> = [
  { id: "all", label: "Everything" },
  { id: "body", label: "Body" },
  { id: "meta", label: "Metadata" },
];

const scopeFields = (fields: TranslatableField[], scope: ScopeId) => {
  if (scope === "all") return fields;
  const kind = scope === "body" ? "richtext" : "text";
  return fields.filter((field) => field.kind === kind);
};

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
  /** Which entries the run covers — the post itself, or linked author/category/tags. */
  entryIds: string[];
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
  const [scope, setScope] = useState<ScopeId>("all");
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
      options: { entryIds?: string[]; fields?: string[] } = {},
    ) => {
      const { entryIds = [instance.ids.entry], fields } = options;
      const controller = new AbortController();
      abortRef.current = controller;
      setFeedback(null);
      setRowErrors({});

      const total = entryIds.length * targetLocales.length;
      let succeeded = 0;
      let done = 0;

      // One request per entry and locale: a single long post can take minutes,
      // and this way each row resolves as it finishes instead of all-or-nothing.
      for (const entryId of entryIds) {
        if (controller.signal.aborted) break;
        setRun({ entryIds, entryId, total, done, pending: targetLocales });

        for (const locale of targetLocales) {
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
            ? `Finished ${succeeded} of ${total} — ${failed} failed.`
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
  const existing = targets.filter((s) => s.entryId);
  const outdated = targets.filter((s) => s.stale);
  const blocking = status.issues.filter((issue) => issue.blocking);
  const busy = run !== null || revalidating || publishing !== null;
  const entryRun = run?.entryId === sdk.ids.entry ? run : null;

  // A scope is only offered when it's a real subset of what this type has.
  const availableScopes = SCOPES.filter(({ id }) => {
    const fields = scopeFields(status.translatableFields, id);
    return id === "all"
      ? true
      : fields.length > 0 && fields.length < status.translatableFields.length;
  });
  const selected = availableScopes.some((s) => s.id === scope) ? scope : "all";
  const selectedFields = scopeFields(status.translatableFields, selected);
  // Undefined means "every field" — what a brand-new translation always gets.
  const scopedIds =
    selected === "all" ? undefined : selectedFields.map((field) => field.id);

  const estimate = (count: number, fields = selectedFields) => {
    const chars = charsIn(fields) * count;
    return chars ? ` · ≈ ${formatChars(chars)} chars` : "";
  };

  // One row per link field — a single Tags button covers every linked tag.
  const linkFields = [...new Set(status.related.map((r) => r.field))].map(
    (field) => ({
      field,
      entryIds: status.related
        .filter((r) => r.field === field)
        .map((r) => r.entryId),
    }),
  );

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
              updates={row.entryId ? fieldList(selectedFields) : null}
              onTranslate={() =>
                translate(sdk, [row.locale], {
                  fields: row.entryId ? scopedIds : undefined,
                })
              }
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
            {availableScopes.length > 1 && (
              <ScopePicker
                scopes={availableScopes}
                selected={selected}
                updates={fieldList(selectedFields)}
                disabled={busy}
                onSelect={setScope}
              />
            )}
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
                ? `Translate ${plural(missing.length, "missing language")}${estimate(missing.length, status.translatableFields)}`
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
                    {
                      fields: scopedIds,
                    },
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
                  {
                    fields: scopedIds,
                  },
                )
              }
            >
              {`Retranslate all ${targets.length} languages${estimate(targets.length)}`}
            </button>
            {selected !== "all" && missing.length > 0 && (
              <p className={styles.note}>
                New languages are always translated in full — a partial one
                couldn't be published.
              </p>
            )}
          </>
        )}
        {blocking.length > 0 && (
          <p className={styles.note}>
            Fix the blocking problems above to enable translation.
          </p>
        )}
        {status.usage && <Usage usage={status.usage} />}
      </section>

      {existing.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Redo one field</h2>
          <p className={styles.note}>
            Rewrites one field in every language that already has a translation
            — {plural(existing.length, "language")} right now. Everything else
            stays.
          </p>
          <ul className={styles.list}>
            {status.translatableFields.map((field) => (
              <FieldRow
                key={field.id}
                label={fieldLabel(field.id)}
                detail={
                  field.chars
                    ? `≈ ${formatChars(field.chars * existing.length)} chars`
                    : "Empty in English"
                }
                count={existing.length}
                disabled={busy || !field.chars || blocking.length > 0}
                onTranslate={() =>
                  translate(
                    sdk,
                    existing.map((s) => s.locale),
                    { fields: [field.id] },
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
                    ? "1 entry"
                    : `${entryIds.length} entries`
                }
                count={targets.length}
                disabled={busy}
                onTranslate={() =>
                  translate(
                    sdk,
                    targets.map((s) => s.locale),
                    { entryIds },
                  )
                }
              />
            ))}
          </ul>
          {linkFields.length > 0 && (
            <p className={styles.note}>
              Author, category and tags are separate entries shared across posts
              — redoing one changes how it reads everywhere it's linked, in
              every language.
            </p>
          )}
        </section>
      )}

      {status.related.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Linked entries</h2>
          <p className={styles.note}>
            Translating a post creates the author, category and tag entries its
            language is missing. Translating one here covers every language at
            once, for every post linking it.
          </p>
          <ul className={styles.list}>
            {status.related.map((related) => (
              <RelatedRow
                key={related.entryId}
                related={related}
                busy={busy}
                pending={!!run?.entryIds.includes(related.entryId)}
                onTranslate={() =>
                  translate(sdk, related.missingLocales, {
                    entryIds: [related.entryId],
                  })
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

function ScopePicker({
  scopes,
  selected,
  updates,
  disabled,
  onSelect,
}: {
  scopes: Array<{ id: ScopeId; label: string }>;
  selected: ScopeId;
  /** The fields this scope rewrites, spelled out under the picker. */
  updates: string;
  disabled: boolean;
  onSelect: (scope: ScopeId) => void;
}) {
  return (
    <div className={styles.scope}>
      <div className={styles.scopeRow}>
        {scopes.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={`${styles.scopeButton} ${id === selected ? styles.scopeButtonActive : ""}`}
            disabled={disabled}
            onClick={() => onSelect(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className={styles.note}>Rewrites {updates}. Everything else stays.</p>
    </div>
  );
}

function FieldRow({
  label,
  detail,
  count,
  disabled,
  onTranslate,
}: {
  label: string;
  /** What the run will cost, or why there's nothing to run. */
  detail: string;
  /** Languages the button covers, shown on it. */
  count: number;
  disabled: boolean;
  onTranslate: () => void;
}) {
  return (
    <li className={styles.row}>
      <div className={styles.rowMain}>
        <span className={styles.label}>{label}</span>
        <span className={styles.status}>{detail}</span>
        <button
          type="button"
          className={styles.button}
          disabled={disabled}
          onClick={onTranslate}
        >
          Redo {count}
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
  updates,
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
  /** Fields this row's button rewrites; null when the locale is translated in full. */
  updates: string | null;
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
            title={updates ? `Rewrites ${updates}` : undefined}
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
