# Data reference

Everything lives in `../export/pricing.duckdb`. Query it however you like:

```bash
duckdb -readonly ../export/pricing.duckdb        # CLI. -readonly lets you query while a kernel has it open
```
```python
from panel import db
db().sql("SELECT ... ").df()                     # returns a pandas DataFrame
```

`raw_*` tables are a faithful copy of the production rows. Everything else is derived
on top of them by `../export/load.sql`. Get an interpretation wrong and you rebuild the
derived layer — you never re-query prod.

---

## Vocabulary

**leg** — one row of `trade_item`, the smallest unit. A user's trade splits across bots:
`trade` → `bot_trade` (one per bot) → `trade_item` (one per item per side). Handing over
2 knives and receiving 1 gun across 2 bots is 3 legs. Hence 40.2M legs from 13.5M trades.

**trade_role** — which way the item moved.

| value | user does | platform does | flow |
|---|---|---|---|
| `USER` | gives the item | **buys** at `buy_price` | inflow |
| `APP` | receives the item | **sells** at `sell_price` | outflow |

**completed** — the parent `BotTrade` reached `COMPLETED`. **Filter on this for realised
volume.** Many bot trades never complete, and for some items *all* of them fail, so
unfiltered numbers are phantom. The exception is deliberate: `raw_legs_*` keep both so
attempted-minus-completed is available as a demand signal.

**quote_mid** — `(buy + sell) / 2`. The honest fair value. Not `market_price`: the admin
path writes all three price fields independently, and the scraper skips an item forever
once `manual_price` is set, so `market_price` is abandoned on most of the catalog.

---

## Tables

### `quotes` — 30,912 rows · one per price change · 2017-11-28 → 2026-08-14
The exact, append-only quote history. Pre-2025-05-22 rows are backfilled *external*
market data (`MM2VALUES_WAYBACK`, `ROSKINS_SCRAPE`), not our own pricing.

| column | meaning |
|---|---|
| `id`, `created_at`, `item_details_id` | `trade_item.price_id` points here, so a leg's quote is pinned at execution |
| `market_price`, `buy_price`, `sell_price` | raw, as written |
| `source` | `BLOXSWAPS` = ours. The other two are backfilled external history |
| `demand` | scraped off an external site with a regex. **Never feeds pricing** |
| `quote_mid` | `(buy + sell) / 2` |
| `spread` | `(sell - buy) / quote_mid`. Admin-set, moved 15% → 5%. **The lever** |
| `market_price_gap` | `(quote_mid - market_price) / market_price`. Divergence, not a treatment |
| `anchor_is_live` | whether `market_price` still describes these quotes (`gap` < 0.1%) |
| `buy_margin_vs_market`, `sell_margin_vs_market` | asymmetry vs `market_price` — the floor-clamp signature |
| `buy_floor_clamped`, `sell_floor_clamped` | hit `MIN_BUY_PRICE` = 1 / `MIN_SELL_PRICE` = 2 |

### `flow_daily` / `flow_daily_scored` — 320,896 rows · item × day · all 951 items
The main panel. `_scored` is the same plus derived objectives.

| column | meaning |
|---|---|
| `in_qty`, `out_qty` | units bought from / sold to users, **completed only** |
| `in_legs`, `out_legs` | leg counts. Model separately from quantity — units per leg is ~1.2 for skins but 66 for Mystery Key |
| `in_qty_attempted`, `out_qty_attempted` | including cancelled. The gap is your only trace of demand that failed |
| `notional` | `sum(qty * market_price)` |
| `spread_pnl` | scored at execution, so no window boundary distorts it |
| `matched_qty` | `min(in, out)` — **what actually pays** |
| `gross_qty` | `in + out`. Maximised by an item that fills to the cap and stops trading |
| `net_qty`, `inflow_share` | directional imbalance |

### `stock` — 912,788 rows · one per state change, 5s poll · **29 hours only**
Recording began with the 2026-08-14 08:49 UTC API deploy. The clock on the whole project.

| column | meaning |
|---|---|
| `app_available_quantity` | what users could buy — **live bots only**, minus in-progress |
| `user_available_quantity` | remaining headroom before the cap refuses their sell |
| `inventory_quantity` | units held across all registered bots, live or not |
| `inventory_quantity_online` | the live-bot share. **Not derivable from the others** |
| `stock_limit` | denormalised per row, because the `ItemDetails` column is mutable with no history |
| `fill_pct` | `(stock_limit - user_available) / stock_limit` |
| `outflow_censored` | `app_available = 0`. Users wanted to buy, nothing to sell them |
| `inflow_censored` | `user_available = 0`. The cap refused their sell |
| `stranded_offline` | `inventory - inventory_online`. Separates "sold out" from "bot is down" |

