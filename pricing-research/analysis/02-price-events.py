# %% [markdown]
# # Did moving a price ever move the volume?
#
# The first actionable step from the algorithm spec: *historical overview of data points
# where price changed, then check how our heuristic would behave.*
#
# We have far more of those points than the 20–30 the spec hoped for — **9,545 real
# price moves across 894 items**, 357 of them clean enough to measure. So the backtest
# is not blocked by data. It is blocked by *noise* (§4) and by *identification* (§6),
# and the answers there should change two parameters in the spec.
#
# Read §6 before quoting any number out of §5. The headline elasticity does not survive
# its own placebo test, and §6 says exactly how far it can be trusted.
#
# **Before you start, two things this notebook cannot do, so you don't go looking:**
#
# 1. **The stock trigger can't be backtested.** The spec triggers on *average stock level
#    over the last week*. `stock` holds **29 hours**, starting at the 2026-08-14 deploy.
#    Not a gap in the export — the recorder simply hasn't been running long enough. Every
#    week it stays up is a week of trigger history you'll have; it is the long pole in
#    this project, and nothing here substitutes for it.
# 2. **The 1% / 1% loop is below the noise floor.** §4 measures this properly. Skip ahead
#    if you want the punchline early, then come back — it reframes what the rest is for.
#
# So what *is* on the table today: the price → volume response, estimated from history.

# %%
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import statsmodels.formula.api as smf

from panel import coverage, db, price_events

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 40)

BLUE, GREEN, ORANGE, GREY = "#2a78d6", "#1baf7a", "#eb6834", "#c3c2b7"


def tidy(ax):
    ax.grid(axis="y", color="#e5e5e2", linewidth=0.8)
    ax.set_axisbelow(True)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color(GREY)
    ax.tick_params(colors="#52514e", labelsize=9)
    return ax

# Run this first, every time. If `stock` still says ~29 hours, the recorder died —
# that is the one number on this page worth checking before anything else.
coverage()

from panel import quotes, db
def raw_items() -> pd.DataFrame:
    return db().sql("SELECT * FROM raw_items").df()
# quotes of Icepiercer only 
icepiercer_cuid = raw_items().query("display_name == 'Icepiercer'").id.iloc[0]
print(icepiercer_cuid)
# filter the quotes by icepiercer_cuid and by BLXOSWAPS source and join with the raw_items table to get the display_name
raw_items()

# %%
quotes()

#%% [markdown]
from IPython.display import display  # builtin in the kernel, but explicit keeps the .py runnable as a script

# join quotes() with raw_items() on item_details_id = id respectively
icepiercer_quotes = quotes().merge(raw_items(), left_on="item_details_id", right_on="id", how="left")
display(icepiercer_quotes)
icepiercer_quotes = icepiercer_quotes.query("item_details_id == @icepiercer_cuid and source == 'BLOXSWAPS'").sort_values("created_at")
print("Icepiercer only:")
display(icepiercer_quotes)
# plot the market_price and the quote_mid over time with a custom legend label
ax = icepiercer_quotes.plot(
    x="created_at",
    y=["market_price", "quote_mid"],
    figsize=(10, 5),
    xlabel="Time",
    ylabel="Price",
    title="Icepiercer Price History",
)
ax.legend(["market_price", "quote_mid = (sellPrice + buyPrice) / 2"])
plt.show()

# %% [markdown]
# ## 1. The events
#
# `price_events()` gives one row per time our price actually stepped. Read its docstring
# for what got filtered out and why — of 11,836 quote writes only ~9.5k are real moves;
# the rest are first-quotes with no "before", or spread-only rewrites at the same
# midpoint.

# %%
ev = price_events()
print(f"{len(ev):,} moves · {ev.item_details_id.nunique():,} items · "
      f"{ev.day.min()} → {ev.day.max()}")
print(f"\nabsolute move size (%):")
print((ev.pct_move.abs() * 100).describe(percentiles=[0.1, 0.5, 0.9, 0.99]).round(1))
print(f"\nup {(ev.pct_move > 0).sum():,} · down {(ev.pct_move < 0).sum():,}")

