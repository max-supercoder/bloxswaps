# %% [markdown]
# # Go / no-go: does our price ever move independently?
#
# Run this **before** the 19GB scan and before booking the modelling session. It reads
# only `price` (6.2MB) and `item_stock_snapshot`, both of which `export.sh smalls`
# pulls in seconds.
#
# The whole inventory-skew model rests on estimating how flow responds to our quotes
# moving. So the first question is whether they ever moved in a way we chose, rather
# than tracking an external site.
#
# Everything here is measured against `quote_mid` = (buy + sell) / 2, never against
# `market_price`. The admin path writes all three price fields independently, and once
# an item is manually priced the scraper skips it permanently — so `market_price` is
# abandoned, not merely stale, and cannot serve as the fair-value anchor.
#
# Four questions, in order. Each one can end the analysis.

# %%
import matplotlib.pyplot as plt
import pandas as pd

from panel import db, quotes, stock

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 40)

q = quotes()
print(f"{len(q):,} price rows · {q.item_details_id.nunique():,} items · "
      f"{q.created_at.min():%Y-%m-%d} → {q.created_at.max():%Y-%m-%d}")

# %% [markdown]
# ## Q1 — How often does a price actually change?
#
# 6.2MB is roughly 40k rows. Across ~900 items over ~400 days, daily scraping would be
# ~360k. If the count is far below that, quotes are near-static and there is even less
# variation than "daily steps" implies.

# %%
span_days = (q.created_at.max() - q.created_at.min()).days
per_item = q.groupby("item_details_id").size()
print(f"rows per item over {span_days}d: median {per_item.median():.0f}, "
      f"p90 {per_item.quantile(0.9):.0f}, max {per_item.max():.0f}")
print(f"implied median gap: {span_days / max(per_item.median(), 1):.1f} days between price changes")

# Distinct market prices per item — a row written with an unchanged value is not variation.
distinct = q.groupby("item_details_id").market_price.nunique()
print(f"\ndistinct market prices per item: median {distinct.median():.0f}, "
      f"{(distinct <= 1).mean():.1%} of items never changed price at all")

# %% [markdown]
# ## Q2 — Is the spread really always 5%?
#
# README 07 found `margin_pct` bands at ~4.55% and ~5.00% against a 2.5% default and
# never explained them. Measured here per row rather than assumed.
#
# **A step change in the time series is the finding.** `price.spread` is one global
# `Setting`, so a change on a date is a site-wide before/after experiment that has
# already been run — the spread variation the plan assumes doesn't exist.

# %%
print("spread — top 15 values:")
print(q.spread.round(4).value_counts().head(15))
print(f"\nby source:\n{q.groupby('source').spread.describe()[['count', 'mean', 'std', 'min', 'max']]}")

# %%
fig, ax = plt.subplots(figsize=(13, 4))
for source, g in q.groupby("source"):
    g = g.sort_values("created_at")
    ax.plot(g.created_at, g.spread, ".", ms=2, alpha=0.4, label=source)
ax.set_ylabel("spread")
ax.set_title("Realised spread over time — look for a step, that's an experiment")
ax.legend()
plt.tight_layout()

# %%
# If a step exists, date it: month-over-month shift in the modal spread.
monthly = (
    q.assign(month=q.created_at.dt.to_period("M"))
     .groupby("month")
     .agg(n=("id", "size"),
          modal_spread=("spread", lambda s: s.round(3).mode().iloc[0] if len(s) else None),
          mean_spread=("spread", "mean"),
          frac_off_default=("spread", lambda s: (s.round(3) != 0.05).mean()))
)
monthly

# %% [markdown]
# ## Q3 — How much of the fair-value field is fiction?
#
# `market_price` is what the admin dashboard calls fair value and what any skew would
# be applied around. It only means anything on rows the scraper wrote. Elsewhere it is
# whatever the scraper last set before the item went manual, and the quotes have moved
# away from it since.
#
# `anchor_is_live` is the honest test: do the quotes still straddle `market_price`?
# Where it is false, the skew MVP would be skewing around a number nobody maintains.

# %%
print(f"anchor still live on {q.anchor_is_live.mean():.1%} of price rows\n")
print("by quarter — the scraper-vs-manual transition:")
print(q.assign(quarter=q.created_at.dt.to_period("Q"))
       .groupby("quarter")
       .agg(rows=("id", "size"),
            anchor_live=("anchor_is_live", "mean"),
            median_gap=("market_price_gap", "median"),
            max_gap=("market_price_gap", "max")))

# %%
# Per item, weighted by what it earns — a dead anchor on Harvester matters, a dead
# anchor on a filler item does not.
stale = (
    q.sort_values("created_at").groupby("item_details_id").last()
     .query("not anchor_is_live")
     .join(db().sql("SELECT item_details_id, display_name, spread_pnl FROM item_pnl").df()
             .set_index("item_details_id"))
     .sort_values("spread_pnl", ascending=False)
)
print(f"{len(stale)} items whose LATEST quote no longer matches market_price.")
print("Ranked by 90d PnL — the top of this list is where the dashboard misleads most:")
stale[["display_name", "market_price", "quote_mid", "market_price_gap", "spread_pnl"]].head(20)

# %% [markdown]
# ## Q4 — How much stock history is there really?
#
# The recorder reached prod with the 2026-08-14 08:49 UTC API deploy, so expect ~1 day.
# Anything stock-conditional is under-powered until this accumulates, and nothing
# recovers it retroactively. This number is the clock on the whole project.

# %%
s = stock()
if len(s):
    span = s.captured_at.max() - s.captured_at.min()
    print(f"{len(s):,} rows · {s.item_details_id.nunique()} items · "
          f"{s.captured_at.min()} → {s.captured_at.max()} ({span.total_seconds() / 86400:.1f} days)")
    print(f"\ncensored: outflow {s.outflow_censored.mean():.1%} of rows, "
          f"inflow {s.inflow_censored.mean():.1%}")
    print(f"stock stranded on offline bots: {(s.stranded_offline > 0).mean():.1%} of rows")
else:
    print("no rows — the recorder was not deployed when you exported")

# %% [markdown]
# ## Reading the result
#
# | Outcome | What it means |
# |---|---|
# | Q2 shows the spread moving over time | Admin-set variation in a real lever, already executed. This is the thing to model |
# | Q3 shows a low `anchor_is_live` rate | `market_price` cannot anchor a skew for those items. Use `quote_mid`, and treat the dashboard's fair-value column as unreliable |
# | Q1 shows near-static prices | Little usable variation regardless. The deliverable becomes a randomised live test |
#
# The x³ skew MVP is unblocked either way — it is self-correcting by construction and
# needs no elasticity estimate. What Q3 changes is *what it should skew around*: the
# quote midpoint, not a `market_price` that for most items nobody has updated since the
# item went manual.
