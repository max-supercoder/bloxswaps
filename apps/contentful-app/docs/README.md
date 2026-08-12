# @bloxswaps/contentful-app

A standalone Next.js app that renders the BloxSwaps blog editor sidebar inside
Contentful. It is deployed separately from the marketing site so the sidebar
page never lives on the public web domain.

It adds a panel to the blog entry sidebar with per-language translation state,
translation buttons and a manual "refresh live pages" button.

## Architecture

```text
Contentful editor (iframe)
        │  loads
        ▼
apps/contentful-app  ──POST /api/status|translate|revalidate|publish──▶ (its own routes)
        │  translation via src/lib/contentful (CMA + DeepL)
        │
        └──POST {targets} + secret──▶  apps/web /api/contentful-revalidate
                                        (busts the Next.js cache — must run in
                                         the web process, so it stays in web)
```

- Translation logic (CMA access + DeepL) lives in `src/lib/contentful`.
- Locale config and URL paths are shared via `@bloxswaps/common`.
- **Cache revalidation cannot move here** — `revalidateTag`/`revalidatePath`
  only affect the process they run in, so this app calls the web app's
  `/api/contentful-revalidate` endpoint server-to-server.

## Request auth

All routes are authenticated with Contentful's [request verification][rv]: the
browser asks Contentful to sign the request, and the route verifies the
signature with `CONTENTFUL_APP_SIGNING_SECRET`. No secret ships to the browser.

[rv]: https://www.contentful.com/developers/docs/extensibility/app-framework/request-verification/

## How translation behaves

- `/api/status` returns the entry's per-locale translation state.
- `/api/translate` translates **one locale per call** (the sidebar fans out) so
  a long post stays within the serverless timeout. Translation always runs from
  the English source — opening the sidebar on a translation walks `alternates`
  back to English first. An optional `fields` array limits the run to those
  field ids; omit it for every field.
- `/api/revalidate` busts the caches for the entry and all its translations.
- `/api/publish` publishes one translation and busts that locale's cache.
- All 20 non-English locales are translatable; `ph`/`my` map to DeepL `TL`/`MS`
  (see `TARGET_LANG_MAP` in `src/lib/contentful/translate-blog.ts`).

## What the panel shows

- **Panel order** — the panel reads state, then cause, then work: a one-line
  headline with the only action worth taking first, then what English changed,
  then the languages that need something, with the settled ones folded behind a
  disclosure. Everything below that (per-field reruns, linked entries, cache) is
  reference, not the daily path.
