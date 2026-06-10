# Value Sheets — Frontend API Reference

Backend endpoints powering the Value Sheets feature: trending bar, dedicated item pages, price/volume charts, prediction badges, and related items.

All endpoints are public (no auth) unless marked otherwise. Responses are wrapped in the standard `{ success, data }` envelope.

---

## Trending bar (homepage)

### `GET /stats/trending-items`

Most traded items in the last 24 hours, ranked by total trade volume (buys + sells). Cached for 5 minutes server-side.

**Response**

```json
{
  "data": {
    "refreshedAt": "2026-04-25T13:00:00.000Z",
    "items": [
      {
        "id": "cmazobvuv00frnu70ctx35mbj",
        "displayName": "Icebreaker",
        "image": "https://tr.rbxcdn.com/.../Png/noFilter",
        "currentPrice": {
          "marketPrice": "105.00",
          "buyPrice": "102.50",
          "sellPrice": "107.50",
          "demand": 4
        },
        "volume": 142
      }
    ]
  }
}
```

`refreshedAt` is the timestamp of the last cache refresh — useful for showing "updated X minutes ago" in the UI.

---

## Item page

For the item itself, use the existing `GET /items` endpoint (loads all items with current prices upfront, cached via Next.js ISR). The endpoints below provide the additional analytics data for each item page.

### `GET /stats/items/:itemDetailsId/price-history`

Historical price chart data.

**Query params**

- `days` (optional, default `30`, max `365`): time window

**Response**

```json
{
  "data": [
    { "timestamp": "2025-12-01T00:00:00.000Z", "marketPrice": "100.00", "buyPrice": "97.50", "sellPrice": "102.50", "demand": 3 },
    { "timestamp": "2025-12-08T00:00:00.000Z", "marketPrice": "105.00", "buyPrice": "102.50", "sellPrice": "107.50", "demand": 4 }
  ]
}
```

Snapshots are sparse — only emitted when price changes. The first point is forward-filled from the last known price before the window, stamped at `since`, so charts always have a start-of-window value.

Includes data from three sources tagged in the DB: `BLOXSWAPS` (live, 2025-05-22+), `ROSKINS_SCRAPE` (2020-12-31 → 2025-05-21), `MM2VALUES_WAYBACK` (≤ 2020-12-30).

### `GET /stats/items/:itemDetailsId/trade-volume`

Daily aggregated buy/sell counts.

**Query params**

- `days` (optional, default `30`, max `365`)

**Response**

```json
{
  "data": [
    { "date": "2026-04-19T00:00:00.000Z", "buys": 12, "sells": 8 },
    { "date": "2026-04-20T00:00:00.000Z", "buys": 15, "sells": 11 }
  ]
}
```

Days with zero trades are included as `{ buys: 0, sells: 0 }` (no gaps in the chart).

### `GET /stats/items/:itemDetailsId/price-prediction`

Rules-based price direction badge.

**Response**

```json
{
  "data": {
    "badge": "RISING",
    "reason": "Buys outpace sells 1.4× over the last 7 days"
  }
}
```

`badge` is one of `RISING | STABLE | DROPPING`. `reason` is human-readable text suitable for a tooltip.

Logic:

- `RISING` if buys ≥ 1.25× sells over the last 7 days
- `DROPPING` if sells ≥ 1.25× buys
- `STABLE` otherwise (or if not enough data)

Cached per-item with 15-minute TTL.

### `GET /items/:itemDetailsId/related`

Items related to this one (same set, color variants, yearly variants, chroma pair, or admin-curated custom group).

**Response**

```json
{
  "data": {
    "groups": [
      { "id": "g1", "name": "Full Ice Set", "type": "SET", "isPublic": true },
      { "id": "g2", "name": "Ice Set", "type": "SET", "isPublic": true },
      { "id": "g3", "name": "Icebreaker Color Variants", "type": "COLOR_VARIANT", "isPublic": true }
    ],
    "items": [
      {
        "id": "cmazobvsy00egnu707dammj1s",
        "inGameName": "Iceblaster",
        "displayName": "Iceblaster",
        "rarity": "GODLY",
        "type": "Gun",
        "image": "https://tr.rbxcdn.com/.../Png/noFilter",
        "chroma": false,
        "year": 2020,
        "groupIds": ["g1", "g2"]
      },
      {
        "id": "cmazobw1m00linu70am6x8ca3",
        "displayName": "Icepiercer",
        "...": "...",
        "groupIds": ["g1"]
      }
    ]
  }
}
```

**Shape:** Groups are listed once at the top. Each item references group IDs by reference. Items are sorted by shared-group count (more shared groups → higher rank). `groups` may be empty (item has no related groups).

**Joining with prices:** This endpoint omits prices since `GET /items` already loads them. Look up by `id` in your existing items store.

**Group types:**

- `SET` — official MM2 sets (Icebreaker Set, Pals Set, Sparkle Set, etc.)
- `CHROMA` — base + chroma variant pair
- `COLOR_VARIANT` — same item in different colors (Bronze/Gold/Silver/etc.)
- `YEARLY_VARIANT` — same theme across years (e.g. Bats 2020/2024)
- `CUSTOM` — admin-created

**Display tags:** Use `group.isPublic` to decide whether to show the group name as a tag on the item card. Hidden groups exist for internal organization but shouldn't be surfaced.

Cached per-item with 1-hour TTL + stale-while-refresh.

---

## Admin (item groups CRUD)

For the admin panel UI to manage CUSTOM groups (and view all groups). Auth: ADMIN role required (handled by session cookie automatically).

### `GET /admin/item-groups`

Lists all groups with their members and item details. Used to populate the admin panel list.

### `POST /admin/item-groups`

Body:

```json
{
  "name": "Winter Items",
  "type": "CUSTOM",
  "isPublic": true,
  "itemIds": ["cmazobvuv00frnu70ctx35mbj", "cmazobvsy00egnu707dammj1s"]
}
```

### `PATCH /admin/item-groups/:id`

Body (all fields optional):

```json
{
  "name": "Renamed Group",
  "isPublic": false,
  "addItemIds": ["cmazobvwn00hdnu70br4csca3"],
  "removeItemIds": ["cmazobvuv00frnu70ctx35mbj"]
}
```

Returns 400 if applied to a `SET`-type group (those are immutable).

### `DELETE /admin/item-groups/:id`

Returns 400 if the group is `SET`-type. Cascades to remove all memberships.

---

## Notes for the frontend

- **All `:itemDetailsId` params are CUIDs** (the DB primary key), not display names or slugs. The slug-based URL `/mm2-values/[slug]` should resolve to a CUID client-side using your existing items store.
- **No prices in `/related` response** — join from your items store by `id`.
- **Caching is server-side**; clients can hit these endpoints freely without worrying about overload.
- **Year is included** for related items because items can share a display name across years (e.g. "Aurora 2019" vs "Aurora 2021") — show the year as disambiguation when present.
