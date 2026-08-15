-- 05 — Hourly flow panel for the selected items. STAGE 2: needs a population.
--
-- Same shape as 01 but hourly, and restricted to the item ids chosen locally from
-- 01's output. Hourly matters because stockouts are an intraday phenomenon — your
-- own overnight capture (README 06) showed Candy unavailable to buyers for 57% of a
-- 5-hour window. Daily buckets average that away completely.
--
-- This is the cheap query, despite being the finest-grained. item_details_id leads
-- the covering index [item_details_id, completed, created_at, trade_role, quantity],
-- so a set of ~80 items is ~80 index range scans and never touches the heap — the
-- same reason README 05 ran in 1-3s while the unfiltered 01/04 took 10-40s.
--
-- count(DISTINCT bot_trade_id) is affordable here (item filter shrinks the groups)
-- and is the breadth signal: it separates "one whale moved 400 units" from "400
-- users moved one each". Note it counts BOT legs, not user trades — a trade split
-- across 3 bots counts 3. Fine as breadth, wrong as a trade count.
--
-- The :days bound is worth setting here and pointless in 01. With item_details_id
-- fixed, created_at is the third column of that same covering index, so the bound is
-- a range seek that genuinely cuts I/O. In 01 there is no item predicate and no index
-- leads with created_at, so a date filter reads all 19GB and then discards — same
-- cost, smaller file (README 04 measured exactly this).
--
-- Default 180d, and the default is a judgement not a technicality: volume runs ~4x the
-- lifetime average daily rate, the catalog gained whole categories (Misc, Pet appear
-- in the 30d top 20 and nowhere in the all-time one), and stock_limit changed at least
-- twice unrecorded. Older hourly data describes a different site. The long history
-- lives in 01 at daily grain, which is the right place for regime-stability checks.
--
-- :item_ids comma-separated list  |  :days lookback window

\set ON_ERROR_STOP on
SET default_transaction_read_only = on;
SET statement_timeout = '900s';

COPY (
  SELECT
    ti.item_details_id,
    ti.trade_role,
    ti.completed,
    date_trunc('hour', ti.created_at) AS hour,        -- UTC
    count(*)                          AS legs,
    count(DISTINCT ti.bot_trade_id)   AS bot_trades,
    sum(ti.quantity)                  AS qty,
    sum(ti.quantity * p.market_price) AS notional_market,
    sum(ti.quantity * p.buy_price)    AS notional_buy,
    sum(ti.quantity * p.sell_price)   AS notional_sell
  FROM trade_item ti
  JOIN price p ON p.id = ti.price_id
  WHERE ti.item_details_id = ANY (string_to_array(:'item_ids', ','))
    AND ti.created_at >= now() - (:'days' || ' days')::interval
  GROUP BY 1, 2, 3, 4
) TO STDOUT WITH (FORMAT csv, HEADER);
