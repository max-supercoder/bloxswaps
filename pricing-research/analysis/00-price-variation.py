# %% [markdown]
# # Go / no-go: does our price ever move independently?
#
# Run this **before** the 19GB scan and before booking the modelling session. It reads
# only `price` (6.2MB) and `item_stock_snapshot`, both of which `export.sh smalls`
# pulls in seconds.
#
# The whole inventory-skew model rests on estimating how flow responds to *our* quote
# moving relative to fair value. Under the documented pricing that deviation is zero
# by construction: `buy = mid*(1-s/2)`, `sell = mid*(1+s/2)` with a single global
# spread (`scraper.service.ts:141`). If it really is zero everywhere, no model — linear
# or otherwise — can recover an elasticity, and the session's job becomes designing the
# experiment that would.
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
print("realised spread — top 15 values:")
print(q.realised_spread.round(4).value_counts().head(15))
print(f"\nby source:\n{q.groupby('source').realised_spread.describe()[['count', 'mean', 'std', 'min', 'max']]}")

# %%
fig, ax = plt.subplots(figsize=(13, 4))
for source, g in q.groupby("source"):
    g = g.sort_values("created_at")
    ax.plot(g.created_at, g.realised_spread, ".", ms=2, alpha=0.4, label=source)
ax.set_ylabel("realised spread")
ax.set_title("Realised spread over time — look for a step, that's an experiment")
ax.legend()
plt.tight_layout()

# %%
# If a step exists, date it: month-over-month shift in the modal spread.
monthly = (
    q.assign(month=q.created_at.dt.to_period("M"))
     .groupby("month")
     .agg(n=("id", "size"),
          modal_spread=("realised_spread", lambda s: s.round(3).mode().iloc[0] if len(s) else None),
          mean_spread=("realised_spread", "mean"),
          frac_off_default=("realised_spread", lambda s: (s.round(3) != 0.05).mean()))
)
monthly

# %% [markdown]
# ## Q3 — Where did the floors accidentally skew a quote?
#
# `MIN_BUY_PRICE = 1` and `MIN_SELL_PRICE = 2` (`price.constants.ts:3-4`) are
# asymmetric. On an item with mid near 1 the buy side pins at market — zero margin —
# while the sell side sits at 2x, dragging the quote midpoint above the anchor. That is
# a live, one-sided skew, and these are the only skewed quotes that ever shipped.
#
# The items that matter are the ones that **cross** the floor: their effective skew
# changes within-item over time, which is what item fixed effects need. An item that is
# always clamped contributes nothing once you absorb its mean.

# %%
clamped = q.buy_floor_clamped | q.sell_floor_clamped
print(f"clamped rows: {clamped.sum():,} / {len(q):,} ({clamped.mean():.1%}) "
      f"across {q.loc[clamped, 'item_details_id'].nunique()} items")
print(f"\neffective_skew | clamped:\n{q.loc[clamped, 'effective_skew'].describe()}")
print(f"\neffective_skew | not clamped:\n{q.loc[~clamped, 'effective_skew'].describe()}")

# %%
crossers = (
    q.assign(clamped=clamped)
     .groupby("item_details_id")
     .agg(n=("id", "size"), clamped_frac=("clamped", "mean"),
          skew_sd=("effective_skew", "std"), skew_range=("effective_skew", lambda s: s.max() - s.min()))
     .query("0.02 < clamped_frac < 0.98 and n >= 10")
     .sort_values("skew_sd", ascending=False)
     .join(db().sql("SELECT id, display_name, type FROM raw_items").df().set_index("id"))
)
print(f"{len(crossers)} items cross the floor with usable within-item skew variation.")
print("If this is empty, there is no natural experiment and the answer is a live test.")
crossers.head(20)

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
# | Q2 shows a dated step in spread | A site-wide spread experiment already ran. Use it — this is the best case |
# | Q3 lists floor-crossing items | A regression-kink design exists. Small sample, real identification |
# | Both empty, Q1 shows near-static prices | No observational identification. The deliverable is a randomised live test, not a model |
#
# In every branch the x³ skew MVP is unblocked — it is self-correcting by construction
# and does not need an elasticity estimate. What changes is whether the modelling can
# tell you *how strong* to set the skew factor, or only measure it after the fact.
