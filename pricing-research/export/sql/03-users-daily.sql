-- 03 — Daily signups. The denominator for "did the site just get bigger?"
--
-- Cumulative signups is the wrong normaliser on its own (it never goes down), so pair
-- it with distinct_users from 02, which is actual weekly/hourly activity. Both are
-- exported; decide in the notebook. With a log-link count model the active-user count
-- belongs as an OFFSET (coefficient pinned at 1) rather than a fitted regressor —
-- "twice the users, twice the flow" is an assumption worth imposing, not spending
-- data to learn.
--
-- Aggregate only. No user rows, no ids, no usernames leave prod — this dataset is
-- going onto a laptop and then in front of a third party.
--
-- Cost: Seq Scan on user (526MB). Quick. Note the table name needs quoting.

\set ON_ERROR_STOP on
SET default_transaction_read_only = on;
SET statement_timeout = '600s';

COPY (
  SELECT
    date_trunc('day', u.created_at) AS day,           -- UTC
    count(*) AS signups
  FROM "user" u
  GROUP BY 1
) TO STDOUT WITH (FORMAT csv, HEADER);
