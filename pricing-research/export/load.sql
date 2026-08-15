-- Build the local analysis DB from the exported CSVs. Nothing here touches prod.
--
--   duckdb pricing.duckdb -f load.sql
--
-- DuckDB reads .csv.gz natively, so there is no decompress step and no ETL script.
-- Run it from pricing-research/export/.

-- ---------------------------------------------------------------------------
-- Raw landing tables. Materialised rather than views over the CSVs, so the .duckdb
-- file is self-contained: it works from any cwd and can be handed over as one file.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE TABLE raw_legs_daily   AS SELECT * FROM read_csv_auto('data/legs-daily-all.csv.gz');
CREATE OR REPLACE TABLE raw_site_hourly  AS SELECT * FROM read_csv_auto('data/site-activity-hourly.csv.gz');
CREATE OR REPLACE TABLE raw_users_daily  AS SELECT * FROM read_csv_auto('data/users-daily.csv.gz');
CREATE OR REPLACE TABLE raw_price        AS SELECT * FROM read_csv_auto('data/price.csv.gz');
CREATE OR REPLACE TABLE raw_items        AS SELECT * FROM read_csv_auto('data/item_details.csv.gz');
CREATE OR REPLACE TABLE raw_stock        AS SELECT * FROM read_csv_auto('data/item_stock_snapshot.csv.gz');
CREATE OR REPLACE TABLE raw_stat         AS SELECT * FROM read_csv_auto('data/stat_snapshot.csv.gz');

-- ---------------------------------------------------------------------------
-- quotes — every column measured against something that is actually true.
--
-- market_price cannot be used as the fair-value anchor. The admin path
-- (price.admin.controller.ts) takes market_price, buy_price and sell_price as three
-- independent fields and inserts them unmodified — "Don't clamp, allow admins to set
-- any price manually" — so nothing keeps market_price at the midpoint. And once
-- item_details.manual_price is set the scraper skips that item permanently
-- (scraper.service.ts:203), leaving market_price frozen at its last scraped value
-- while admins keep moving the quotes. It is abandoned, not merely stale.
--
-- So everything below is derived from quote_mid, which is what users actually
-- transact against. market_price appears only in market_price_gap, where measuring
-- its divergence IS the point, and anchor_is_live says whether it can be trusted.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE TABLE quotes AS
WITH derived AS (
  SELECT p.*, (p.buy_price + p.sell_price) / 2 AS quote_mid FROM raw_price p
)
SELECT
  d.*,
  -- The real spread. Independent of market_price, so it is valid on every row and is
  -- the number to model: admin-set, and it moved from 15% to 5% over the BLOXSWAPS era.
  (d.sell_price - d.buy_price) / nullif(d.quote_mid, 0)         AS spread,
  -- How far the quotes sit from the recorded market_price. On scraper rows this is 0
  -- by construction; anywhere else it measures how far market_price has been left
  -- behind. A divergence measure, never a treatment.
  (d.quote_mid - d.market_price) / nullif(d.market_price, 0)    AS market_price_gap,
  -- Whether market_price still describes these quotes. False means the fair-value
  -- field is fiction for this row and only quote_mid means anything.
  abs(d.quote_mid - d.market_price) / nullif(d.market_price, 0) < 0.001 AS anchor_is_live,
  -- Asymmetry between the two sides relative to market_price — the floor-clamp
  -- signature (MIN_BUY_PRICE = 1, MIN_SELL_PRICE = 2, price.constants.ts:3-4), where
  -- the buy side pins at market while the sell side sits at 2x.
  (d.market_price - d.buy_price) / nullif(d.market_price, 0)    AS buy_margin_vs_market,
  (d.sell_price - d.market_price) / nullif(d.market_price, 0)   AS sell_margin_vs_market,
  d.buy_price  <= 1.0                                           AS buy_floor_clamped,
  d.sell_price <= 2.0                                           AS sell_floor_clamped
FROM derived d;

-- ---------------------------------------------------------------------------
-- flow_daily — the long export pivoted wide. USER legs = platform BUYS (inflow),
-- APP legs = platform SELLS (outflow).
--
-- Completed and attempted are kept side by side. Use the _done columns for realised
-- flow; the gap between attempted and done is the only trace of demand that failed,
-- and cancel rate is a signal in its own right.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE TABLE flow_daily AS
SELECT
  item_details_id,
  day::DATE AS day,
  sum(qty)   FILTER (WHERE trade_role = 'USER' AND completed) AS in_qty,
  sum(qty)   FILTER (WHERE trade_role = 'APP'  AND completed) AS out_qty,
  sum(legs)  FILTER (WHERE trade_role = 'USER' AND completed) AS in_legs,
  sum(legs)  FILTER (WHERE trade_role = 'APP'  AND completed) AS out_legs,
  sum(qty)   FILTER (WHERE trade_role = 'USER')               AS in_qty_attempted,
  sum(qty)   FILTER (WHERE trade_role = 'APP')                AS out_qty_attempted,
  sum(notional_market) FILTER (WHERE completed)               AS notional,
  -- Spread PnL scored at execution, so no window boundary can distort it (README 07).
  sum(notional_market - notional_buy) FILTER (WHERE trade_role = 'USER' AND completed)
    + sum(notional_sell - notional_market) FILTER (WHERE trade_role = 'APP' AND completed)
                                                              AS spread_pnl
