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
| 3 | Cloudflare Access in front of the app; `getSession()` verifies its JWT and reads the email | Yes — one file |
| 4 | The eleven `GET /content/*` endpoints are the frozen read contract | No |
| 5 | Translation and scheduled publish move to Lambda + EventBridge | Yes — job bodies stay pure, the trigger is a deploy-time choice |

**#5 is Dispal's call** (2026-08-20): isolate the CMS from the API entirely rather than leave
workers on `apps/api`.

Until that runner exists nothing moves a post from `SCHEDULED` to `PUBLISHED`, so the
`content.autoPublishScheduled` setting gates no behaviour. The Settings screen renders it as
unavailable instead of as a switch — a toggle that writes a value nothing reads would answer the
question "will this publish itself?" with a yes it cannot keep.

**#3 is Nathanael's call** (2026-08-25), and it supersedes Cognito — which was never more than a
placeholder for "whatever Ben stands up". He first asked for email + password so Natio could test
while BloxSwaps is down, then replaced that with an access proxy the same hour. Cloudflare Access
was picked over an ALB because it needs no infrastructure stood up first.

**The ALB was considered and rejected (2026-08-25).** `apps/botops` already runs the AWS version of
this — `infrastructure/modules/botops` stands up Cognito federated to Identity Center behind an
ALB, and `apps/botops/src/server/access.ts` already verifies the `x-amzn-oidc-data` assertion — so
the recommendation was to clone it and stay on the house pattern. Max chose Cloudflare anyway. The
ALB branch was written and then deleted rather than left as a configurable option nobody exercises;
`git log` has it if the decision is ever revisited.

What Cloudflare buys in exchange: the origin ends up with **no inbound rule at all**, which is a
stronger lockdown than ALB-only ingress. The task sits in a private subnet and a `cloudflared`
sidecar dials out, so there is no address to reach and therefore no way to forge the identity header
by talking to the origin directly.

What it costs: a tunnel, two Access applications, and an AUD tag — none of which this team runs
today, and the CMS becomes the only service off the house pattern. The `/content/*` carve-out is
the fiddly part, because Access protects a hostname rather than a path and so needs a second
application with a Bypass policy. All five manual steps are in `apps/cms/README.md` § Deploying.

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
| Hosting — Amplify, ECS, or Vercel | Ben | A testing URL for Natio, which Nathanael has asked for |
| Own database vs. its own instance | Ben | Nothing — a connection string either way |
| Who wires up Access: tunnel, AUD tag, `/content/*` bypass | Ben | Deployment, not the port |

Auth is no longer open — see #3. Hosting has stopped being an end-of-port question: Nathanael asked
on 2026-08-25 for somewhere Natio can test, and "the simplest thing that works" is the brief.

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

### 3. A non-English post listing includes English-only posts

The old API fell back to English for **pages** (`page.service.ts`, `locale: { in: [locale, defaultLocale] }`)
but not for **posts** (`post.service.ts`, `translations: { some: { locale, status } }`). A post with
approved English copy and nothing in the requested locale was dropped from `/content/posts/:locale`
and `/content/posts/:locale/featured` entirely.

The port copied both faithfully, asymmetry included. CodeRabbit flagged the post half as a bug on
PR #785 and it was changed to match pages — an English-only post now appears in every locale's
listing, rendered from its English source.

**This one is worth a second look before merge.** It is defensible as consistency with pages and
with the file's own stated intent, but the asymmetry may have been a product decision: a page must
exist in every locale, whereas a blog index arguably should show only what has been translated.
Reverting is one commit (`065ec62a`).

`getPublishedPost` is deliberately **not** changed. It looks up by slug, so falling back would mean
deciding whether an English slug resolves under `/fr/` — a canonical-URL question, not a query fix.
