# %% [markdown]
# # Pricing data — first look
#
# Written as `# %%` cells: VS Code renders this as a notebook directly (no .ipynb),
# and it diffs like source. `jupytext --to notebook 01-explore.py` if you want one.
#
# Order is deliberate. The first three cells decide whether the modelling in the rest
# is worth doing at all — run them before writing any features.

# %%
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from panel import coverage, daily_panel, item_pnl, quotes, stock

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 60)

coverage()

# %% [markdown]
# ## 1. Identification audit — does our price ever move independently?
#
# Everything downstream depends on the answer. The scraper derives buy and sell from
# one mid at a fixed spread (`scraper.service.ts:141`), which would leave nothing to
# estimate — but the admin path writes all three fields freely, so the realised
# numbers are not what the scraper alone would produce.
#
# `spread` is measured per row as (sell - buy) / quote_mid, never against
# `market_price`, which is abandoned on manually-priced items. It is the one genuinely
# admin-set quantity that varies, and it moved from 15% to 5% over the BLOXSWAPS era —
# a site-wide change already executed, without needing an experiment.

# %%
q = quotes()
print(f"{len(q):,} price rows, {q.item_details_id.nunique():,} items, "
      f"{q.created_at.min()} → {q.created_at.max()}")

# How often does an item's price actually change? Sets the ceiling on usable variation.
per_item = q.groupby("item_details_id").size()
print(f"\nprice rows per item: median {per_item.median():.0f}, "
      f"p90 {per_item.quantile(0.9):.0f}, max {per_item.max():.0f}")

print("\nspread distribution:")
print(q.spread.round(4).value_counts().head(10))

# %%
# Spread over time, split by source. A step change dates a global setting change;
# a per-source offset means a PriceSource bypassing clampPrices.
fig, ax = plt.subplots(figsize=(13, 4))
for source, g in q.groupby("source"):
    g = g.set_index("created_at").sort_index()
    ax.plot(g.index, g.spread, ".", ms=2, alpha=0.4, label=source)
ax.set_ylabel("spread")
ax.set_title("Realised spread over time by source — a step change is an experiment")
ax.legend()
plt.tight_layout()

# %% [markdown]
# ## 2. Which items have a usable fair-value anchor?
#
# `market_price` is only meaningful where the scraper still writes it. The admin path
# sets all three price fields independently, and `manual_price` stops the scraper for
# that item permanently, so elsewhere `market_price` is frozen while the quotes moved.
#
# This is a data-quality split, not a treatment. It decides which items a skew can be
# anchored on and which need `quote_mid` instead.

# %%
print(f"anchor_is_live on {q.anchor_is_live.mean():.1%} of rows, "
      f"{q.groupby('item_details_id').anchor_is_live.last().mean():.1%} of items at their latest quote")
print(f"\nmarket_price_gap where anchor is dead:\n{q.loc[~q.anchor_is_live, 'market_price_gap'].describe()}")

# The floors are a second, separate distortion: MIN_BUY_PRICE = 1 and MIN_SELL_PRICE = 2
# are asymmetric, so cheap items carry a structurally wider spread than anyone chose.
clamped = q.buy_floor_clamped | q.sell_floor_clamped
print(f"\nfloor-clamped rows: {clamped.sum():,} ({clamped.mean():.1%}), "
      f"median spread there {q.loc[clamped, 'spread'].median():.2f} "
      f"vs {q.loc[~clamped, 'spread'].median():.3f} elsewhere")

# %% [markdown]
# ## 3. What does flow actually look like?
#
# Decides the model family. Expect non-negative, overdispersed, bursty, zero-inflated
# — which rules out OLS on raw counts and points at Negative Binomial with a log link.

# %%
p = daily_panel()
print(f"panel: {len(p):,} item-days, {p.item_details_id.nunique():,} items, "
      f"{p.day.min()} → {p.day.max()}")

for col in ["in_qty", "out_qty", "matched_qty"]:
    s = p[col].fillna(0)
    print(f"{col:12} mean {s.mean():8.1f}  var {s.var():12.1f}  "
          f"var/mean {s.var() / max(s.mean(), 1e-9):8.1f}  zeros {(s == 0).mean():.1%}")

# var/mean >> 1 is overdispersion: Poisson is wrong, Negative Binomial is the fix.

# %%
fig, axes = plt.subplots(1, 3, figsize=(15, 4))
for ax, col in zip(axes, ["in_qty", "out_qty", "matched_qty"]):
    ax.hist(np.log1p(p[col].fillna(0)), bins=60)
    ax.set_title(f"log1p({col})")
plt.tight_layout()

