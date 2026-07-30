# @bloxswaps/contentful-app

A standalone Next.js app that renders the BloxSwaps blog editor sidebar inside
Contentful. It is deployed separately from the marketing site so the sidebar
page never lives on the public web domain.

It adds a panel to the blog entry sidebar with per-language translation buttons
and a manual "refresh live pages" button.

## Architecture

```text
Contentful editor (iframe)
        │  loads
        ▼
apps/contentful-app  ──POST /api/status|translate|revalidate──▶ (its own routes)
        │  translation via @bloxswaps/contentful (CMA + DeepL)
        │
        └──POST {targets} + secret──▶  apps/web /api/contentful-revalidate
                                        (busts the Next.js cache — must run in
                                         the web process, so it stays in web)
```

- Shared translation logic (CMA access + DeepL) lives in `@bloxswaps/contentful`
  and is reused by the web app's auto-translate webhook and admin dashboard.
- Locale config is shared via `@bloxswaps/common`.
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
  back to English first.
- `/api/revalidate` busts the caches for the entry and all its translations.
- All 14 locales are translatable; `ph`/`my` map to DeepL `TL`/`MS` (see
  `TARGET_LANG_MAP` in `packages/contentful/src/translate-blog.ts`).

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
plus `WEB_REVALIDATE_URL` + `REVALIDATE_SECRET` to reach the web app's
revalidation endpoint.

## Local development

```bash
pnpm --filter @bloxswaps/contentful-app dev   # http://localhost:3005
```

Point a dev App Definition's frontend URL at `http://localhost:3005`. The
signing secret is per App Definition, so a localhost app needs its own secret.
Set `WEB_REVALIDATE_URL` to your local web app (e.g.
`http://localhost:3000/api/contentful-revalidate`).
