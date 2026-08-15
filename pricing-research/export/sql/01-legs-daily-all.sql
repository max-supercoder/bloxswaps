-- 01 — Every item, every day, all time. The one expensive query in the kit.
--
-- This is the only pass that seq-scans trade_item (19GB), so it is deliberately the
-- widest one: it covers EVERY item and the FULL history, and everything downstream
-- (which items are "relevant", the PnL ranking, the long-history panel) is derived
-- from its output locally. Re-picking the item population must never mean touching
-- prod again.
--
-- Long format, one row per (item, day, side, completed) — at most 4 rows per item-day.
-- Wide format would need eight FILTER clauses; pivot in DuckDB instead where it costs
-- nothing. ~909 items x ~400 days x 4 => ~1.5M rows, ~40MB gzipped.
--
-- INCOMPLETE TRADES ARE INCLUDED ON PURPOSE. Every other query in this repo filters
-- completed = true, and must (see 01/04 in the README — many items are 70-100%
-- non-completed, so unfiltered volume is phantom). Here the flag is a GROUP BY column
-- rather than a filter: a created-then-cancelled trade is a user who wanted to trade
-- and didn't, which is the closest thing to revealed intent the schema records. The
-- attempt/completion ratio is free on this scan and impossible to recover later.
-- Downstream: filter completed = true for anything measuring realised flow.
--
-- Quantity-weighted price sums rather than averages, so VWAPs and spread PnL can be
-- derived locally at any aggregation without re-querying:
--   vwap_buy    = notional_buy / qty
--   spread_pnl  = notional_market - notional_buy   (USER legs, platform buys)
--               = notional_sell  - notional_market (APP legs,  platform sells)
-- price_id is the price snapshot pinned at trade time (schema.prisma:164), so these
-- are what actually executed, immune to later reprices.
--
-- No count(DISTINCT) here — it would need a hash set per group across ~1.5M groups.
-- Trade breadth is in 05, where the item filter makes it cheap.
--
-- Cost: Parallel Seq Scan on trade_item + hash join to price (6.2MB, trivial).
-- No index leads with created_at and there is no item predicate, so a scan is the
-- only plan available. Takes no locks that block writers. Run it off-peak.

\set ON_ERROR_STOP on
SET default_transaction_read_only = on;
SET statement_timeout = '1800s';

COPY (
  SELECT
    ti.item_details_id,
    ti.trade_role,
    ti.completed,
    date_trunc('day', ti.created_at) AS day,          -- UTC; convert locally for ET
    count(*)                         AS legs,
    sum(ti.quantity)                 AS qty,
    sum(ti.quantity * p.market_price) AS notional_market,
    sum(ti.quantity * p.buy_price)    AS notional_buy,
    sum(ti.quantity * p.sell_price)   AS notional_sell
  FROM trade_item ti
  JOIN price p ON p.id = ti.price_id
  GROUP BY 1, 2, 3, 4
) TO STDOUT WITH (FORMAT csv, HEADER);
