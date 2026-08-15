# Pricing analysis

Reads the local `pricing.duckdb` built by `../export`. Nothing here touches prod.

```bash
uv sync                 # first time — creates .venv from pyproject.toml + uv.lock
uv run jupyter lab      # then right-click a .py file -> Open With -> Notebook
```

VS Code works too: open any `.py` file and press `Shift+Enter`. Select the interpreter
`.venv/bin/python`, or the registered kernel "BloxSwaps Pricing".

The files are plain Python with `# %%` cell markers rather than `.ipynb`. Jupytext opens
them as notebooks in either editor, so you get the notebook UI while the files still diff
like source and no output blobs land in git.

## Files

| | |
|---|---|
| `panel.py` | Loaders. `daily_panel()` is the modelling table; `coverage()` first, every time |
| `00-price-variation.py` | Go/no-go: does the price move, does the spread move, is the fair-value anchor real, how much stock history exists |
| `01-explore.py` | Flow distributions, the objective, censoring, and a benchmark regression |

## After rebuilding the database

`load.sql` deletes and recreates the file, and `db()` caches its connection, so a running
kernel keeps reading the old unlinked inode and fails with a `KeyError` on a column that
plainly exists on disk.

```python
from panel import reload
reload()
```

## Reading the columns

Everything is measured against `quote_mid` = (buy + sell) / 2, never `market_price`.
The admin path writes all three price fields independently, and the scraper skips an item
permanently once `manual_price` is set — so `market_price` is abandoned rather than
merely stale, on most of the catalog.

| column | meaning |
|---|---|
| `quote_mid` | What users actually transact against. The honest fair value |
| `spread` | `(sell - buy) / quote_mid`. Admin-set, moved 15% → 5%. **The lever worth modelling** |
| `market_price_gap` | How far the quotes have drifted from `market_price`. A divergence measure, never a treatment |
| `anchor_is_live` | Whether `market_price` still describes these quotes at all |
| `matched_qty` | `min(in, out)` — a round trip only pays when both sides happen |
| `outflow_censored` | Nothing was available to sell. Observed flow is not demand on these rows |
| `inflow_censored` | The stock cap refused the user's sell |

## Two traps

**Gross flow is the wrong target.** `in + out` is maximised by a lopsided item that fills
to the cap and stops trading — the failure mode the skew exists to prevent. Score on
`matched_qty`.

**The benchmark regression is not a result.** `01-explore.py` §6 fits `spread` with
`coef 0.22, z 4.2`, but has no item fixed effects, so it mostly reports that admins widen
spreads on items that already trade heavily. Add item FE before believing it; the ordered
next steps are at the bottom of that file.
