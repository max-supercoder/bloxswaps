-- Build the local analysis DB from the exported CSVs. Nothing here touches prod.
--
--   duckdb pricing.duckdb -f load.sql
--
-- DuckDB reads .csv.gz natively, so there is no decompress step and no ETL script.
-- Run it from pricing-research/export/.

-- ---------------------------------------------------------------------------
-- Raw landing views. One per export, no transformation.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW raw_legs_daily   AS SELECT * FROM read_csv_auto('data/legs-daily-all.csv.gz');
CREATE OR REPLACE VIEW raw_site_hourly  AS SELECT * FROM read_csv_auto('data/site-activity-hourly.csv.gz');
CREATE OR REPLACE VIEW raw_users_daily  AS SELECT * FROM read_csv_auto('data/users-daily.csv.gz');
CREATE OR REPLACE VIEW raw_price        AS SELECT * FROM read_csv_auto('data/price.csv.gz');
CREATE OR REPLACE VIEW raw_items        AS SELECT * FROM read_csv_auto('data/item_details.csv.gz');
CREATE OR REPLACE VIEW raw_stock        AS SELECT * FROM read_csv_auto('data/item_stock_snapshot.csv.gz');
CREATE OR REPLACE VIEW raw_stat         AS SELECT * FROM read_csv_auto('data/stat_snapshot.csv.gz');

-- ---------------------------------------------------------------------------
-- quotes — the identification audit, and where the key regressor comes from.
--
-- effective_skew is the model's treatment variable: how far the MIDPOINT of our two
-- quotes sits from the market price we anchor on. Under the documented pricing
-- (buy = mid*(1-s/2), sell = mid*(1+s/2), scraper.service.ts:141) it is exactly 0 by
-- construction — the quotes straddle the anchor symmetrically.
--
-- It is NOT zero wherever clampPrices bit. MIN_BUY_PRICE = 1 and MIN_SELL_PRICE = 2
-- (price.constants.ts:3-4) are asymmetric floors, so on a cheap item the buy side
-- pins at market (zero margin) while the sell side sits at 2x. That drags the
-- midpoint above the anchor — which is a permanent, one-sided, positive skew.
--
-- Those rows are the only skewed quotes that have ever gone live. They are not
-- randomised (clamping correlates with being cheap), but as an item's market price
-- drifts across the floor the effective skew changes discontinuously WITHIN that
-- item — item fixed effects plus that kink is a real identification strategy, and
-- the closest thing to skew data in the database.
--
-- realised_spread is the other half: README 07 found margin bands at ~4.55% and
-- ~5.00% against a 2.5% default and never explained them. Group this by source and
-- by month and the answer falls out — either the global price.spread setting was
-- changed at a datetime (a site-wide before/after experiment already run), or a
-- non-BLOXSWAPS PriceSource wrote quotes that bypassed clampPrices.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE TABLE quotes AS
SELECT
  p.*,
  (p.sell_price - p.buy_price) / nullif(p.market_price, 0)              AS realised_spread,
  (p.market_price - p.buy_price) / nullif(p.market_price, 0)            AS buy_margin,
  (p.sell_price  - p.market_price) / nullif(p.market_price, 0)          AS sell_margin,
  ((p.buy_price + p.sell_price) / 2 - p.market_price)
      / nullif(p.market_price, 0)                                       AS effective_skew,
  p.buy_price  <= 1.0                                                   AS buy_floor_clamped,
  p.sell_price <= 2.0                                                   AS sell_floor_clamped
FROM raw_price p;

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
