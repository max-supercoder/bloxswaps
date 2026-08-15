-- Stage-2 views. Separate file because these CSVs don't exist until stage 2 has run,
-- and read_csv_auto errors on a missing file rather than yielding an empty relation.
--
--   duckdb pricing.duckdb -f load-stage2.sql

CREATE OR REPLACE TABLE raw_legs_hourly AS
  SELECT * FROM read_csv_auto('data/legs-hourly-population.csv.gz');

CREATE OR REPLACE TABLE raw_legs_sample AS
  SELECT * FROM read_csv_auto('data/legs-raw-sample.csv.gz');

-- Individual fills with the quote they executed against. The basis for markout:
-- score each fill against the mid at +1h/+6h/+1d/+7d and see whether flow we attract
-- is flow we want. price_id is pinned at trade time (schema.prisma:164), so this is
-- what actually executed, not a later reprice.
CREATE OR REPLACE VIEW fills AS
  SELECT l.*, q.market_price, q.buy_price, q.sell_price,
         q.quote_mid, q.spread, q.market_price_gap, q.anchor_is_live, q.source
  FROM raw_legs_sample l
  JOIN quotes q ON q.id = l.price_id;