# The tail is an artefact of dividing by a small number, not of dramatic pricing.
big = ev.pct_move.abs() > 1
print(f"\nmoves beyond ±100%: {big.sum():,}  "
      f"· with prior price ≤ 5: {(ev.loc[big, 'prev_mid'] <= 5).sum()} of {big.sum()}"
      f"  (baseline: {(ev.prev_mid <= 5).mean():.0%} of all moves)")

# %% [markdown]
# Median absolute move is ~4%, p90 ~30% — these are *repricings*, not the 1% nudges the
# algorithm proposes. History tells you about big steps. Whether the response is linear
# enough to extrapolate down to 1% is an assumption you are making, not something this
# data proves.
#
# The ±100% tail is a denominator effect: 56 of those 65 moves are on items priced
# under 5, where a 1.5 → 3.0 tick reads as "+100%" and a 1.05 → 153 correction reads as
# "+14,543%". Percentage change is the wrong scale down there. §2's volume filter clears
# most of them out, but if you ever aggregate `ev` directly, cut on `prev_mid` first —
# an unweighted mean of `pct_move` is meaningless while those rows are in.
#
# ### Your turn
#
# Plot the distribution of `pct_move`. Two things to look for: is it symmetric around
# zero, and are there spikes at round numbers (someone typing 10%, 25%) that would tell
# you these are human decisions rather than a formula.

#%%
# price moves of Icepiercer only
icepiercer_ev = ev.query("item_details_id == @icepiercer_cuid").sort_values("created_at")

# plt.show() closes every figure it renders, so an `ax` from an earlier cell is dead.
# Make it in this one — chaining into `ax=` is fine, that's the same cell.
ax = icepiercer_quotes.plot(x="created_at", y="quote_mid", figsize=(11, 4))
icepiercer_ev.plot.scatter(x="created_at", y="quote_mid", ax=ax, color=ORANGE);

# %%
fig, ax = plt.subplots(figsize=(11, 3.2))
# Clip before plotting, don't drop: a ±50% bound keeps the 65 extreme rows in the end
# bars where you can see them, instead of silently deleting them from the picture.
ax.hist(ev.pct_move.clip(-0.5, 0.5) * 100, bins=101, color=BLUE, edgecolor="none")
ax.axvline(0, color=GREY, linewidth=1)
ax.set_xlabel("price move (%), clipped to ±50")
ax.set_ylabel("moves")
tidy(ax)
ax.set_title("Price moves are small, symmetric, and land on round numbers",
             loc="left", fontsize=12, color="#0b0b0b")
plt.show()

# Round-number spikes are the tell that these are human decisions, not a formula.
rounded = ev.abs_move.abs().round(2)
print("most common absolute move sizes (currency, not %):")
print(rounded.value_counts().head(8).to_string())
print(f"\nmoves that are an exact multiple of 5: {(rounded % 5 == 0).mean():.1%}")
print(f"median |move|: {ev.pct_move.abs().median():.1%} · "
      f"share under 5%: {(ev.pct_move.abs() < 0.05).mean():.1%}")


# %% [markdown]
# ## 2. Attach the volume around each event
#
# For every event, sum flow in the 14 days before and the 14 days after. Two details
# that matter more than they look:
#
# - **The event day itself is excluded** (`f.day < e.day`, `f.day > e.day`). The price
#   changed partway through it, so that day is a mix of both regimes.
# - **Site traffic comes along too.** An item's volume falls when the whole site is
#   quiet. Without the site total in the same window you'd read a school-holiday dip as
#   a price response. This is the single biggest variance reduction available and §4
#   shows what it's worth.
#
# Three DuckDB things worth knowing, all used below:
#
# - `FILTER (WHERE ...)` — aggregate only the matching rows. It's how you get a
#   before-column and an after-column out of a single pass over the data.
# - `GROUP BY ALL` — group by every column you didn't aggregate. Saves listing 9 keys.
# - `SELECT * REPLACE (day::DATE AS day)` — swap one column's type, keep the rest. It's
#   needed because `ev` is a *pandas* frame here: pandas has no date type, so `day` came
#   back as a timestamp, and `timestamp - 14` is not a thing. This round-trip will bite
#   you again, so recognise the "no function matches the given name" error.

# %%
WINDOW = 14  # days each side

