"""Load the exported pricing data into pandas.

DuckDB does the loading. `.df()` on any query returns a DataFrame straight from the
.duckdb file — no read_csv, no dtype inference, no reading a multi-GB legs file into
memory to select three columns from it.

    from panel import db, daily_panel, quotes, stock
    p = daily_panel()

Anything not covered here: run SQL against the same connection.

    db().sql("SELECT * FROM item_pnl LIMIT 20").df()
"""

from functools import cache
from pathlib import Path

import duckdb
import pandas as pd

DB_PATH = Path(__file__).parent.parent / "export" / "pricing.duckdb"


@cache
def db() -> duckdb.DuckDBPyConnection:
    if not DB_PATH.exists():
        raise FileNotFoundError(
            f"{DB_PATH} not found — run export/export.sh then "
            f"`duckdb pricing.duckdb -f load.sql` in export/"
        )
    return duckdb.connect(str(DB_PATH), read_only=True)


def reload() -> None:
    """Reopen the database after rebuilding it. Call this, not a kernel restart.

    load.sql deletes and recreates the file, so a kernel that already opened it keeps
    reading the old unlinked inode and sees the previous schema — which surfaces as a
    KeyError on a column that plainly exists on disk.
    """
    db.cache_clear()


def quotes() -> pd.DataFrame:
    """Every price row, measured against quote_mid rather than market_price.

    `spread` is the modelling variable — admin-set, and it moved from 15% to 5% over
    the BLOXSWAPS era. `market_price_gap` is a divergence measure, not a treatment:
    market_price is abandoned once an item goes manual, so on those rows it says how
    far behind the field has been left. `anchor_is_live` flags where it still holds.
    """
    return db().sql("SELECT * FROM quotes ORDER BY item_details_id, created_at").df()


def stock() -> pd.DataFrame:
    """Snapshot rows with censoring flags. ~1 day of coverage — check the range."""
    return db().sql("SELECT * FROM stock ORDER BY item_details_id, captured_at").df()


def item_pnl() -> pd.DataFrame:
    """Items ranked by 90d spread PnL, with cumulative share. Carries the id, unlike
    the original 07 query, so the ~40 duplicate display names are distinguishable."""
    return db().sql("SELECT * FROM item_pnl").df()


def daily_panel() -> pd.DataFrame:
    """Item x day modelling panel: flow, the quote in effect, stock, site activity.

    The quote join is ASOF, not equality. Prices are a step function written on change
    (~40k rows across ~900 items, so they change far less often than daily) — an
    equality join on date would drop every day that didn't happen to have a price
    write, which is most of them.
    """
    return db().sql("""
        WITH site AS (
            SELECT hour::DATE AS day,
                   sum(trades)          AS site_trades,
                   sum(distinct_users)  AS site_user_hours,
                   sum(net_value)       AS site_net_value
            FROM raw_site_hourly
            WHERE status = 'COMPLETED'
            GROUP BY 1
        ),
        stock_daily AS (
            SELECT item_details_id,
                   captured_at::DATE AS day,
                   -- MIN, not AVG, for availability: a stockout lasting minutes inside
                   -- a day is the signal, and averaging erases it.
                   min(app_available_quantity)  AS app_avail_min,
                   min(user_available_quantity) AS user_avail_min,
                   avg(fill_pct)                AS fill_pct_mean,
                   min(fill_pct)                AS fill_pct_min,
                   max(fill_pct)                AS fill_pct_max,
                   max(stranded_offline)        AS stranded_max,
                   count(*)                     AS snapshot_rows
            FROM stock GROUP BY 1, 2
        )
        SELECT
            f.*,
            i.display_name, i.type, i.rarity, i.chroma, i.year, i.manual_price,
            q.market_price, q.buy_price, q.sell_price, q.quote_mid,
            q.spread, q.market_price_gap, q.anchor_is_live, q.buy_floor_clamped, q.source,
            s.app_avail_min, s.user_avail_min,
            s.fill_pct_mean, s.fill_pct_min, s.fill_pct_max,
            s.stranded_max, s.snapshot_rows,
            -- Observed flow is not demand at the edges. Outflow is right-censored when
            -- nothing was available to sell; inflow when the cap refused the buy.
            coalesce(s.app_avail_min  = 0, FALSE) AS outflow_censored,
            coalesce(s.user_avail_min = 0, FALSE) AS inflow_censored,
            site.site_trades, site.site_user_hours, site.site_net_value
        FROM flow_daily_scored f
        JOIN raw_items i ON i.id = f.item_details_id
        ASOF LEFT JOIN quotes q
              ON f.item_details_id = q.item_details_id
             AND f.day >= q.created_at::DATE
        LEFT JOIN stock_daily s ON s.item_details_id = f.item_details_id AND s.day = f.day
        LEFT JOIN site ON site.day = f.day
        ORDER BY f.item_details_id, f.day
    """).df()


