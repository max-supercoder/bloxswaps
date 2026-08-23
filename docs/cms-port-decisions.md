# CMS Port — Decisions

The CMS is being rebuilt as a standalone app in `apps/cms`. These are the decisions the port
proceeds on, and which of them are cheap to reverse.

Recorded here rather than in chat so a reviewer arriving late reads the current state instead of
reconstructing it from scrollback. Anything marked open is genuinely open — say so and it changes.

**Why a standalone app:** Dispal's review of PR #748 (2026-08-17). The CMS becomes the first
component of a shared admin panel for future services, so it must not be wired into BloxSwaps'
models.

---

## Decisions

| # | Decision | Reversible? |
|---|---|---|
| 1 | `apps/cms` in this monorepo first; extracted once hosting is settled | Yes — a move, not a rewrite |
| 2 | Its own database (`bloxswaps_cms`) on the Postgres instance already running | Yes, except for the consequence below |
| 3 | One `getSession()` seam with today's JWT behind it; Cognito replaces that function | Yes — one file |
| 4 | The eleven `GET /content/*` endpoints are the frozen read contract | No |
| 5 | Translation and scheduled publish move to Lambda + EventBridge | Yes — job bodies stay pure, the trigger is a deploy-time choice |

**#5 is Dispal's call** (2026-08-20): isolate the CMS from the API entirely rather than leave
workers on `apps/api`.

**#4 is written up in `docs/content-api.md` on `feat/admin-cms` (commit `a090d03e`), which has not
landed on `main`.** Until it does, the contract exists only alongside PR #748.

---

## The one irreversible consequence

Two nullable foreign keys were the entire link between the CMS and the core database:

- `PostRevision.createdById → User?`
- `PostTranslation.reviewedById → User?`

Both only record *who touched a row*. A separate database cannot hold the constraint, so each is now
a plain id column plus a `*_name` column captured at write time. Renames are not tracked: the row
records who acted, as they were named then.

This is the same answer under every hosting and database option still open, which is why it did not
wait on one.

## A consequence that cancels work

The CMS defines its own `CmsRole` (`ADMIN | EDITOR`) in the auth seam, so **`EDITOR` never needs to
be added to BloxSwaps' Prisma `Role` enum** — which PR #748 did. That change would have broken
`apps/botops`, whose operator role type is derived from that enum and only fails at `next build`.

---

## Still open

| Question | Owner | Blocks |
|---|---|---|
| Hosting — Amplify, ECS, or Vercel | Ben | Packaging, at the end. Not the port. |
| Own database vs. its own instance | Ben | Nothing — a connection string either way |
| Cognito user pool details | Ben | Nothing until auth is swapped in |

Ben reviews part-time. Nothing above blocks work, so nothing above is being waited on.

---

## Review shape

A vertical slice — one post, one locale, author to rendered page — goes up as a small PR before the
rest is built. PR #748 is not a merge candidate; it is the source material. Its API-convention
feedback still applies to the ported code and is worth collecting separately from the placement
review, which is already settled.

---

## Deliberate deviations from the frozen contract

### 1. `postCount` is gone from a post card's category

A post card's nested `category` used to ship `postCount: 0`. That zero was an artifact, not data:
`CategoryResponseDto` derives the field from `_count`, the public post query never loads `_count`,
and the transform falls back to zero. The ported endpoints omit the field on post cards and report
it only where it is real — `/content/categories` and `/content/categories/:slug`.

Nothing on the public site read it; the only consumers are the admin's `ManageCategories` and
`ManageTags` screens, which call the counted endpoints.

### 2. Taxonomy `postCount` counts published posts only

`/content/categories` and `/content/tags` counted every post, drafts and scheduled ones included —
the old API's `_count: { select: { posts: true } }`, carried over unchanged by the port. Both are
public, unauthenticated endpoints, so that published a draft's existence as a number, and the count
disagreed with what `/content/posts` returns for the same slug.

The counts now filter on `ContentStatus.PUBLISHED`. `ManageCategories` and `ManageTags` are the only
consumers and read the number as "posts a visitor can reach", which is what they now get.

Raised by CodeRabbit on PR #785. Accepted as a change to the frozen contract rather than a port bug,
because the old behaviour was deliberate-looking but wrong on a public surface.
