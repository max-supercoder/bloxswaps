# Content API — Public Read Contract

The eleven endpoints the public site uses to read published content, the cache tags that keep them fresh, and the webhook that busts them.

This is the entire interface between wherever content is authored and what bloxswaps.com renders. The CMS is moving to a standalone app; everything else about it can change, but this surface cannot without a matching change in `apps/web`. Treat it as frozen.

**Consumer:** `apps/web/src/lib/api/public-content.ts` — kept out of `lib/api/index.ts` on purpose, because that barrel is pulled into the client bundle and these are Server Component reads only.

**Base URL:** `CONTENT_API_BASE_URI` (server-only, in `apps/web/env.mts`). Falls back to `NEXT_PUBLIC_API_BASE_URI` while content is still served from `apps/api`. **When the CMS moves, this is the only value that changes.**

---

## Conventions

All eleven endpoints are anonymous — the controller is marked `@Public()`. Responses are wrapped in the standard `{ data }` envelope, unwrapped by `getContent` so callers get the payload directly.

**Status handling** is deliberately split, and a replacement must keep the split:

| Status | Behaviour |
|---|---|
| `404` | Returns `null`. An ordinary outcome — the caller turns it into `notFound()`. |
| Other non-2xx | Throws. A broken content API surfaces as an error page, not a silent 404. |

**Caching.** Every read except redirects uses `cache: "force-cache"` with a tag and a 3600s backstop. The backstop only matters if a revalidation call never arrived — publishing busts the tag directly.

**One exception to the throw rule.** `getPageContent` swallows errors and returns `null`, because CMS page copy is an *override* on top of copy the route already ships with in i18n. An unreachable content API must degrade to the shipped copy rather than take the page down. Blog posts have no such fallback, so they still throw.

---

## Posts

### `GET /content/posts/:locale`

Published posts for a locale, newest first, with approved translations only. Drafts and unreviewed machine translations are unreachable.

- **Params** — `locale`: `PostTranslation["locale"]`
- **Query** — `OffsetPaginationQueryDto`, plus optional `categorySlug`, `authorSlug`, `tagSlug`
- **Returns** — `OffsetPaginatedPublicPostsResponseDto`
- **Tag** — `content-posts`

### `GET /content/posts/:locale/featured`

Posts flagged `isFeatured`, capped at `FEATURED_POSTS_LIMIT`. Drives the blog index carousel.

- **Returns** — `PublicPostListItemResponseDto[]` (a bare array — the serializer maps element-wise)
- **Tag** — `content-posts`

### `GET /content/posts/:locale/:slug`

A single published post. Slugs are per-locale, so `alternates: { locale, slug }[]` on the response is what hreflang is built from — locales alone are not enough.

- **Returns** — `PublicPostResponseDto`
- **Tag** — `content-posts`
- **404** — when the post exists but has no approved translation in that locale

---

## Pages

### `GET /content/pages`

CMS copy for a route in `CMS_PAGES` (`packages/common/src/constants/pages.ts`) — body, FAQs and meta. Only paths in that registry are valid; free-text paths used to create orphan pages nothing rendered.

- **Query** — `path` (required), `locale` (optional, defaults to `defaultLocale`)
- **Returns** — `PublicPageResponseDto`, carrying `faqSchema` from the `content.faqSchema` setting so the page and its JSON-LD cannot disagree
- **Tag** — `content-pages`

---

## Categories

### `GET /content/categories`
### `GET /content/categories/:slug`

Both return every locale's translation and let the caller pick, so one cached response serves all 21 locales instead of 21 near-identical ones.

- **Returns** — `CategoryResponseDto` (array / single)
- **Tag** — `content-categories`

---

## Tags

### `GET /content/tags`
### `GET /content/tags/:slug`

The blog's `Tag` model, not a cache tag — the collision is only in the word.

- **Returns** — `TagResponseDto` (array / single)
- **Tag** — `content-blog-tags`

---

## Authors

### `GET /content/authors`
### `GET /content/authors/:slug`

Bios are Tiptap JSON; `socialLinks` is `[{ label, url }]` so a new platform needs no code change.

- **Returns** — `AuthorResponseDto` (array / single)
- **Tag** — `content-authors`

---

## Redirects

### `GET /content/redirects`

Resolves a slug that changed on a published post. **Uncached and untagged** (`revalidate: 0`) — it is only ever hit on a 404, so there is no traffic to protect, and stale data here sends readers nowhere.

- **Query** — `path`
- **Returns** — `RedirectResponseDto`

---

## Response DTOs

All live in `packages/dto/src/dtos/content/` and are the single source of truth for field lists. They are not restated here on purpose — the global `ClassSerializerInterceptor` runs with `excludeExtraneousValues: true`, so what a DTO does not `@Expose` never ships, and a second copy of the field list in this document would only go stale.

---

## Cache tags

Declared as `CONTENT_TAGS` in `public-content.ts`. A replacement content API must bust these by exactly these names.

| Tag | Covers |
|---|---|
| `content-posts` | post lists, featured posts, single posts |
| `content-pages` | CMS page copy, FAQs, page meta |
| `content-categories` | category lists and pages |
| `content-authors` | author lists and pages |
| `content-blog-tags` | blog tag lists and pages |

---

## Revalidation webhook

Without this, a newly published post sits behind the blog pages' 24h ISR window.

### `POST {WEB_APP_URL}/api/revalidate/content`

**Auth** — a `secret` header holding `REVALIDATE_SECRET`, compared length-safe and constant-time. The route is otherwise unauthenticated, so `!==` would leak the shared secret a byte at a time to anyone who can time it.

**Body**

```json
{
  "all": false,
  "targets": [{ "locale": "en", "slug": "best-mm2-knives" }],
  "paths": ["/mm2-values"]
}
```

| Field | Effect |
|---|---|
| `all: true` | Busts all five tags and every locale's blog index. Short-circuits — `targets` and `paths` are ignored. |
| `targets` | Busts `content-posts`, then each post's path and blog index per locale. |
| `paths` | Busts `content-pages`, then `localePath(locale, path)` across all 21 locales. |

Each helper busts its own tag and sitemaps, so only the one the caller actually sent runs.

**Responses** — `200 { revalidated: string[] }` · `400` on a malformed body · `401` on a bad or missing secret.

**Callers** (`content-revalidate.service.ts`) — publish, unpublish, translation save / approve / delete, post delete, `updatePost`, the schedule cron, and author or category edits (which revalidate everything). Failures are logged and swallowed rather than failing the publish.

---

## What a move must preserve

A standalone CMS replaces the *implementation* of everything above. It has to keep:

1. All eleven paths and their query parameters, under a `/content` prefix.
2. The `{ data }` envelope, and 404-means-null for a missing post, page or redirect.
3. The five `CONTENT_TAGS` names, and a `POST` to the web app's revalidate route on every mutation listed above.
4. The response DTO shapes — importing `@bloxswaps/dto` keeps this true by construction.
5. `alternates` on a post, since per-locale slugs mean hreflang cannot be rebuilt from locales alone.
6. `faqSchema` on a page, so the copy and its JSON-LD stay in agreement.

Everything else — the database, the auth, the runtime, the framework — is free to change.
