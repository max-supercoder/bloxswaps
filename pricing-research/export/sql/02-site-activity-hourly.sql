-- 02 — Site-wide activity per hour. The control variable, not a feature.
--
-- Without this, every site-wide traffic swing (diurnal cycle, a promo, a Roblox
-- outage) gets attributed to whatever item-level feature happens to correlate with
-- it. Any model of per-item flow needs this on the right-hand side — or, with a log
-- link, as the offset.
--
-- Read from `trade` (3.7GB) rather than trade_item (19GB): one user trade is one unit
-- of site activity regardless of how many legs it split into, and it is a fifth of
-- the I/O.
--
-- Grouped by status, not filtered to COMPLETED: the completed/cancelled mix over time
-- is itself a signal, and cancellations are the only trace of demand that didn't
-- happen. Sum the statuses locally for total activity.
--
-- count(DISTINCT user_id) is the heaviest thing here — ~29k hourly groups each
-- holding a hash set. It is the only per-hour user count available, and user ids
-- never leave the server (only the cardinality does). If it OOMs or times out, drop
-- to date_trunc('day', ...) — ~1.2k groups — and accept daily granularity for that
-- one column.
--
-- Cost: Parallel Seq Scan on trade. No index leads with created_at.

\set ON_ERROR_STOP on
SET default_transaction_read_only = on;
SET statement_timeout = '1800s';

COPY (
  SELECT
    date_trunc('hour', t.created_at) AS hour,         -- UTC
    t.status,
    count(*)                    AS trades,
    count(DISTINCT t.user_id)   AS distinct_users,
    sum(t.user_items_value)     AS user_items_value,  -- what users gave, at buy price
    sum(t.app_items_value)      AS app_items_value,   -- what users received, at sell price
    sum(t.net_value)            AS net_value
  FROM trade t
  GROUP BY 1, 2
) TO STDOUT WITH (FORMAT csv, HEADER);