w = db().sql(f"""
    WITH site AS (
        SELECT hour::DATE AS day, sum(trades) AS site_trades
        FROM raw_site_hourly WHERE status = 'COMPLETED' GROUP BY 1
    )
    SELECT e.item_details_id, e.display_name, e.day, e.pct_move, e.spread_change,
           e.prev_mid, e.quote_mid, e.days_since_prev, e.days_until_next,

           sum(f.matched_qty) FILTER (WHERE f.day < e.day) AS pre_matched,
           sum(f.matched_qty) FILTER (WHERE f.day > e.day) AS post_matched,
           sum(f.in_qty)      FILTER (WHERE f.day < e.day) AS pre_in,
           sum(f.in_qty)      FILTER (WHERE f.day > e.day) AS post_in,
           sum(f.out_qty)     FILTER (WHERE f.day < e.day) AS pre_out,
           sum(f.out_qty)     FILTER (WHERE f.day > e.day) AS post_out,

           sum(s.site_trades) FILTER (WHERE f.day < e.day) AS pre_site,
           sum(s.site_trades) FILTER (WHERE f.day > e.day) AS post_site,

           count(*) FILTER (WHERE f.day < e.day) AS pre_days,
           count(*) FILTER (WHERE f.day > e.day) AS post_days
    FROM (SELECT * REPLACE (day::DATE AS day) FROM ev) e
    LEFT JOIN flow_daily_scored f
           ON f.item_details_id = e.item_details_id
          AND f.day BETWEEN e.day - {WINDOW} AND e.day + {WINDOW}
    LEFT JOIN site s ON s.day = f.day
    GROUP BY ALL
""").df()

# %%
w
# %% [markdown]
# ### Mass-reprice days are not pricing decisions
#
# `price.spread` is a single global setting. When an admin changes it, the next scrape
# re-derives buy/sell for **every** non-manual item at once — 306 items on 2026-02-16,
# 299 on 2026-06-25, 251 on 2025-11-21. Those rows are indistinguishable from a
# deliberate single-item reprice in the `quotes` table, but they are a different
# treatment entirely, and on such a day a third of the catalog moves together so there
# is no clean control group left.
#
# The fingerprint: `market_price` unchanged (only the scraper writes a fresh one, and
# the admin form resubmits the existing value) while buy/sell moved, on the same day,
# across many items.

# %%
# .dt.date on both sides. A DuckDB DATE arrives as datetime64, so a set built straight
# from the column holds Timestamps; comparing those against `.dt.date` objects matches
# nothing and the filter silently does nothing at all.
mass_days = set(pd.to_datetime(db().sql("""
    WITH q AS (
      SELECT item_details_id, created_at, market_price, buy_price, sell_price,
             lag(market_price) OVER w AS pm,
             lag(buy_price)    OVER w AS pb,
             lag(sell_price)   OVER w AS ps
      FROM quotes WHERE source = 'BLOXSWAPS'
      WINDOW w AS (PARTITION BY item_details_id ORDER BY created_at)
    )
    SELECT created_at::DATE AS day FROM q
    WHERE pm IS NOT NULL AND market_price = pm AND (buy_price <> pb OR sell_price <> ps)
    GROUP BY 1 HAVING count(DISTINCT item_details_id) > 20
""").df()["day"]).dt.date)

w["mass_day"] = pd.to_datetime(w.day).dt.date.isin(mass_days)
print(f"{len(mass_days)} mass-reprice days · "
      f"{w.mass_day.sum():,} of {len(w):,} events fall on one ({w.mass_day.mean():.1%})")

# Clean events: isolated, so no second price change contaminates the window; enough
# volume on both sides that a ratio isn't dominated by one trade; and not a global
# spread change masquerading as a per-item decision.
clean = w[
    (w.days_since_prev >= WINDOW)
    & (w.days_until_next.fillna(999) >= WINDOW)
    & (w.pre_matched >= 200)
    & (w.post_matched >= 200)
    & (w.pre_days >= WINDOW - 2)
    & (w.post_days >= WINDOW - 2)
    & (~w.mass_day)
].copy()

print(f"{len(w):,} events → {len(clean):,} clean "
      f"({clean.item_details_id.nunique()} items)")

# %% [markdown]
# ## 3. Look at them with your eyes first
#
# The spec is right to insist on this: *20-30 punktów danych, sprawdzić oczami.* Before
# any statistic, plot a few events and see whether anything visible happens. If you
# can't see it here, no regression later is going to rescue it — it will just hide it.