def hourly_panel() -> pd.DataFrame:
    """Item x hour panel for the stage-2 population. Requires stage 2 to have run.

    Hourly is where stockouts live — the July overnight capture had Candy unavailable
    to buyers for 57% of a 5-hour window, which daily buckets average into nothing.
    """
    tables = db().sql("SHOW TABLES").df()["name"].tolist()
    if "raw_legs_hourly" not in tables:
        raise FileNotFoundError(
            "no hourly export — run export.sh stage2, then re-run load.sql"
        )
    return db().sql("""
        SELECT item_details_id,
               hour,
               sum(qty)  FILTER (WHERE trade_role = 'USER' AND completed) AS in_qty,
               sum(qty)  FILTER (WHERE trade_role = 'APP'  AND completed) AS out_qty,
               sum(legs) FILTER (WHERE trade_role = 'USER' AND completed) AS in_legs,
               sum(legs) FILTER (WHERE trade_role = 'APP'  AND completed) AS out_legs,
               sum(bot_trades) FILTER (WHERE completed)                   AS bot_trades,
               sum(qty)  FILTER (WHERE trade_role = 'USER') AS in_qty_attempted,
               sum(qty)  FILTER (WHERE trade_role = 'APP')  AS out_qty_attempted
        FROM raw_legs_hourly
        GROUP BY 1, 2
        ORDER BY 1, 2
    """).df()


def cols(table: str | None = None) -> pd.DataFrame:
    """Columns and types for one table, or every table with its row count.

    The kernel-side twin of `schema.py`: same information, but current even when the
    generated file is stale, and it takes a table name as a variable.

        cols()            # what tables exist, how big
        cols("stock")     # what's in this one
    """
    if table is None:
        # information_schema, not duckdb_tables(): the latter omits views, and two of
        # the most useful objects here — flow_daily_scored and fills — are views.
        names = db().sql("""
            SELECT table_name, table_type FROM information_schema.tables
            ORDER BY table_name
        """).df()
        names["rows"] = [
            db().sql(f'SELECT count(*) AS n FROM "{t}"').df()["n"].item()
            for t in names.table_name
        ]
        return names
    return db().sql(f'DESCRIBE "{table}"').df()[["column_name", "column_type"]]


def price_events() -> pd.DataFrame:
    """One row per time we actually moved an item's price. The natural experiments.

    Only `BLOXSWAPS` rows from 2025-05-22 on: earlier quotes are backfilled external
    history with no trades behind them, so a "change" there is someone else's price
    moving, not ours.

    A quote row is not an event. 951 of them are an item's first quote (no before), and
    1,340 rewrite the same midpoint — usually a spread-only edit. Both are dropped here,
    leaving the ~9.5k rows where `quote_mid` genuinely stepped.

    `days_since_prev` / `days_until_next` are the isolation window. Measuring a 14-day
    response only means something if no *second* change lands inside it, so filter on
    these before you compare before with after.
    """
    return db().sql("""
        WITH q AS (
            SELECT item_details_id, id AS quote_id, created_at, quote_mid, spread,
                   buy_price, sell_price, buy_floor_clamped, sell_floor_clamped,
                   lag(quote_mid)   OVER w AS prev_mid,
                   lag(spread)      OVER w AS prev_spread,
                   lag(created_at)  OVER w AS prev_at,
                   lead(created_at) OVER w AS next_at
            FROM quotes
            WHERE source = 'BLOXSWAPS' AND created_at >= '2025-05-22'
            WINDOW w AS (PARTITION BY item_details_id ORDER BY created_at)
        )
        SELECT q.item_details_id, i.display_name, i.type, i.rarity,
               q.quote_id, q.created_at, q.created_at::DATE AS day,
               q.prev_mid, q.quote_mid,
               -- pct_move, not pct_change: `df.pct_change` is a pandas method, so a
               -- column of that name is unreachable by attribute access.
               (q.quote_mid - q.prev_mid) / q.prev_mid AS pct_move,
               q.quote_mid - q.prev_mid                AS abs_move,
               q.prev_spread, q.spread,
               q.spread - q.prev_spread                AS spread_change,
               q.buy_floor_clamped, q.sell_floor_clamped,
               datediff('day', q.prev_at, q.created_at) AS days_since_prev,
               datediff('day', q.created_at, q.next_at) AS days_until_next
        FROM q JOIN raw_items i ON i.id = q.item_details_id
        WHERE q.prev_mid IS NOT NULL
          AND q.prev_mid > 0
          AND q.quote_mid <> q.prev_mid
        ORDER BY q.item_details_id, q.created_at
    """).df()


def coverage() -> pd.DataFrame:
    """What actually landed, and over what date range. Run this first, every time."""
    return db().sql("""
        SELECT 'flow_daily' AS dataset, count(*) AS n_rows,
               min(day)::VARCHAR AS from_, max(day)::VARCHAR AS to_ FROM flow_daily
        UNION ALL SELECT 'quotes', count(*), min(created_at)::VARCHAR, max(created_at)::VARCHAR FROM quotes
        UNION ALL SELECT 'stock', count(*), min(captured_at)::VARCHAR, max(captured_at)::VARCHAR FROM stock
        UNION ALL SELECT 'site_hourly', count(*), min(hour)::VARCHAR, max(hour)::VARCHAR FROM raw_site_hourly
        UNION ALL SELECT 'users_daily', count(*), min(day)::VARCHAR, max(day)::VARCHAR FROM raw_users_daily
    """).df()
