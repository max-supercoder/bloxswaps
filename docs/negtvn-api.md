# NegTVN — API Reference

Third-party captcha solving service used by `apps/captcha-poller` as its first provider. It clears a Roblox account's challenge server-side from the `.ROBLOSECURITY` cookie alone — no browser, no proxy, no GPU — so it runs ahead of the OmoCaptcha/YesCaptcha extension providers.

Base URL: `https://negtvn.xyz`

Extracted from `https://negtvn.xyz/assets/dashboard.js?v=92d0ed2cab` and verified live against our account on 2026-08-03. Anything marked *(dashboard only)* is used by their web UI and not by us.

## Auth

Two schemes, both accepted on the same routes:

- **API key** — `Authorization: Bearer <api_key>` (what the poller uses). `POST /v1/captcha` also accepts `?api_key=` in the query string, for webhook-style callers that can't set headers.
- **Session cookie** — Discord OAuth, `credentials: same-origin`. Dashboard only.

Errors come back as `{ "error": { "code": "...", "message": "..." } }` with a non-2xx status.

| Status | Meaning |
|--------|---------|
| `401` | bad key |
| `402` | low balance |
| `503` | service paused or upstream unavailable |

## Money

Balances and prices are in **centipoints** (`_cp`); the UI divides by 100 to show "points". Our account: 1 USD ≈ 2600 cp, a solve costs 6 cp (`default_price_cp` is 9 — we're on a negotiated rate), so ~$2.30 per 1000 solves.

---

## Solving

### `POST /v1/captcha`

Queue a solve for one account. This is the poller's entry point.

**Request**

```json
{
  "username": "boxswap959",
  "cookie": "_|WARNING:-DO-NOT-SHARE-THIS...|_<roblosecurity>",
  "priority": "normal"
}
```

`username` is a display label only — it shows up as `roblox_username` on the job. `priority` is `normal` (default) or `premium`; premium costs 2x and can also be passed as `?priority=premium`.

**Response**

```json
{ "ok": true, "job_id": "job_a1b2", "batch_id": 123, "queued": true, "balance_cp": 96000 }
```

`queued: false` means no work was started — either the account had no captcha, or a job for it is already in flight — and the charge is refunded. `job_id` is still returned and still pollable in that case.

`balance_cp` is the post-charge balance, which is what the poller's low-balance alert watches (see `trackBalance` in `apps/captcha-poller/src/index.js`).

### `GET /v1/jobs/{job_id}`

Poll one job. Not used by the dashboard (it polls batches instead), but it's the cheapest way to follow a single solve.

```json
{
  "id": "job_msd144gi_5f4f2e66360543d4",
  "batch_id": 158524,
  "client_job_id": "job_msd144gi_5f4f2e66360543d4",
  "roblox_user_id": null,
  "roblox_username": "Dispal",
  "original_input": "_|WARNING:-DO-NOT-SHARE-THIS...|_<roblosecurity>",
  "cookie_fingerprint": "fa4582fd",
  "price_cp_snapshot": 6,
  "status": "success",
  "queue_status": "success",
  "error_detail": null,
  "pushed_at": 1785749448,
  "terminal_at": 1785749541,
  "settled_at": 1785749541,
  "place_id": "2753915549",
  "created_at": 1785749448
}
```

Timestamps are unix seconds. `original_input` echoes the cookie back in full.

**Job statuses.** Terminal statuses never change again; everything else is still in flight. Only `success` / `no_captcha` mean the account should now be clear — and the poller still re-probes `gamejoin` itself before believing it.

| Status | Terminal | Cleared | UI label |
|--------|:--------:|:-------:|----------|
| `pending`, `uncertain`, `queued`, `leased`, `expired`, `submitting` | | | Queued / Processing |
| `success` | ✓ | ✓ | Solved |
| `no_captcha` (alias `success_no_captcha`) | ✓ | ✓ | No captcha |
| `failed` (alias `dead`) | ✓ | | Solve failed |
| `cancelled` | ✓ | | Cancelled |
| `captcha_failed` | ✓ | | Captcha failed |
| `already_queued` | ✓ | | Already queued |
| `queue_blacklisted` | ✓ | | Temporarily blocked |
| `in_progress` | ✓ | | Provider interrupted |
| `error` | ✓ | | Provider error |

A solve normally settles in ~90s.

### `GET /v1/jobs?limit=N`

Job history, newest first. Cursor pagination via the returned `next_before_ts` / `next_before_id`.

```json
{
  "items": [{ "id": "job_...", "batch_id": 158525, "status": "success", "queue_status": "success", "settled_at": 1785749645, "created_at": 1785749546 }],
  "next_before_ts": 1785749224,
  "next_before_id": "job_msd0zbr8_eed1d1f660d32dfa"
}
```

### `POST /v1/jobs` *(dashboard only)*

Batch submit. Body `{ "priority": "normal", "cookies": ["<cookie>", "..."] }` → `{ "batch_id": 158524, "balance_cp": 25982 }`. Same work as `POST /v1/captcha`, one job per cookie.

### `GET /v1/batches/{batch_id}`

Batch detail with per-status counts and every job inline.

```json
{
  "batch_id": 158524,
  "total": 1,
  "premium": false,
  "price_per_solve_cp": 6,
  "total_cost_cp": 6,
  "api_key_id": "key_...",
  "created_at": 1785749448,
  "settled_at": 1785749552,
  "counts": { "pending": 0, "uncertain": 0, "success": 1, "failed": 0, "cancelled": 0, "no_captcha": 0, "already_queued": 0 },
  "jobs": [{ "...": "same shape as GET /v1/jobs/{job_id}" }]
}
```

A batch is done when `counts.pending + counts.uncertain === 0`.

### `POST /v1/batches/{batch_id}/retry` *(dashboard only)*

Re-queue the batch's failed jobs. Body `{}`. Returns `{ "balance_cp": ... }`.

---

## Account

### `GET /v1/balance`

```json
{ "balance_cp": 25982 }
```

### `GET /v1/auth/me`

Account, key, and the price list. The poller calls this once at startup to read `captcha_solve.price_cp`, so the low-balance alert can quote solves remaining.

```json
{
  "user": { "id": "usr_...", "username": "...", "email": "...", "discord_user_id": "...", "avatar_url": "...", "role": "customer", "balance_usd": 9.99, "status": "active" },
  "api_key": { "key_id": "key_...", "prefix": "tg_customer__XQQ5Q", "scope": "customer", "key": "<full key>", "returned_now": false },
  "service_prices": [
    { "service_key": "captcha_solve", "label": "Captcha Solver", "price_cp": 6, "default_price_cp": 9, "configured": true, "locked": false, "updated_at": "2026-07-16T09:35:46Z" }
  ]
}
```

The other `service_key`s — `get_cookie`, `bypass_cookie`, `change_pass`, `unlink_mail`, `unlock_faceid` — are `locked: true` on our account and have no endpoints in the dashboard bundle; the UI queues them client-side into localStorage only.

### `GET /v1/dashboard/summary`

```json
{
  "username": "...", "email": "...", "role": "customer",
  "metrics": { "balance_usd": 9.99, "charged_usd": 0.0069, "queued_jobs": 0, "leased_jobs": 0, "success_jobs": 3, "dead_jobs": 0, "price_per_1000_success": 2.5 }
}
```

### `POST /v1/auth/api-key/rotate`

Issues a new key and returns it in full (`{ "api_key": { "key": "...", "prefix": "..." } }`). **Rotating invalidates the old key** — update `NEGTVN_KEY` in the poller's `.env` and restart it.

### `GET /v1/auth/discord` · `GET /v1/auth/dev-login` · `POST /v1/auth/logout`

Session login/logout for the dashboard. `dev-login` is only used when the page is served from localhost.

---

## Billing *(dashboard only)*

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/v1/billing/topup` | `{ config: { crypto: {...} }, payments: [...] }` — top-up config + payment history |
| `POST` | `/v1/billing/payments` | `{ "method": "bank", "amount_vnd": N }` or `{ "method": "crypto", "amount_usd": N }` |

Payment statuses: `pending`, `paid`, `cancelled`. Crypto payments carry `pay_address` / `crypto_amount` / `crypto_currency` / `provider_status`. Bank top-ups convert at 10 VND per cp.

---

## Admin *(dashboard only, `role: admin`)*

We hold a `customer` key, so none of these are reachable from the poller.

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/v1/admin/summary` | `{ total_users, queued_jobs, success_jobs, dead_jobs }` |
| `GET` | `/v1/admin/users` | `{ users: [{ id, username, email, status, balance_usd, api_key_prefix }] }` |
| `GET` | `/v1/admin/payments?limit=N` | `{ payments: [...] }` |
| `POST` | `/v1/admin/topups` | `{ amount_usd, description }` + one of `user_id` / `email` / `username` / `discord_user_id` |
| `POST` | `/v1/admin/users/{user_id}/{action}` | action is `block` or `unblock`; body `{}` |
| `POST` | `/v1/admin/payments/{payment_id}/{action}` | action is `mark-paid` or `cancel`; body `{}` |

`/admin` (no `/v1`) is a UI page, not an API route.