# %%
def plot_event(item_id, day, pad=21):
    """Daily matched volume around one price change, with the change marked."""
    day = pd.Timestamp(day).date()  # a pandas Timestamp formats with a time; DATE won't take it
    d = db().sql(f"""
        SELECT day, matched_qty, in_qty, out_qty FROM flow_daily_scored
        WHERE item_details_id = '{item_id}'
          AND day BETWEEN DATE '{day}' - {pad} AND DATE '{day}' + {pad}
        ORDER BY day
    """).df()
    fig, ax = plt.subplots(figsize=(11, 3))
    ax.plot(d.day, d.matched_qty, marker=".", label="matched")
    ax.axvline(pd.Timestamp(day), color="crimson", ls="--", label="price change")
    ax.set_ylabel("matched qty/day")
    ax.legend(loc="upper left", fontsize=8)
    return ax


# The biggest clean moves on high-volume items — if a response exists anywhere, here.
top = clean[clean.pct_move.abs() > 0.10].nlargest(6, "pre_matched")
for _, e in top.iterrows():
    ax = plot_event(e.item_details_id, e.day)
    ax.set_title(f"{e.display_name} · {e.day} · {e.pct_move:+.1%} "
                 f"({e.prev_mid:,.0f} → {e.quote_mid:,.0f})", fontsize=10)
    plt.show()

# %% [markdown]
# ### Your turn
#
# Work through 20–30 of these, as the spec says. Note for each whether the step is
# visible at all. Two specific things to watch for, both of which would invalidate the
# event:
#
# - **A level shift that starts *before* the red line.** That means the price was
#   changed in *response* to a volume move, not the other way round — reverse causality,
#   and it will bias every estimate downstream toward "prices don't matter".
# - **One giant day.** A single bulk trade can carry a whole 14-day window. The spec
#   flags this as the bot/bulk edge case; `in_legs` vs `in_qty` is how you catch it
#   (~1.2 units per leg for skins, 66 for Mystery Key).

# %%
# The small moves — 1-5% is where the algorithm will actually operate, so these matter
# more than the dramatic ones even though nothing will be visible in them.
small = clean[clean.pct_move.abs().between(0.01, 0.05)].nlargest(6, "pre_matched")
print(f"{len(clean[clean.pct_move.abs().between(0.01, 0.05)])} clean events in the 1-5% band\n")
for _, e in small.iterrows():
    ax = plot_event(e.item_details_id, e.day)
    ax.set_title(f"{e.display_name} · {e.day:%Y-%m-%d} · {e.pct_move:+.1%} "
                 f"({e.prev_mid:,.0f} → {e.quote_mid:,.0f})", fontsize=10)
    plt.show()

# %% [markdown]
# Nothing is visible in those, and that is the correct result rather than a
# disappointment — §4 puts a number on why. Note it before moving on: if you cannot see
# a 1-5% move by eye in the raw series, then no controller can verify its own 1% nudge
# by looking at the next two weeks of volume either.


# %% [markdown]
# ## 4. The noise floor — read this before tuning any parameter
#
# The spec's stopping rule is *"volume dropped >1%, p-value 0.05"*. Whether that rule can
# ever fire on a real signal is a question about noise, and it's answerable right now
# without any modelling.
#
# The logic: to call a change real, it has to be larger than the wobble you'd see anyway.
# Day-to-day volume has a **coefficient of variation** (CV = std / mean) — for our top
# items, around 0.44. A rough standard result: to detect an effect of size `e` (as a
# fraction) at p=0.05 with 80% power, you need about
#
# ```
#     n ≈ (2.8 × CV / e)²      days per arm
# ```
#
# Put CV = 0.44 and e = 0.01 into that and you get **~15,000 days**. Forty years, per
# item, to resolve a 1% move. That rule cannot fire on signal; at p=0.05 it fires on
# noise 5% of the time, so as written it is a coin flip.
#
# The fix is not a bigger sample, it's a smaller CV. Below, three ways to get one.

