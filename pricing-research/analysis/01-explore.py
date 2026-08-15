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
# Everything downstream depends on the answer. Under the documented pricing
# (`scraper.service.ts:141`) buy, sell and market are one series with a fixed 5%
# spread, so there is nothing to estimate an elasticity from.
#
# `realised_spread` is measured per price row, not assumed. README 07 found bands at
# ~4.55% and ~5.00% margin against a 2.5% default and never explained them — if those
# are a datetime change to the global `price.spread`, that's a site-wide before/after
# experiment already run.

# %%
q = quotes()
print(f"{len(q):,} price rows, {q.item_details_id.nunique():,} items, "
      f"{q.created_at.min()} → {q.created_at.max()}")

# How often does an item's price actually change? Sets the ceiling on usable variation.
per_item = q.groupby("item_details_id").size()
print(f"\nprice rows per item: median {per_item.median():.0f}, "
      f"p90 {per_item.quantile(0.9):.0f}, max {per_item.max():.0f}")

print("\nrealised spread distribution:")
print(q.realised_spread.round(4).value_counts().head(10))

# %%
# Spread over time, split by source. A step change dates a global setting change;
# a per-source offset means a PriceSource bypassing clampPrices.
fig, ax = plt.subplots(figsize=(13, 4))
for source, g in q.groupby("source"):
    g = g.set_index("created_at").sort_index()
    ax.plot(g.index, g.realised_spread, ".", ms=2, alpha=0.4, label=source)
ax.set_ylabel("realised spread")
ax.set_title("Realised spread over time by source — a step change is an experiment")
ax.legend()
plt.tight_layout()

# %% [markdown]
# ## 2. Where is the accidental skew?
#
# `effective_skew` = how far the midpoint of our two quotes sits from the anchor.
# Zero by construction — except where `clampPrices` bit. `MIN_BUY_PRICE = 1` and
# `MIN_SELL_PRICE = 2` are asymmetric floors, so on a cheap item the buy side pins at
# market while the sell side sits at 2x, dragging the midpoint up.
#
# Those rows are the only skewed quotes that ever went live. Not randomised — but as
# an item's market price drifts across the floor, effective skew jumps *within* that
# item. Item fixed effects plus that kink is the identification strategy.

# %%
clamped = q[q.buy_floor_clamped | q.sell_floor_clamped]
print(f"{len(clamped):,} clamped price rows ({100 * len(clamped) / len(q):.1f}%), "
      f"{clamped.item_details_id.nunique()} items")
print(f"\neffective_skew where clamped:\n{clamped.effective_skew.describe()}")
print(f"\neffective_skew where not:\n{q[~(q.buy_floor_clamped | q.sell_floor_clamped)].effective_skew.describe()}")

# Items that CROSS the floor are the useful ones — within-item variation in treatment.
crossers = (
    q.groupby("item_details_id")
     .agg(n=("id", "size"),
          clamped_frac=("buy_floor_clamped", "mean"),
          skew_sd=("effective_skew", "std"))
     .query("0.05 < clamped_frac < 0.95")
     .sort_values("skew_sd", ascending=False)
)
print(f"\n{len(crossers)} items cross the floor — these carry the identification:")
crossers.head(15)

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
# Fit it as a benchmark, then read the caveats. Two things will be wrong:
#
# 1. **`price` is not a lever here.** It's copied off another site daily, so it equals
#    fair value and its coefficient measures "expensive items trade differently from
#    cheap ones" — a cross-sectional item effect, not a price response. The regressor
#    has to be `effective_skew` (deviation from the anchor), which is ~0 almost
#    everywhere.
# 2. **Lagged flow will eat the R².** Flow is strongly autocorrelated, so the model
#    will look excellent and tell you nothing. Judge it on the standard error of the
#    skew coefficient, never on R².

# %%
import statsmodels.formula.api as smf

d = p.dropna(subset=["market_price", "site_trades"]).copy()
d = d[d.matched_qty.notna()]
d["log_price"] = np.log(d.market_price.astype(float).clip(lower=0.01))
d["log_site"] = np.log(d.site_trades.clip(lower=1))
d["lag_matched"] = d.groupby("item_details_id").matched_qty.shift(1)
d = d.dropna(subset=["lag_matched"])

# NegBin with a log link. log_site as an offset would pin its coefficient at 1
# ("twice the traffic, twice the flow") — fitted here so you can check that holds.
model = smf.negativebinomial(
    "matched_qty ~ log_price + effective_skew + np.log1p(lag_matched) + log_site",
    data=d,
).fit(disp=False, cov_type="cluster", cov_kwds={"groups": d.item_details_id})
print(model.summary())

# %% [markdown]
# ### Next, in rough order
#
# - Add item fixed effects, so the skew coefficient comes from *within-item* variation
#   rather than from expensive-vs-cheap. Without them the price term is meaningless.
# - Cluster standard errors by item (done above) — item-days are not independent.
# - Split `matched_qty` into separate `in_qty` / `out_qty` models. Skew moves them in
#   opposite directions; a single combined target cannot see that.
# - Mask or Tobit-censor the rows flagged in §5.
# - Restrict to the floor-crossing items from §2 and re-fit — small sample, but it's
#   the only place the treatment actually varies.
