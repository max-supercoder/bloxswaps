# %% [markdown]
# # What would the stock trigger do, today?
#
# The spec's heuristic in one line: look at an item's average stock level over the last
# week; if it's nearly empty or nearly full, nudge the price 1% and wait.
#
# This notebook builds that trigger by hand, one small step at a time. Unlike 00–02,
# nothing here is pre-written — each section is a question, a hint, and an empty cell.
# Write the code yourself; ask when a step fights back.
#
# One constraint up front: `stock` starts 2026-08-14 (the recorder deploy), so "last
# week" doesn't exist yet. We build the trigger on the history we have; it becomes a
# real week around 08-21. Re-running `export.sh` + `load.sql` pulls the newer rows.

# %%
import matplotlib.pyplot as plt
import pandas as pd
from schema import flow_daily_scored, quotes, stock

from panel import coverage, db, daily_panel, item_pnl, quotes, stock

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 40)

coverage()  # run first, every time — if stock still ends 08-15, the export is stale

# %% [markdown]
# ## 1. One item's volume
#
# Start with a single liquid item — Icepiercer. Pull its daily flow and plot
# `matched_qty` over time. Goal: one SQL query, one DataFrame, one plot.
#
# Hint: the first recipe in DATA.md is exactly this query. `.df()` turns the result
# into a DataFrame; `df.plot(x="day", y="matched_qty")` draws it.

# %%
# Look the id up once and reuse it. `display_name` is not unique — 189 items share one,
# and the two "Luger" guns differ only by `chroma` — so the name is never a safe key.
# Icepiercer happens to be unique; keying on id anyway is the habit that saves you later.
# .item() raises unless exactly one row came back, so an ambiguous name fails loudly here
# rather than silently picking one of two items twenty cells later.
ITEM = db().sql("SELECT id FROM raw_items WHERE display_name = 'Icepiercer'").df()["id"].item()

flow = db().sql(f"""
    SELECT day, in_qty, out_qty, matched_qty, gross_qty
    FROM flow_daily_scored
    WHERE item_details_id = '{ITEM}'
    ORDER BY day
""").df()

flow.plot(x="day", y=flow_daily_scored.gross_qty, figsize=(11, 3), title="Icepiercer — matched qty/day", style="-")

# %%
trades = db().sql(f"""
    SELECT day,
           in_legs + out_legs AS trades,
           in_qty  + out_qty  AS units,
           round((in_qty + out_qty)::DOUBLE / nullif(in_legs + out_legs, 0), 2) AS units_per_trade
    FROM flow_daily_scored
    WHERE item_details_id = '{ITEM}'
    ORDER BY day
""").df()
trades.head()
trades.plot(x="day", y=["trades", "units"], figsize=(11, 3), title="Icepiercer — trades/day and units/day", style="-")


# %% [markdown]
# ### Why not `raw_legs_daily`?
#
# Because the aggregation you'd be about to write by hand is already done. That table is
# *long* — one row per item × day × side × completed — so it returns **4 rows per day**,
# and joining `raw_items` bolts 20 metadata columns onto every one of them. Grouping it
# back down means a `pivot`, a `completed` filter, and a `min(in, out)` for `matched`,
# and every notebook that forgets the `completed` filter reports phantom volume.
#
# `flow_daily_scored` is that pivot, filtered and scored, one row per item-day. Reach for
# a `raw_*` table only when you need something the derived layer threw away — here, that
# would be the *attempted* (non-completed) legs, which are the only trace of demand that
# failed.
#
# The general rule, and the answer to "which layer do I edit":
#
# | layer | file | edit it when | cost |
# |---|---|---|---|
# | prod export | `export/sql/*.sql` | a column isn't in the export **at all** | VPN, slow, touches prod |
# | derived DB | `export/load.sql` | every notebook wants the same new column | seconds, local, no prod |
# | loader | `analysis/panel.py` | 2+ notebooks want the same table | instant, then `reload()` |
# | notebook | this cell | one-off, exploratory | instant |
#
# Start at the bottom. Push a thing down a layer only when a second place needs it. Check
# `DATA.md` before ever going near the top row — the column usually already exists.

# %% [markdown]
# ## 2. Add the price
#
# Same item: plot `quote_mid` over the same date range. It's a step function — flat
# for weeks, then a jump. Eyeball it: does volume look different after any step?
#
# `ASOF LEFT JOIN`, not an equality join. A price is a step function written only when
# it changes — Icepiercer has ~100 quote rows against 443 trading days — so joining on
# `day = created_at::DATE` would match ~100 days and drop the other 340. ASOF asks a
# different question: *what was the most recent quote at or before this day?* That is
# what the user actually transacted against.