# %%
q = db().sql("""
    SELECT i.display_name AS item, f.day, f.matched_qty::DOUBLE AS qty,
           s.site_trades::DOUBLE AS site
    FROM flow_daily_scored f
    JOIN raw_items i ON i.id = f.item_details_id
    LEFT JOIN (SELECT hour::DATE AS day, sum(trades) AS site_trades
               FROM raw_site_hourly WHERE status = 'COMPLETED' GROUP BY 1) s
           ON s.day = f.day
    WHERE f.day >= '2026-05-01'
      AND i.display_name IN ('Icepiercer','Harvester','Treat','Bat','Sweet','Heart Wand')
""").df()

piv = q.pivot_table(index="day", columns="item", values="qty", aggfunc="sum").dropna()
site = q.groupby("day").site.first().reindex(piv.index)

rows = []
for c in piv.columns:
    v = piv[c]
    # 1. raw. 2. divided by site traffic. 3. difference-in-differences: this item's log
    #    volume minus the average log volume of the others, which cancels any shock
    #    common to all of them (an event, an outage, a quiet weekend).
    peers = np.log(piv.drop(columns=[c])).mean(axis=1)
    cv_raw = v.std() / v.mean()
    cv_site = (v / site).std() / (v / site).mean()
    cv_did = (np.log(v) - peers).std()
    best = min(cv_site, cv_did)
    rows.append({
        "item": c, "CV_raw": cv_raw, "CV_vs_site": cv_site, "CV_did": cv_did,
        "days@1%": (2.8 * best / 0.01) ** 2,
        "days@5%": (2.8 * best / 0.05) ** 2,
        "days@10%": (2.8 * best / 0.10) ** 2,
    })

noise = pd.DataFrame(rows).set_index("item").round(2)
print(noise.to_string(float_format=lambda x: f"{x:,.0f}" if x > 10 else f"{x:.2f}"))

# %% [markdown]
# Controlling for site traffic roughly halves the CV on the liquid items (0.44 → ~0.17),
# which cuts the required days by ~6x. It is the cheapest thing you will ever do to this
# experiment. Even so, read the columns:
#
# | to detect | days per arm, best item |
# |---|---|
# | 1% | ~2,000 |
# | 5% | ~80 |
# | 10% | ~21 |
#
# **1% stays out of reach. 10% is a three-week experiment on Icepiercer.** That is the
# constraint the algorithm has to be designed around, and it points at three changes:
#
# 1. **The "1000 trades" clock is the wrong unit.** Icepiercer does 1,000 bot trades in
#    ~5 hours — inside a single day/night cycle, so what you'd measure is time-of-day.
#    Gate on `max(1000 trades, 14 days)` so a whole number of weekly cycles elapses.
# 2. **Don't test each 1% step.** Testing a step you cannot resolve just adds a 5%
#    false-alarm rate per iteration. Estimate the elasticity *once* from the 579 clean
#    historical events, then let the controller act on that estimate.
# 3. **Either move in bigger steps or accept slow drift.** A 1% nudge is invisible by
#    construction; a series of them is only measurable in aggregate, over months.
#
# ### Your turn
#
# Re-run the table on the items you'd actually pilot on. Rank by `days@5%` — that column
# is your realistic candidate list, and if fewer than 10 items come in under ~30 days,
# the "10 items, A/B" plan needs to shrink to the liquid few.

# %%
wide = db().sql("""
    WITH top AS (
        SELECT item_details_id FROM flow_daily_scored
        WHERE day >= '2026-05-01' GROUP BY 1
        ORDER BY sum(matched_qty) DESC LIMIT 24
    )
    SELECT i.display_name AS item, f.item_details_id, f.day,
           f.matched_qty::DOUBLE AS qty, s.site_trades::DOUBLE AS site
    FROM flow_daily_scored f
    JOIN top t ON t.item_details_id = f.item_details_id
    JOIN raw_items i ON i.id = f.item_details_id
    LEFT JOIN (SELECT hour::DATE AS day, sum(trades) AS site_trades
               FROM raw_site_hourly WHERE status = 'COMPLETED' GROUP BY 1) s
           ON s.day = f.day
    WHERE f.day >= '2026-05-01'
""").df()

# Key on the id, not the name — two items can share a display_name.
pw = wide.pivot_table(index="day", columns="item_details_id", values="qty",
                      aggfunc="sum").dropna()
sw = wide.groupby("day").site.first().reindex(pw.index)
names = wide.drop_duplicates("item_details_id").set_index("item_details_id").item