- **Changed in English** — for every translation that's behind, the source is
  diffed against the version that was published when that translation ran
  (`driftSince` in `blog-translation-status.ts`, over the CMA snapshots endpoint
  that backs Contentful's own Versions panel). The panel names the fields that
  moved and offers a rerun scoped to exactly those, so a title tweak costs one
  field across N languages instead of a full retranslation. Rich text compares
  as extracted prose, so restyling a paragraph doesn't register as a change.
  Three outcomes per locale, carried on `LocaleStatus.drift`:
  - **a field list** — those fields moved; the row's Update button rewrites only
    them.
  - **empty** — English was edited, but over nothing a translation carries (a
    swapped image, a retag). The panel says so instead of nagging.
  - **`null`** — no published version reaches back that far (history is read
    `SNAPSHOT_DEPTH` deep, and each version carries the entry's full fields, so
    the list is measured in hundreds of KB). Falls back to a full rerun.

  Snapshots are written on publish only. A translation made from *unpublished*
  source edits compares against the older published version, so the diff can
  over-report; it never under-reports.
- **Redo one field** — one row per field with a button that rewrites just that
  field in every language that already has a translation. Untouched fields are
  carried over from the existing entry: the CMA replaces the whole entry on a
  `PUT`. A locale with no translation yet is always done in full; a partial new
  entry would fail validation.
- **Naming a link field re-points it** — `fields: ["tags"]` on a post rewrites
  only the `tags` links, spending no DeepL on the post itself. It's how the
  panel repairs a translation whose tags or category were added to English after
  it was written, and it's the second half of what the Tags / Category / Author
  rows do: rewrite the shared entries, then point every translation of this post
  at the one for its language. Without that second pass the languages get the
  entry but never the link.

  Both halves run over the locales the post *already* has. A language with no
  article is skipped, because there is nothing to re-point; it gets its linked
  entries from `localizedLink` when that article is eventually translated. Use
  the Linked entries section to cover every locale up front instead.

  A run that names *any* field only touches what it names. A run that names
  nothing touches everything, and a locale being created from scratch always
  gets every link regardless of scope.
- **Owned child entries (`faq`)** — a post's FAQ items are entries it owns
  rather than shared ones, so each gets a translated copy per locale
  (`TypeConfig.children` in `translate-blog.ts`). Copies are matched to the
  source list by position, so redoing the FAQ rewrites the same entries instead
  of minting a second set; a copy whose id also appears on the source is never
  reused, so English items an editor pasted in aren't overwritten. Shrinking the
  source list leaves the surplus copies unlinked, not deleted.
- **Slugs come from the English slug, not the title** — editors shorten slugs by
  hand, so a post titled "The 10 Best MM2 Knives in 2026 (Ranked by Value)" at
  `best-mm2-knives` gives every locale a translation of `best mm2 knives`. The
  three modes are `translateSlug` (blog), `copy` (category — one slug for every
  locale) and `none` (author).
- **Slugs are frozen once published** — a translated slug is minted once, on the
  translation's first run, and kept from then on. DeepL doesn't return identical
  wording twice, so re-minting it on a retranslation would move a live URL and
  404 its inbound links. Existing translations skip the slug call entirely.
- **Staleness** — a translation is behind when the English entry's
  `sys.updatedAt` is newer than its own. Every translate run rewrites the whole
  alternates mesh last, so translations always end up newer than the source
  after a run; the flag only fires once English is edited afterwards. That
  timestamp only decides *whether* to diff; what the panel reports comes from
  the diff itself.
- **Publish state** — derived from `sys.publishedVersion`: absent is a draft,
  more than one version ahead means unpublished edits. Each carries a Publish
  action, since a hand-edited translation is otherwise invisible from here.
- **Source checks** — the English entry measured against the same length
  constraints the run applies (`FieldSpec.maxLength` / `window` in
  `translate-blog.ts`). Optional fields whose translation lands outside their
  window are dropped silently, so they're flagged before a run starts.
- **DeepL usage** — `/v2/usage` for the billing period, as a single footer line.
  Per-run character estimates were deliberately dropped: they priced every
  button in the panel and drowned out what the buttons actually did. Usage
  failures are swallowed; they never block the panel.
- **Linked entries** — locale coverage of the post's author, category and each
  of its tags, one row per linked entry. Translating a post re-points these at
  the entries matching its locale, translating any the locale doesn't have yet
  (`localizedLink` in `translate-blog.ts`) — otherwise a translated page would
  carry an English byline, category name and tag labels. Filling one from this
  section covers every locale at once, for every post linking it, and re-points
  this post's own translations at them. Other posts already translated keep
  their old links until they're rerun.

## One-time setup

### 1. Create the App Definition

Contentful: **Organization settings → Apps → Create app**.

- **Name:** `BloxSwaps Tools`
- **Frontend URL:** the deployed URL of this app (e.g.
  `https://contentful-app.bloxswaps.com`, or `http://localhost:3005` for local dev)
- **Locations:** tick **Entry sidebar** only.

Copy the **App Definition ID** from the URL after saving.

### 2. Generate the signing secret

```bash
cd apps/contentful-app
pnpm contentful:app-secret --org=<organizationId> --app=<appDefinitionId>
```

Store the printed value as `CONTENTFUL_APP_SIGNING_SECRET` (shown only once).

### 3. Install & place the app

- Space → **Apps → BloxSwaps Tools → Install**.
- **Content model → Blog → Sidebar → Add app → BloxSwaps Tools**, then save.

## Environment variables

See `.env.example`. In short: `CONTENTFUL_SPACE_ID`, `CONTENTFUL_ENVIRONMENT`,
`CONTENTFUL_MANAGEMENT_TOKEN`, `DEEPL_API_KEY`, `CONTENTFUL_APP_SIGNING_SECRET`,
`SITE_URL` for the per-locale "View" links, plus `WEB_REVALIDATE_URL` +
`REVALIDATE_SECRET` to reach the web app's revalidation endpoint.

## Local development

```bash
pnpm --filter @bloxswaps/contentful-app dev   # http://localhost:3005
```

Point a dev App Definition's frontend URL at `http://localhost:3005`. The
signing secret is per App Definition, so a localhost app needs its own secret.
Set `WEB_REVALIDATE_URL` to your local web app (e.g.
`http://localhost:3000/api/contentful-revalidate`).
