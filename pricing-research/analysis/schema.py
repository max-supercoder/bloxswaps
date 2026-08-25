"""Column names for every table in pricing.duckdb. GENERATED — do not edit.

Regenerate with `uv run python gen_schema.py` after rebuilding the database.

Static autocompletion for a shape that otherwise only exists at runtime. Import a table
and its columns complete as you type, with the SQL type on hover:

    from schema import flow_daily_scored as F

    F.matched_qty                      # -> "matched_qty", completes in the editor
    db().sql(f"SELECT {F.matched_qty} FROM {F.__tablename__}")
    df[F.matched_qty]

What it cannot do is make `df.matched_qty` complete — pandas DataFrames carry no static
column types, so that only ever works against a live kernel. Prose descriptions of what
the columns *mean* live in DATA.md; this file is names and types only.
"""

from typing import Final


class fills:
    """2,355,563 rows · 15 columns."""

    __tablename__: Final = "fills"
    item_details_id: Final = "item_details_id"  # VARCHAR
    created_at: Final = "created_at"  # TIMESTAMP
    trade_role: Final = "trade_role"  # VARCHAR
    completed: Final = "completed"  # BOOLEAN
    quantity: Final = "quantity"  # BIGINT
    price_id: Final = "price_id"  # BIGINT
    bot_trade_id: Final = "bot_trade_id"  # BIGINT
    market_price: Final = "market_price"  # DOUBLE
    buy_price: Final = "buy_price"  # DOUBLE
    sell_price: Final = "sell_price"  # DOUBLE
    quote_mid: Final = "quote_mid"  # DOUBLE
    spread: Final = "spread"  # DOUBLE
    market_price_gap: Final = "market_price_gap"  # DOUBLE
    anchor_is_live: Final = "anchor_is_live"  # BOOLEAN
    source: Final = "source"  # VARCHAR


class flow_daily:
    """320,896 rows · 10 columns."""

    __tablename__: Final = "flow_daily"
    item_details_id: Final = "item_details_id"  # VARCHAR
    day: Final = "day"  # DATE
    in_qty: Final = "in_qty"  # HUGEINT
    out_qty: Final = "out_qty"  # HUGEINT
    in_legs: Final = "in_legs"  # HUGEINT
    out_legs: Final = "out_legs"  # HUGEINT
    in_qty_attempted: Final = "in_qty_attempted"  # HUGEINT
    out_qty_attempted: Final = "out_qty_attempted"  # HUGEINT
    notional: Final = "notional"  # DOUBLE
    spread_pnl: Final = "spread_pnl"  # DOUBLE


class flow_daily_scored:
    """320,896 rows · 14 columns."""

    __tablename__: Final = "flow_daily_scored"
    item_details_id: Final = "item_details_id"  # VARCHAR
    day: Final = "day"  # DATE
    in_qty: Final = "in_qty"  # HUGEINT
    out_qty: Final = "out_qty"  # HUGEINT
    in_legs: Final = "in_legs"  # HUGEINT
    out_legs: Final = "out_legs"  # HUGEINT
    in_qty_attempted: Final = "in_qty_attempted"  # HUGEINT
    out_qty_attempted: Final = "out_qty_attempted"  # HUGEINT
    notional: Final = "notional"  # DOUBLE
    spread_pnl: Final = "spread_pnl"  # DOUBLE
    gross_qty: Final = "gross_qty"  # HUGEINT
    matched_qty: Final = "matched_qty"  # HUGEINT
    net_qty: Final = "net_qty"  # HUGEINT
    inflow_share: Final = "inflow_share"  # DOUBLE