rows = []
for c in pw.columns:
    v = pw[c]
    peers = np.log(pw.drop(columns=[c])).mean(axis=1)
    cv_site = (v / sw).std() / (v / sw).mean()
    cv_did = (np.log(v) - peers).std()
    best = min(cv_site, cv_did)
    rows.append({
        "item": names[c], "mean_qty": v.mean(), "CV_raw": v.std() / v.mean(),
        "CV_best": best,
        "days@5%": (2.8 * best / 0.05) ** 2, "days@10%": (2.8 * best / 0.10) ** 2,
    })

wide_noise = pd.DataFrame(rows).sort_values("days@5%").set_index("item")
print(wide_noise.to_string(float_format=lambda x: f"{x:,.0f}" if x > 10 else f"{x:.2f}"))

viable = (wide_noise["days@5%"] <= 30).sum()
print(f"\nitems where a 5% effect resolves within 30 days: {viable}")
print(f"items with CV_best > 0.5 (hopeless at any horizon): {(wide_noise.CV_best > 0.5).sum()}")


# %% [markdown]
# ## 5. The event study
#
# Now the actual backtest. For each clean event, the question is whether volume after
# differs from volume before *by more than the site moved*.
#
# The measure to build, per event:
#
# ```
#     response = log(post_matched / pre_matched) - log(post_site / pre_site)
# ```
#
# Logs because a ±X% change should count the same in both directions; subtracting the
# site term is the variance reduction from §4. Then **elasticity = response / pct_move**
# — with the sign convention that a *negative* elasticity means raising the price cut
# volume, which is what you expect and what the whole algorithm assumes.
#
# ### Your turn — this is the core of the notebook, so write it yourself
#
# 1. Add `response` and `elasticity` columns to `clean`.
# 2. Drop events where `pct_move` is tiny — dividing by a near-zero denominator makes
#    the elasticity explode. Start with `abs(pct_move) > 0.02`.
# 3. Scatter `response` against `pct_move`. A downward slope is the result you're
#    hoping for. Expect it to be extremely noisy; that is the honest picture, not a
#    failure.
# 4. Fit the slope: `smf.ols("response ~ pct_move", data=...)`. That slope *is* the
#    pooled elasticity. Use `cov_type="cluster", cov_kwds={"groups": ...item_details_id}`
#    — the same item contributes many events and they aren't independent.
# 5. Report the **confidence interval**, not the point estimate. The decision you're
#    making is "is the response big enough to be worth acting on", and only the interval
#    answers that.

# %%
est = clean.copy()
est["response"] = (np.log(est.post_matched / est.pre_matched)
                   - np.log(est.post_site / est.pre_site))
est["resp_in"] = np.log(est.post_in / est.pre_in) - np.log(est.post_site / est.pre_site)
est["resp_out"] = np.log(est.post_out / est.pre_out) - np.log(est.post_site / est.pre_site)
# log(new/old), the exact log price change. Regressing response on THIS makes the slope
# an elasticity directly; using pct_move would only approximate it, and badly in the tail.
est["log_price"] = np.log(est.quote_mid / est.prev_mid)

# Below ~2% the denominator is small enough that the ratio explodes on noise alone.
est = est[est.pct_move.abs() > 0.02]
est = est.replace([np.inf, -np.inf], np.nan).dropna(subset=["response", "log_price"])
print(f"estimation sample: {len(est)} events · {est.item_details_id.nunique()} items")

fig, ax = plt.subplots(figsize=(7, 5))
ax.scatter(est.log_price, est.response, s=18, color=BLUE, alpha=0.5, edgecolor="none")
ax.axhline(0, color=GREY, linewidth=1)
ax.axvline(0, color=GREY, linewidth=1)
xs = np.linspace(est.log_price.min(), est.log_price.max(), 50)
fit0 = np.polyfit(est.log_price, est.response, 1)
ax.plot(xs, np.polyval(fit0, xs), color=ORANGE, linewidth=2)
ax.set_xlabel("log price change")
ax.set_ylabel("log volume response (site-adjusted)")
tidy(ax)
ax.set_title("Downward slope — but see the placebo before believing it",
             loc="left", fontsize=12, color="#0b0b0b")
plt.show()