FROM raw_legs_daily
GROUP BY 1, 2;

-- Matched volume, not total flow. A market maker only banks a round trip when both
-- sides happen, so the objective is min(in, out) — summing them rewards a lopsided
-- item that fills to the cap and stops trading.
CREATE OR REPLACE VIEW flow_daily_scored AS
SELECT *,
  coalesce(in_qty, 0) + coalesce(out_qty, 0)                  AS gross_qty,
  least(coalesce(in_qty, 0), coalesce(out_qty, 0))            AS matched_qty,
  coalesce(in_qty, 0) - coalesce(out_qty, 0)                  AS net_qty,
  coalesce(in_qty, 0)
    / nullif(coalesce(in_qty, 0) + coalesce(out_qty, 0), 0)   AS inflow_share
FROM flow_daily;

-- ---------------------------------------------------------------------------
-- stock — real levels, with the censoring indicators made explicit.
--
-- Observed flow is NOT demand at the edges: outflow is right-censored when
-- app_available hits 0 (users wanted to buy, nothing to sell them) and inflow is
-- right-censored when user_available hits 0 (the cap refused their sell). A model
-- trained without these learns "low stock -> low outflow", which is mechanically
-- true and backwards as a policy input.
--
-- stranded separates "sold out" from "the bot holding it is offline" — the confound
-- the July overnight capture could not resolve from the public API alone.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE TABLE stock AS
SELECT
  s.*,
  (s.stock_limit - s.user_available_quantity) / nullif(s.stock_limit::DOUBLE, 0) AS fill_pct,
  s.app_available_quantity  = 0                        AS outflow_censored,
  s.user_available_quantity = 0                        AS inflow_censored,
  s.inventory_quantity - s.inventory_quantity_online   AS stranded_offline
FROM raw_stock s;

-- ---------------------------------------------------------------------------
-- item_pnl — the population ranking. Fixes the known defect in 07: that query
-- selected display_name while grouping by id, so ~40 duplicate names were
-- indistinguishable. item_details_id is carried through here.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE TABLE item_pnl AS
WITH windowed AS (
  SELECT f.item_details_id,
         sum(f.notional)    AS notional,
         sum(f.spread_pnl)  AS spread_pnl,
         sum(f.in_qty)      AS in_qty,
         sum(f.out_qty)     AS out_qty,
         sum(least(coalesce(f.in_qty, 0), coalesce(f.out_qty, 0))) AS matched_qty,
         count(*)           AS active_days
  FROM flow_daily f
  WHERE f.day >= (SELECT max(day) FROM flow_daily) - INTERVAL 90 DAY
  GROUP BY 1
)
SELECT
  w.*,
  i.display_name, i.type, i.rarity, i.chroma, i.year, i.stock_limit, i.manual_price,
  100.0 * w.spread_pnl / nullif(w.notional, 0)                    AS margin_pct,
  100.0 * w.spread_pnl / nullif(sum(w.spread_pnl) OVER (), 0)     AS pnl_share_pct,
  100.0 * sum(w.spread_pnl) OVER (ORDER BY w.spread_pnl DESC)
        / nullif(sum(w.spread_pnl) OVER (), 0)                    AS pnl_cumulative_pct
FROM windowed w
JOIN raw_items i ON i.id = w.item_details_id
ORDER BY w.spread_pnl DESC;

-- ---------------------------------------------------------------------------
-- Population for stage 2: the items carrying ~70% of margin, plus a random control
-- sample from the rest so selection effects are checkable.
--
--   COPY (SELECT item_details_id FROM population) TO 'data/population.txt' (HEADER false);
-- ---------------------------------------------------------------------------

CREATE OR REPLACE TABLE population AS
SELECT item_details_id, display_name, 'relevant' AS cohort
FROM item_pnl WHERE pnl_cumulative_pct <= 70
UNION ALL
SELECT item_details_id, display_name, 'control'
FROM (
  SELECT * FROM item_pnl WHERE pnl_cumulative_pct > 70 AND notional > 0
  USING SAMPLE 40 ROWS
);