Rows are written **on change**, so a gap means the value held steady. Aggregate
time-weighted, not by averaging rows, or busy items get over-weighted. Use `MIN` for
availability — a stockout lasting seconds inside an hour is the signal, and averaging
erases it. `raw_stat` distinguishes "no change" from "recorder was down".

### `fills` — 2,355,563 rows · one leg · 90 days · top 15 items
Individual fills joined to the quote they executed against. For markout, inter-arrival
times, burst structure. Has `quantity`, `bot_trade_id`, and all the `quotes` columns.

### `raw_legs_hourly` — 804,213 rows · item × hour × side × completed · 180d · 79 items
Long format. Hourly matters because stockouts are intraday and daily buckets erase them.
`bot_trades` is the breadth signal — one whale versus many users.

### `raw_site_hourly` — 27,571 rows · hour × trade status
Site-wide activity, the control variable. Without it, every traffic swing gets attributed
to whatever item-level feature happens to correlate. August: 54.5% completed,
**41.1% cancelled**, 4.5% partial.

### `item_pnl` — 946 rows · 90-day window
Items ranked by spread PnL with `pnl_cumulative_pct`. 41 items reach 70% of margin.

### Others
`raw_items` (1,080 — catalog; **`display_name` is not unique**, key on `id`),
`population` (79 — the stage-2 subset, `relevant` + `control`),
`raw_users_daily` (446 signups/day), `raw_stat` (517,474 balance/inventory snapshots),
`raw_legs_daily` (1,052,297 — long format behind `flow_daily`).

---

## Query recipes

```sql
-- Realised flow for one item. completed = true is not optional.
SELECT f.day, f.in_qty, f.out_qty, f.matched_qty
FROM flow_daily_scored f JOIN raw_items i ON i.id = f.item_details_id
WHERE i.display_name = 'Icepiercer' ORDER BY f.day DESC;

-- The quote in effect on a given day. ASOF, not equality — prices are a step function
-- written on change (median 86 days apart), so an equality join drops almost everything.
SELECT f.day, f.matched_qty, q.quote_mid, q.spread
FROM flow_daily_scored f
ASOF LEFT JOIN quotes q
  ON f.item_details_id = q.item_details_id AND f.day >= q.created_at::DATE;

-- Where the fair-value field is fiction, ranked by what it costs you
SELECT i.display_name, q.market_price, q.quote_mid, q.market_price_gap, p.spread_pnl
FROM (SELECT DISTINCT ON (item_details_id) * FROM quotes ORDER BY item_details_id, created_at DESC) q
JOIN raw_items i ON i.id = q.item_details_id
JOIN item_pnl p ON p.item_details_id = q.item_details_id
WHERE NOT q.anchor_is_live ORDER BY p.spread_pnl DESC;

-- Time-weighted stock, the correct way to aggregate an on-change series
SELECT item_details_id,
       sum(fill_pct * secs) / sum(secs) AS time_weighted_fill,
       min(app_available_quantity)      AS worst_availability
FROM (SELECT *, epoch(lead(captured_at) OVER (PARTITION BY item_details_id ORDER BY captured_at)
                      - captured_at) AS secs FROM stock)
WHERE secs IS NOT NULL GROUP BY 1;
```

---

## Traps

1. **`display_name` is not unique** — 189 of 1,080 items share one. Two "Luger" guns differ only by `chroma`. Always key on `item_details_id`.
2. **`completed = true` for realised volume.** Some items are 100% non-completed; unfiltered numbers are entirely phantom.
3. **Model legs and quantity separately.** ~1.2 units/leg for skins, 66 for Mystery Key.
4. **Observed flow is not demand at the edges** — see the censoring flags.
5. **`market_price` is abandoned on most items.** Only 21.4% have a live anchor at their latest quote. Use `quote_mid`.
6. **Trades start 2025-05-22.** Earlier `quotes` rows are backfilled external data with no trades behind them.
7. **`spread` can be negative** — 5 rows where `sell < buy`. Not a pricing choice; money leaving.