class item_pnl:
    """946 rows · 17 columns."""

    __tablename__: Final = "item_pnl"
    item_details_id: Final = "item_details_id"  # VARCHAR
    notional: Final = "notional"  # DOUBLE
    spread_pnl: Final = "spread_pnl"  # DOUBLE
    in_qty: Final = "in_qty"  # HUGEINT
    out_qty: Final = "out_qty"  # HUGEINT
    matched_qty: Final = "matched_qty"  # HUGEINT
    active_days: Final = "active_days"  # BIGINT
    display_name: Final = "display_name"  # VARCHAR
    type: Final = "type"  # VARCHAR
    rarity: Final = "rarity"  # VARCHAR
    chroma: Final = "chroma"  # BOOLEAN
    year: Final = "year"  # BIGINT
    stock_limit: Final = "stock_limit"  # BIGINT
    manual_price: Final = "manual_price"  # BOOLEAN
    margin_pct: Final = "margin_pct"  # DOUBLE
    pnl_share_pct: Final = "pnl_share_pct"  # DOUBLE
    pnl_cumulative_pct: Final = "pnl_cumulative_pct"  # DOUBLE


class population:
    """79 rows · 3 columns."""

    __tablename__: Final = "population"
    item_details_id: Final = "item_details_id"  # VARCHAR
    display_name: Final = "display_name"  # VARCHAR
    cohort: Final = "cohort"  # VARCHAR


class quotes:
    """30,912 rows · 16 columns."""

    __tablename__: Final = "quotes"
    id: Final = "id"  # BIGINT
    created_at: Final = "created_at"  # TIMESTAMP
    market_price: Final = "market_price"  # DOUBLE
    buy_price: Final = "buy_price"  # DOUBLE
    sell_price: Final = "sell_price"  # DOUBLE
    item_details_id: Final = "item_details_id"  # VARCHAR
    demand: Final = "demand"  # BIGINT
    source: Final = "source"  # VARCHAR
    quote_mid: Final = "quote_mid"  # DOUBLE
    spread: Final = "spread"  # DOUBLE
    market_price_gap: Final = "market_price_gap"  # DOUBLE
    anchor_is_live: Final = "anchor_is_live"  # BOOLEAN
    buy_margin_vs_market: Final = "buy_margin_vs_market"  # DOUBLE
    sell_margin_vs_market: Final = "sell_margin_vs_market"  # DOUBLE
    buy_floor_clamped: Final = "buy_floor_clamped"  # BOOLEAN
    sell_floor_clamped: Final = "sell_floor_clamped"  # BOOLEAN


class raw_items:
    """1,080 rows · 11 columns."""

    __tablename__: Final = "raw_items"
    id: Final = "id"  # VARCHAR
    in_game_name: Final = "in_game_name"  # VARCHAR
    display_name: Final = "display_name"  # VARCHAR
    asset_id: Final = "asset_id"  # BIGINT
    image: Final = "image"  # VARCHAR
    type: Final = "type"  # VARCHAR
    year: Final = "year"  # BIGINT
    rarity: Final = "rarity"  # VARCHAR
    chroma: Final = "chroma"  # BOOLEAN
    stock_limit: Final = "stock_limit"  # BIGINT
    manual_price: Final = "manual_price"  # BOOLEAN


class raw_legs_daily:
    """1,052,297 rows · 9 columns."""

    __tablename__: Final = "raw_legs_daily"
    item_details_id: Final = "item_details_id"  # VARCHAR
    trade_role: Final = "trade_role"  # VARCHAR
    completed: Final = "completed"  # BOOLEAN
    day: Final = "day"  # TIMESTAMP
    legs: Final = "legs"  # BIGINT
    qty: Final = "qty"  # BIGINT
    notional_market: Final = "notional_market"  # DOUBLE
    notional_buy: Final = "notional_buy"  # DOUBLE
    notional_sell: Final = "notional_sell"  # DOUBLE


class raw_legs_hourly:
    """804,213 rows · 10 columns."""

    __tablename__: Final = "raw_legs_hourly"
    item_details_id: Final = "item_details_id"  # VARCHAR
    trade_role: Final = "trade_role"  # VARCHAR
    completed: Final = "completed"  # BOOLEAN
    hour: Final = "hour"  # TIMESTAMP
    legs: Final = "legs"  # BIGINT
    bot_trades: Final = "bot_trades"  # BIGINT
    qty: Final = "qty"  # BIGINT
    notional_market: Final = "notional_market"  # DOUBLE
    notional_buy: Final = "notional_buy"  # DOUBLE
    notional_sell: Final = "notional_sell"  # DOUBLE