# %% [markdown]
# ## 4. The objective — gross flow is the wrong target
#
# A market maker only banks a round trip when both sides happen. `matched = min(in, out)`
# is what actually pays; `gross = in + out` is maximised by a lopsided item that fills to
# the cap and stops trading — the exact failure mode the skew exists to prevent.
#
# If these two rank items differently, the choice of target changes the answer.

# %%
scored = (
    p.groupby("item_details_id")
     .agg(gross=("gross_qty", "sum"), matched=("matched_qty", "sum"),
          net=("net_qty", "sum"), name=("display_name", "first"))
)
scored["gross_rank"] = scored.gross.rank(ascending=False)
scored["matched_rank"] = scored.matched.rank(ascending=False)
scored["rank_delta"] = scored.gross_rank - scored.matched_rank
print("biggest rank disagreements between gross and matched volume:")
scored.reindex(scored.rank_delta.abs().sort_values(ascending=False).index).head(15)

# %% [markdown]
# ## 5. Censoring
#
# Observed flow is not demand at the edges: outflow is right-censored when nothing was
# available to sell, inflow when the cap refused the buy. A model fitted without
# handling this learns "low stock → low outflow", which is mechanically true and
# backwards as a policy input.
#
# Only measurable since the snapshot recorder reached prod on 2026-08-14 — check the
# coverage before reading anything into the rate.

# %%
s = stock()
if len(s):
    print(f"stock coverage: {s.captured_at.min()} → {s.captured_at.max()} "
          f"({(s.captured_at.max() - s.captured_at.min()).days}d, "
          f"{s.item_details_id.nunique()} items)")
    print(f"\nrows with app_available = 0 (can't sell to users): {s.outflow_censored.mean():.1%}")
    print(f"rows with user_available = 0 (cap refuses buys):     {s.inflow_censored.mean():.1%}")
    print(f"rows with stock stranded on offline bots:            {(s.stranded_offline > 0).mean():.1%}")
    # Stranded stock is the confound the July capture couldn't resolve: "we're out"
    # versus "the bot holding it is asleep" look identical from the public API.
else:
    print("no snapshot rows — recorder may not have been deployed when you exported")

# %% [markdown]
# ## 6. The naive regression, and why not to believe it
#
# Fit it as a benchmark, then read the caveats. Three things will be wrong:
#
# 1. **`quote_mid` is not a lever.** It tracks an external site, so its coefficient
#    measures "expensive items trade differently from cheap ones" — a cross-sectional
#    item effect, not a price response. `spread` is the lever: admin-set, and it moved
#    from 15% to 5% over the BLOXSWAPS era.
# 2. **No item fixed effects here.** Without them the `spread` coefficient is
#    contaminated by which *items* were priced widely, not by what happened when the
#    spread on a given item changed. Add them before believing any of it.
# 3. **Lagged flow will eat the R².** Flow is strongly autocorrelated, so the model
#    will look excellent and tell you nothing. Judge it on the standard error of the
#    `spread` coefficient, never on R².

# %%
import statsmodels.formula.api as smf

d = p.dropna(subset=["quote_mid", "spread", "site_trades"]).copy()
d = d[d.matched_qty.notna()]
d["log_mid"] = np.log(d.quote_mid.astype(float).clip(lower=0.01))
d["log_site"] = np.log(d.site_trades.clip(lower=1))
d["lag_matched"] = d.groupby("item_details_id").matched_qty.shift(1)
d = d.dropna(subset=["lag_matched"])

# NegBin with a log link. log_site as an offset would pin its coefficient at 1
# ("twice the traffic, twice the flow") — fitted here so you can check that holds.
model = smf.negativebinomial(
    "matched_qty ~ log_mid + spread + np.log1p(lag_matched) + log_site",
    data=d,
).fit(disp=False, cov_type="cluster", cov_kwds={"groups": d.item_details_id})
print(model.summary())

# %% [markdown]
# ### Next, in rough order
#
# - Add item fixed effects, so the `spread` coefficient comes from *within-item*
#   variation rather than from wide-spread-vs-narrow-spread items being different.
#   Without them the term is meaningless.
# - Cluster standard errors by item (done above) — item-days are not independent.
# - Split `matched_qty` into separate `in_qty` / `out_qty` models. A wider spread pushes
#   them in opposite directions; a single combined target cannot see that.
# - Mask or Tobit-censor the rows flagged in §5.
# - Exclude floor-clamped rows before fitting: their spread is set by
#   MIN_BUY_PRICE/MIN_SELL_PRICE, not by anyone's pricing decision, so they are
#   mechanical noise in the one regressor that matters.
