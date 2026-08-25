-- 06 — Raw, un-aggregated legs for a small item set. STAGE 2: needs a population.
--
-- The deep sample. 01 and 05 give you buckets; some questions can only be answered
-- from individual fills:
--   - markout / adverse selection: score each fill against the mid at +1h/+6h/+1d/+7d
--     (extends 06-markout-most-traded-30d.sql from one item to several)
--   - inter-arrival times: flow is bursty, and a Poisson assumption needs checking
--     against actual gaps, not hourly counts
--   - burst clustering: do fills arrive in clumps that hourly buckets smear out?
--
-- Keep the item set SMALL (~10-20) and the window SHORT (~90d). This is the only
-- export whose size scales with trade volume rather than with time x items, and the
-- top items move hundreds of thousands of units — README 02 clocked Icepiercer at
-- ~639 units/day gross. Widen it only after seeing what the first pull weighs.
--
-- price_id is carried rather than the price values: join to the exported price table
-- locally. Keeps the file narrow and lets you reconstruct any price column later.
--
-- trade_id has to come from bot_trade: trade_item only carries bot_trade_id. Counting
-- distinct bot_trade_id over-counts demand, because one user trade fans out to one
-- bot_trade per bot it touches — split across 3 bots, it reads as 3. That is the same
-- caveat 05 documents on its breadth column, fixed here rather than there because this
-- query's item filter makes the join affordable.
--
-- Still no user_id. Leg-level user behaviour is a separate question with a separate
-- privacy posture; trade_id groups a user's legs together without identifying them.
--
-- Cost: no longer index-only — the join fetches a bot_trade row per leg, ~2.4M PK
-- lookups on the last pull. Adds a 25-char cuid per row, ~60MB raw and much less
-- gzipped. If that turns out to hurt, the fallback is exporting (id, trade_id) from
-- bot_trade once and joining locally.
--
-- :item_ids  comma-separated list  |  :days  lookback window

\set ON_ERROR_STOP on
SET default_transaction_read_only = on;
SET statement_timeout = '900s';

COPY (
  SELECT
    ti.item_details_id,
    ti.created_at,
    ti.trade_role,
    ti.completed,
    ti.quantity,
    ti.price_id,
    ti.bot_trade_id,
    bt.trade_id
  FROM trade_item ti
  JOIN bot_trade bt ON bt.id = ti.bot_trade_id
  WHERE ti.item_details_id = ANY (string_to_array(:'item_ids', ','))
    AND ti.created_at >= now() - (:'days' || ' days')::interval
) TO STDOUT WITH (FORMAT csv, HEADER);
