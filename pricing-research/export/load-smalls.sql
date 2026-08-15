-- Reference tables only — what `export.sh smalls` produces, before any scan has run.
--
--   duckdb pricing.duckdb -f load-smalls.sql
--
-- Separate from load.sql because that one reads the stage-1 aggregates, and
-- read_csv_auto errors on a missing file rather than yielding an empty relation.
-- load.sql supersedes this once stage 1 has run; re-running it is harmless.

CREATE OR REPLACE TABLE raw_price AS SELECT * FROM read_csv_auto('data/price.csv.gz');
CREATE OR REPLACE TABLE raw_items AS SELECT * FROM read_csv_auto('data/item_details.csv.gz');
CREATE OR REPLACE TABLE raw_stock AS SELECT * FROM read_csv_auto('data/item_stock_snapshot.csv.gz');
CREATE OR REPLACE TABLE raw_stat  AS SELECT * FROM read_csv_auto('data/stat_snapshot.csv.gz');

-- Definitions duplicated from load.sql so this file stands alone. Keep them in step.
CREATE OR REPLACE TABLE quotes AS
SELECT
  p.*,
  (p.sell_price - p.buy_price) / nullif(p.market_price, 0)     AS realised_spread,
  (p.market_price - p.buy_price) / nullif(p.market_price, 0)   AS buy_margin,
  (p.sell_price  - p.market_price) / nullif(p.market_price, 0) AS sell_margin,
  ((p.buy_price + p.sell_price) / 2 - p.market_price)
      / nullif(p.market_price, 0)                              AS effective_skew,
  p.buy_price  <= 1.0                                          AS buy_floor_clamped,
  p.sell_price <= 2.0                                          AS sell_floor_clamped
FROM raw_price p;

CREATE OR REPLACE TABLE stock AS
SELECT
  s.*,
  (s.stock_limit - s.user_available_quantity) / nullif(s.stock_limit::DOUBLE, 0) AS fill_pct,
  s.app_available_quantity  = 0                        AS outflow_censored,
  s.user_available_quantity = 0                        AS inflow_censored,
  s.inventory_quantity - s.inventory_quantity_online   AS stranded_offline
FROM raw_stock s;