class raw_legs_sample:
    """2,355,563 rows · 7 columns."""

    __tablename__: Final = "raw_legs_sample"
    item_details_id: Final = "item_details_id"  # VARCHAR
    created_at: Final = "created_at"  # TIMESTAMP
    trade_role: Final = "trade_role"  # VARCHAR
    completed: Final = "completed"  # BOOLEAN
    quantity: Final = "quantity"  # BIGINT
    price_id: Final = "price_id"  # BIGINT
    bot_trade_id: Final = "bot_trade_id"  # BIGINT


class raw_price:
    """30,912 rows · 8 columns."""

    __tablename__: Final = "raw_price"
    id: Final = "id"  # BIGINT
    created_at: Final = "created_at"  # TIMESTAMP
    market_price: Final = "market_price"  # DOUBLE
    buy_price: Final = "buy_price"  # DOUBLE
    sell_price: Final = "sell_price"  # DOUBLE
    item_details_id: Final = "item_details_id"  # VARCHAR
    demand: Final = "demand"  # BIGINT
    source: Final = "source"  # VARCHAR


class raw_site_hourly:
    """27,571 rows · 7 columns."""

    __tablename__: Final = "raw_site_hourly"
    hour: Final = "hour"  # TIMESTAMP
    status: Final = "status"  # VARCHAR
    trades: Final = "trades"  # BIGINT
    distinct_users: Final = "distinct_users"  # BIGINT
    user_items_value: Final = "user_items_value"  # DOUBLE
    app_items_value: Final = "app_items_value"  # DOUBLE
    net_value: Final = "net_value"  # DOUBLE


class raw_stat:
    """517,474 rows · 4 columns."""

    __tablename__: Final = "raw_stat"
    id: Final = "id"  # BIGINT
    created_at: Final = "created_at"  # TIMESTAMP
    total_non_admin_site_balance: Final = "total_non_admin_site_balance"  # DOUBLE
    total_inventory_value: Final = "total_inventory_value"  # DOUBLE


class raw_stock:
    """912,788 rows · 11 columns."""

    __tablename__: Final = "raw_stock"
    id: Final = "id"  # BIGINT
    item_details_id: Final = "item_details_id"  # VARCHAR
    price_id: Final = "price_id"  # BIGINT
    app_available_quantity: Final = "app_available_quantity"  # BIGINT
    user_available_quantity: Final = "user_available_quantity"  # BIGINT
    stock_limit: Final = "stock_limit"  # BIGINT
    inventory_quantity: Final = "inventory_quantity"  # BIGINT
    inventory_quantity_online: Final = "inventory_quantity_online"  # BIGINT
    in_progress_app_quantity: Final = "in_progress_app_quantity"  # BIGINT
    in_progress_user_quantity: Final = "in_progress_user_quantity"  # BIGINT
    captured_at: Final = "captured_at"  # TIMESTAMP


class raw_users_daily:
    """446 rows · 2 columns."""

    __tablename__: Final = "raw_users_daily"
    day: Final = "day"  # TIMESTAMP
    signups: Final = "signups"  # BIGINT


class stock:
    """912,788 rows · 15 columns."""

    __tablename__: Final = "stock"
    id: Final = "id"  # BIGINT
    item_details_id: Final = "item_details_id"  # VARCHAR
    price_id: Final = "price_id"  # BIGINT
    app_available_quantity: Final = "app_available_quantity"  # BIGINT
    user_available_quantity: Final = "user_available_quantity"  # BIGINT
    stock_limit: Final = "stock_limit"  # BIGINT
    inventory_quantity: Final = "inventory_quantity"  # BIGINT
    inventory_quantity_online: Final = "inventory_quantity_online"  # BIGINT
    in_progress_app_quantity: Final = "in_progress_app_quantity"  # BIGINT
    in_progress_user_quantity: Final = "in_progress_user_quantity"  # BIGINT
    captured_at: Final = "captured_at"  # TIMESTAMP
    fill_pct: Final = "fill_pct"  # DOUBLE
    outflow_censored: Final = "outflow_censored"  # BOOLEAN
    inflow_censored: Final = "inflow_censored"  # BOOLEAN
    stranded_offline: Final = "stranded_offline"  # BIGINT