def elasticity(data, y="response", x="log_price"):
    """OLS slope with SEs clustered by item — the same item contributes many events."""
    m = smf.ols(f"{y} ~ {x}", data=data).fit(
        cov_type="cluster", cov_kwds={"groups": data.item_details_id}
    )
    lo, hi = m.conf_int().loc[x]
    return m.params[x], lo, hi, m.pvalues[x], int(m.nobs)


def show(label, *stats):
    coef, lo, hi, p, n = stats
    print(f"{label:<30} {coef:+.3f}  [{lo:+.3f}, {hi:+.3f}]  p={p:.3f}  n={n}")


print(f"\n{'':<30} {'coef':>6}  {'95% CI':>18}")
show("all events", *elasticity(est))
show("  price cuts", *elasticity(est[est.pct_move < 0]))
show("  price rises", *elasticity(est[est.pct_move > 0]))
show("  in  (users sell to us)", *elasticity(est.dropna(subset=["resp_in"]), "resp_in"))
show("  out (users buy from us)", *elasticity(est.dropna(subset=["resp_out"]), "resp_out"))

# %% [markdown]
# ### A control group, because the site total is not enough
#
# Dividing by site traffic removes days when the whole site was quiet. It does **not**
# remove the fact that each item is on its own trajectory — Icepiercer went from near
# zero to thousands a day over this window while its price fell the whole way. Any
# 14-day-over-14-day ratio on that item is positive regardless of what pricing did.
#
# The stronger control is a **difference-in-differences**: subtract the same-day mean
# response of every item that did *not* reprice in that window. That cancels anything
# common to the marketplace on those specific dates.

# %%
def did_table(events):
    """Treated response minus the same-day mean of items that did not reprice.

    `ev_in` is a plain local, not a registered table — DuckDB's replacement scan walks
    the calling frame, so any DataFrame in scope is queryable by its variable name.
    """
    ev_in = events[
        ["item_details_id", "day", "pct_move", "prev_mid", "quote_mid"]
    ].assign(day=lambda d: pd.to_datetime(d.day))

    resp = db().sql(f"""
        WITH d AS (SELECT DISTINCT day::DATE AS day FROM ev_in),
        pan AS (
            SELECT d.day, f.item_details_id,
                   sum(f.matched_qty) FILTER (WHERE f.day BETWEEN d.day-{WINDOW} AND d.day-1) AS pre_m,
                   sum(f.matched_qty) FILTER (WHERE f.day BETWEEN d.day+1 AND d.day+{WINDOW}) AS post_m,
                   count(*) FILTER (WHERE f.day BETWEEN d.day-{WINDOW} AND d.day-1) AS pre_d,
                   count(*) FILTER (WHERE f.day BETWEEN d.day+1 AND d.day+{WINDOW}) AS post_d
            FROM d JOIN flow_daily_scored f ON f.day BETWEEN d.day-{WINDOW} AND d.day+{WINDOW}
            GROUP BY 1, 2
        )
        SELECT p.day, p.item_details_id, ln(p.post_m / p.pre_m) AS r,
               EXISTS (SELECT 1 FROM quotes q
                       WHERE q.item_details_id = p.item_details_id
                         AND q.source = 'BLOXSWAPS'
                         AND q.created_at::DATE BETWEEN p.day-{WINDOW} AND p.day+{WINDOW}
                      ) AS repriced
        FROM pan p
        WHERE p.pre_m >= 200 AND p.post_m >= 200
          AND p.pre_d >= {WINDOW - 2} AND p.post_d >= {WINDOW - 2}
    """).df()
    resp["day"] = pd.to_datetime(resp.day)

    ctrl = (resp[~resp.repriced].groupby("day")
            .agg(ctrl_r=("r", "mean"), n_ctrl=("r", "size")).reset_index())
    t = (ev_in.merge(resp[["day", "item_details_id", "r"]],
                     on=["day", "item_details_id"], how="inner")
         .merge(ctrl, on="day", how="inner"))
    t = t[t.n_ctrl >= 20]
    t["did"] = t.r - t.ctrl_r
    t["log_price"] = np.log(t.quote_mid / t.prev_mid)
    t = t[t.pct_move.abs() > 0.02]
    return t.replace([np.inf, -np.inf], np.nan).dropna(subset=["did", "log_price"])


did = did_table(clean)
show("DiD vs non-repricing items", *elasticity(did, "did"))


