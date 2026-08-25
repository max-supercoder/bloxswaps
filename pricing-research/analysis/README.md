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

## Which layer do I edit?

Data reaches a chart through four layers. Start at the bottom; push something down a
layer only when a second place needs it.

| layer | file | edit it when | cost to redo |
|---|---|---|---|
| prod export | `../export/sql/*.sql` | a column isn't in the export **at all** | VPN, slow, touches prod |
| derived DB | `../export/load.sql` | every notebook wants the same new column | seconds, local, no prod |
| loader | `panel.py` | 2+ notebooks want the same table | instant, then `reload()` |
| notebook | the cell you're in | one-off, exploratory | instant |

Two rules that save the most time. Check `DATA.md` before touching the top row — the
column usually already exists. And prefer the derived tables (`flow_daily_scored`,
`quotes`, `stock`) over the `raw_*` ones: the raw tables are long-format and unfiltered,
so using them means re-deriving a pivot and a `completed` filter that `load.sql` already
did, and every notebook that forgets the filter reports phantom volume.

## Autocompletion

VS Code has it out of the box — Pylance reads `panel.py` directly, and Claude Code is in
the same window. Nothing to install.

For the *data's* shape — which columns a table has — `schema.py` is generated from the
database so the editor knows it without a kernel:

```python
from schema import flow_daily_scored as F

F.matched_qty                    # -> "matched_qty", completes as you type, type on hover
db().sql(f"SELECT {F.matched_qty} FROM {F.__tablename__}")
```

Regenerate it whenever `load.sql` changes the schema:

```bash
uv run python gen_schema.py
```

With a kernel already running, `cols()` is the quicker path and is never stale:
`cols()` lists every table with its row count, `cols("stock")` lists one table's columns.

What none of this can do is make `df.matched_qty` complete in the editor — pandas
DataFrames carry no static column types, so attribute completion on a DataFrame only
works against a live kernel. That is a pandas limitation, not a setup problem.

For the browser UI, `uv sync --group ide` adds a language server so `panel.` completes and
`daily_panel(` shows its signature without a running kernel:

```bash
uv sync --group ide
uv run jupyter lab
```

Completions fire as you type. Both settings that turn that on are user-level, not part of
this repo, so a fresh machine needs them again:
`~/.jupyter/lab/user-settings/@jupyterlab/completer-extension/manager.jupyterlab-settings`
(`autoCompletion`) and `.../@jupyter-lsp/jupyterlab-lsp/completion.jupyterlab-settings`
(`continuousHinting`).

## Files

| | |
|---|---|
| `panel.py` | Loaders. `daily_panel()` is the modelling table; `coverage()` first, every time |
| `schema.py` | Generated column names for every table, so the editor completes them. `gen_schema.py` rebuilds it |
| `00-price-variation.py` | Go/no-go: does the price move, does the spread move, is the fair-value anchor real, how much stock history exists |
| `01-explore.py` | Flow distributions, the objective, censoring, and a benchmark regression |
| `02-price-events.py` | The backtest. 9,545 historical price moves, 357 clean ones, the noise floor, and the placebo that says not to trust the elasticity |
| `03-stock-trigger.py` | Hand-written, cells empty by design: the spec's stock trigger built step by step |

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

## Three traps

**Gross flow is the wrong target.** `in + out` is maximised by a lopsided item that fills
to the cap and stops trading — the failure mode the skew exists to prevent. Score on
`matched_qty`.

**The benchmark regression is not a result.** `01-explore.py` §6 fits `spread` with
`coef 0.22, z 4.2`, but has no item fixed effects, so it mostly reports that admins widen
spreads on items that already trade heavily. Add item FE before believing it; the ordered
next steps are at the bottom of that file.

**A 1% volume change is not measurable.** `02-price-events.py` §4: daily volume has a
CV around 0.44, so resolving a 1% effect takes ~15,000 item-days. Controlling for
site-wide traffic roughly halves the CV — the cheapest variance reduction available —
and even then 1% needs ~2,000 days while 10% needs ~21. Any stopping rule written
against a 1% threshold fires on noise, not signal.