# %%
pv = db().sql(f"""
    SELECT f.day, f.matched_qty, f.in_qty, f.out_qty,
           q.buy_price, q.sell_price, q.quote_mid, q.spread
    FROM flow_daily_scored f
    ASOF LEFT JOIN quotes q
      ON f.item_details_id = q.item_details_id
     AND f.day >= q.created_at::DATE
    WHERE f.item_details_id = '{ITEM}'
      -- Drop the final day. The export was cut at 13:50 UTC, so the last bucket holds
      -- part of a day and plots as a cliff that looks like trading collapsed. Every
      -- trailing-window statistic you compute later inherits that same fake drop.
      AND f.day < (SELECT max(day) FROM flow_daily_scored)
    ORDER BY f.day
""").df()

print(f"{len(pv)} days · {pv.day.min()} → {pv.day.max()} · "
      f"price {pv.quote_mid.min():.0f} → {pv.quote_mid.max():.0f}")

pv.plot(x="day", y="quote_mid", figsize=(11, 3), title="Icepiercer — quote mid/day", style="-")

# %% [markdown]
# ### The chart
#
# Two stacked panels sharing one x-axis — deliberately *not* a dual-axis chart. Putting
# price and volume on two y-scales in one plot lets you slide the scales until any two
# series look correlated, which is why it's the most misleading chart form there is.
# Stacked panels answer the same question and can't be tuned.
#
# The shaded band is buy→sell, so the spread is its thickness. It reads as a faint halo
# around the line — clearest in 2025 at ~7%, and visibly gone by mid-2026 at ~4.9%. If
# you want to actually *measure* the spread rather than glance at it, plot `pv.spread`
# on its own axes; at these price levels a few percent is too thin to judge by eye.

# %%
PRICE, VOLUME = "#2a78d6", "#1baf7a"  # validated categorical slots

fig, (ax_p, ax_v) = plt.subplots(
    2, 1, figsize=(12, 6), sharex=True, gridspec_kw={"hspace": 0.12}
)

# steps-post everywhere: a quote holds flat until the next one is written, so the line
# must be horizontal-then-vertical. Straight interpolation would draw a smooth glide
# between two prices we never actually offered.
ax_p.fill_between(pv.day, pv.buy_price, pv.sell_price,
                  step="post", color=PRICE, alpha=0.18, linewidth=0)
ax_p.plot(pv.day, pv.quote_mid, drawstyle="steps-post", color=PRICE, linewidth=2)
ax_p.set_ylabel("quote mid  (buy–sell band)")

ax_v.plot(pv.day, pv.matched_qty, color=VOLUME, linewidth=1, alpha=0.35)
ax_v.plot(pv.day, pv.matched_qty.rolling(7, center=True).mean(),
          color=VOLUME, linewidth=2)
ax_v.set_ylabel("matched qty / day  (7d mean)")

for ax in (ax_p, ax_v):
    ax.grid(axis="y", color="#e5e5e2", linewidth=0.8)
    ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color("#c3c2b7")
    ax.tick_params(colors="#52514e", labelsize=9)

ax_p.set_title("Icepiercer — price and volume", loc="left", fontsize=12, color="#0b0b0b")
plt.show()

# %% [markdown]
# ### Read it before moving on
#
# Price fell ~555 → ~200 across the year while volume climbed from near-nothing to
# thousands a day. Do **not** read that as "cheaper price caused more volume". The item
# was gaining popularity throughout and the site grew around it — two trends in one
# window are not a relationship. That confound is exactly what `02-price-events.py`
# controls for, by looking at a 14-day window either side of each individual step and
# subtracting site-wide traffic.
#
# What this chart *is* good for: confirming the price genuinely moves (~100 steps, so
# there is something to measure), seeing the spread narrow in Feb 2026, and spotting
# individual steps big enough to eyeball a response against.

# %% [markdown]
# ## 3. The stock series
#
# Now the new dataset. Pull the item's `stock` rows and plot `fill_pct` against
# `captured_at`. Rows are written on change, so a gap means "held steady" — flat
# stretches are simply absent from the data.

# %%


# %% [markdown]
# ## 4. The trigger number
#
# The spec wants *average stock level*. Because rows land on change, a plain `avg()`
# over-weights busy moments — weight each row by how long it lasted instead. The
# "time-weighted stock" recipe at the bottom of DATA.md does exactly this; run it for
# this one item and get a single number. Which bucket: <20%, 20–80, >80%?

# %%


# %% [markdown]
# ## 5. Every item
#
# Same aggregation, grouped over all 951 items. Add the bucket as a column and count:
# how many items would the algorithm touch right now? The spec caps the first rollout
# at 5% of the catalog — does the trigger as written respect that, or fire on half of
# it?

# %%


# %% [markdown]
# ## 6. Which direction?
#
# The spec maps <20% → price down and >80% → price up. Before trusting the arrows,
# reason it through on our marketplace: a too-high price makes selling to us
# attractive (we overpay) and buying from us unattractive — so which bucket does a
# too-high price push an item into? Then check it in data: for items in each bucket,
# compare `in_qty` vs `out_qty` over recent days. The imbalance says which way the
# price is pushing — and whether the spec's arrows point the right way.

# %%