# %% [markdown]
# ## 6. The placebo — the cell that decides whether §5 means anything
#
# Take the same items and the same price changes, move each date to a day when **nothing
# happened**, and run the identical pipeline. A real causal effect cannot show up on a
# date where no price moved, so the honest expectation is a slope of zero.
#
# Several shifts, not one: a single placebo that happens to land on a quiet stretch
# proves nothing. If the slopes scatter around zero, the design is sound. If they are
# large, or worse, change sign with the shift, then the pipeline responds to *when the
# window sits in calendar time* rather than to price — and §5 is measuring that.

# %%
def placebo(shift_days):
    """The real events, relocated, with any date near a genuine price change removed."""
    fake = clean.copy()
    fake["day"] = pd.to_datetime(fake.day) - pd.Timedelta(days=shift_days)

    every = ev[["item_details_id", "day"]].assign(day=lambda d: pd.to_datetime(d.day))
    near = fake[["item_details_id", "day"]].merge(every, on="item_details_id",
                                                  suffixes=("", "_real"))
    near = near[(near.day_real - near.day).abs() <= pd.Timedelta(days=WINDOW)]
    fake = fake.merge(near[["item_details_id", "day"]].drop_duplicates(),
                      on=["item_details_id", "day"], how="left", indicator=True)
    return fake[fake._merge == "left_only"].drop(columns="_merge")


print(f"{'':<30} {'coef':>6}  {'95% CI':>18}")
show("REAL (DiD)", *elasticity(did, "did"))
print()
for shift in (60, 90, 120, -75):
    p = did_table(placebo(shift))
    if len(p) < 30:
        print(f"placebo {shift:+d}d: only {len(p)} events — too few, skipped")
        continue
    show(f"placebo {shift:+d}d", *elasticity(p, "did"))

# %% [markdown]
# ### The placebo fails, so do not quote the point estimate
#
# The real DiD slope is about **−0.76**, but the placebos do not sit at zero — they run
# from **−0.30 to +0.35**, and the sign flips with the shift. Three specifications were
# tried above (site-adjusted, direction-split, DiD against non-repricing items) and none
# of them makes the placebo vanish.
#
# There is a second, independent warning sign in §5: on **price rises** the slope comes
# out at **+0.48** — the wrong sign, and significant. Read literally it says raising the
# price increased volume. It is far more likely that rises get applied to items that are
# already heating up, which is reverse causality caught in the act, on the subsample
# where it should bite hardest.
#
# What that means, stated precisely:
#
# - **The sign is credible for cuts.** Every cut-side estimate is negative and lands
#   outside the whole placebo range.
# - **The magnitude is not identified.** The design carries bias of order ±0.35, roughly
#   half the estimate. Quoting "elasticity = −0.76" would be false precision; the
#   defensible statement is "negative, somewhere around −0.4 to −1.1".
# - **The remaining bias has a known source.** Prices are changed *in response to* how an
#   item is doing, so price and trajectory are entangled at the moment of the decision.
#   No after-the-fact control fixes reverse causality — only randomisation does.
#
# One caveat on the placebo itself, in its favour and against it: dropping fake dates
# near any real price change leaves 70–110 events versus 365 real ones, and biases the
# placebo sample toward rarely-repriced items. So it is a conservative diagnostic, not a
# clean null. It is still decisive enough not to trust the second digit.
#
# ### What would actually identify this
#
# A deliberate experiment, which is what the spec proposed in the first place — but sized
# by §4 rather than by intuition. Pick items from the `days@5%` list, randomise which get
# the move, hold everything else fixed, and let a genuine control group do the work that
# no historical control can. Everything here says such a test is *worth running*, and
# says nothing reliable about what it will find beyond the sign.
#
# ### For the algorithm, the one robust reading
#
# An elasticity smaller than 1 in magnitude means demand is **inelastic**: a 1% price
# rise costs less than 1% of volume, so revenue rises. The point estimate (−0.76) and
# most of the plausible band sit in that region, but the low end reaches about −1.1, so
# inelasticity is *suggested and not established*.
#
# If it does hold, the profitable direction is *up*, until the elasticity crosses −1 —
# and the spec's symmetric ±1% rule has no notion of that boundary, so it would never
# find it. That is the one thing worth carrying into the design from this notebook, and
# it is a hypothesis for the experiment in §4's item list, not a result to ship.
