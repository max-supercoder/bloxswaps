# Pricing research — data export

Pulls the dataset for the dynamic-pricing analysis out of prod once, into local files,
so every iteration after that costs nothing and touches nothing.

Two stages, because the item population is chosen *from* the first stage's output.
The expensive full-table scan happens once and covers every item and the whole
history, so re-picking the population never means going back to prod.

---

## Setup

The prod DB is `publicly_accessible = false` on private subnets
(`infrastructure/modules/database/main.tf:89`), so everything below needs the OpenVPN
connection up first — the same one DBeaver already uses. Cert generation is in
`infrastructure/modules/vpn/README.md`.

Fixed by Terraform: database `bloxswaps`, user `postgres`, port `5432`
(`modules/database/variables.tf:29,41`).

The password is **RDS-managed** (`manage_master_user_password = true`,
`main.tf:87`) — it lives in AWS Secrets Manager and was never typed by a human, so
it is not in `.env` or any tfvars file:

```bash
cd infrastructure/environments/production
HOST=$(terraform output -raw db_address)
ARN=$(terraform output -raw db_secret_arn)
PASS=$(aws secretsmanager get-secret-value --secret-id "$ARN" \
        --query SecretString --output text | jq -r .password)

printf "PRICING_DB_URL='%s'\n" \
  "postgresql://postgres:${PASS}@${HOST}:5432/bloxswaps?sslmode=require" > export/.env
chmod 600 export/.env
```

`export.sh` reads `export/.env` if it exists. Keep the credentials there rather than in
an inline env var — a file keeps the master password out of shell history, out of `ps`,
and out of anything that records a terminal session.

If the password contains `#`, `?` or `%`, the URL form needs percent-encoding and is
easy to get wrong. Use libpq's own variables in `.env` instead and omit the URL entirely:

```
PGHOST=...
PGPORT=5432
PGDATABASE=bloxswaps
PGUSER=postgres
PGPASSWORD=...
PGSSLMODE=require
```

If you'd rather not touch Terraform state, the host is visible in the DBeaver
connection you already have (Edit Connection → Main), and the secret can be read
straight from the console: Secrets Manager → `rds!db-…` → Retrieve secret value.

```bash
curl https://install.duckdb.org | sh     # duckdb isn't installed yet
```

---

## Run order

```bash
cd pricing-research/export

./export.sh check      # sizes + row estimates + primary/replica. Read this first.

# Start here, not at stage 1. Reference tables only, seconds, no scans.
./export.sh smalls
duckdb pricing.duckdb -f load-smalls.sql
cd ../analysis && python 00-price-variation.py     # or open it as a notebook

./export.sh stage1     # the trade_item scan. Run off-peak.
./export.sh legs       # if stage1 is interrupted, retries just the long query

duckdb pricing.duckdb -f load.sql
duckdb pricing.duckdb -c "COPY (SELECT item_details_id FROM population) TO 'data/population.txt' (HEADER false)"

./export.sh stage2                    # minutes — index-only scans
duckdb pricing.duckdb -f load-stage2.sql
```

Stage-2 lookbacks default to 180 days for the hourly panel and 90 for the raw legs.
Override per run: `PANEL_DAYS=365 RAW_DAYS=180 ./export.sh stage2`.

Then in Python — see [`../analysis/`](../analysis/):

```bash
cd ../analysis && pip install -e .        # or: uv sync
python -c "from panel import coverage; print(coverage())"
```

Off-peak is roughly **20:30–01:45 US Eastern** — the window the July capture showed as
low-activity.

`smalls` first is not just caution. `price` is 6.2MB and settles whether our quotes ever
moved independently of the anchor, which is the premise the entire modelling effort rests
on. If they didn't, no scan changes that — and the answer becomes a live randomised test
rather than a model. Ten minutes here can save the rest.

---

## What comes out

| File | Grain | Notes |
|---|---|---|
| `legs-daily-all.csv.gz` | item × day × side × completed | Every item, all time. The only 19GB scan. |
| `site-activity-hourly.csv.gz` | hour × status | Site-wide control variable |
| `users-daily.csv.gz` | day | Signups. Aggregate only — no user rows |
| `price.csv.gz` | price row | Exact quote history. The identification audit |
| `item_stock_snapshot.csv.gz` | change event | Real stock. **~1 day of coverage only** |
| `item_details`, `stat_snapshot`, `setting`, `item_group*`, `bot` | whole table | Reference |
| `legs-hourly-population.csv.gz` | item × hour × side × completed | Stage 2. The modelling panel |
| `legs-raw-sample.csv.gz` | individual leg | Stage 2. Markout, inter-arrival times |

`user_inventory` (12G), `affiliate_trade`, `site_balance_transaction`,
`inventory_request`, `passphrase` and `bot_cookie` are deliberately not exported. No
personal data leaves prod — user counts only, no ids, no usernames. This dataset ends
up on a laptop and in front of a third party, so keep it that way.

---

## Knowing what your data is

`data/MANIFEST.tsv` records every file written: UTC timestamp, the database host it came
from, byte size, and how long the query took. Without it a `data/` directory is a pile of
`.gz` with no provenance, and a leftover file from a local test sits next to production
data looking identical. Check the `db_host` column before trusting anything.

An empty output is never valid — every query returns at least a header row — so a
zero-byte result is deleted and the run aborts rather than leaving a file that would
later load as an empty table and silently produce an empty panel.

Long runs should be detached (`nohup ./export.sh legs &`) or given a generous timeout.
Killing the client mid-query does **not** stop the server: the backend blocks in
`ClientWrite` against a half-open socket, where `pg_cancel_backend` cannot reach it,
because a blocking socket write never hits an interrupt check point. The connection now
sets `tcp_keepalives_idle=60` so an abandoned backend gives up in about two minutes
instead of the OS default of two hours. To clear one by hand:

```sql
-- Confirm it is YOURS first. The API connects as `postgres` too, so the username
-- proves nothing; the client address does. The API also never issues COPY — it is
-- Prisma, so every one of its statements is SELECT "public"."...".
SELECT pid, client_addr, client_addr = inet_client_addr() AS is_my_machine, leader_pid
FROM pg_stat_activity WHERE query LIKE 'COPY%' AND pid <> pg_backend_pid();

SELECT pg_terminate_backend(<pid>);   -- cancel_backend cannot interrupt ClientWrite
```

Rows with a `leader_pid` are parallel workers owned by that leader, not separate
connections — terminate the leader and they go with it.

---

## Prod safety

- **There is no read replica.** `multi_az = false` and no `replicate_source_db` anywhere
  in `infrastructure/` — stage 1 hits the primary that serves live traffic. `check`
  reports `pg_is_in_recovery() = f` to confirm. If that matters, an RDS read replica is
  one console action and a few dollars for a day; delete it after.
- **Budget ~3-5 minutes of saturated I/O, not hours.** Storage is gp3 with no
  provisioned IOPS or throughput (`main.tf:83-85`), so the baseline is 125 MB/s: 19GB of
  `trade_item` plus 3.7GB of `trade` is ~3 minutes of reading at full tilt. The cost is
  that those minutes are taken from live traffic on a 2-vCPU `db.r7g.large`. Short and
  bounded — but a real reason to run off-peak rather than mid-afternoon.
- **Read-only enforced twice** — `PGOPTIONS=-c default_transaction_read_only=on` on the
  connection, plus `SET default_transaction_read_only = on` in each `.sql` so the files
  are equally safe pasted into DBeaver.
- **`SET statement_timeout` is its own statement, first.** The client runs in autocommit:
  a `BEGIN … COMMIT` wrapper is silently dropped and `SET LOCAL` outside a transaction
  does nothing. This cost a previous session a run.
- **Never wrapped in one transaction.** A long-lived snapshot holds back vacuum on a
  19GB table. Each query stands alone.
- **`COPY … TO STDOUT`, not `\copy`** — psql backslash commands must fit on one line and
  these queries don't. It also streams server-side with no client buffering, straight
  into gzip.
- **Big scans don't poison prod's cache.** Postgres uses a bulk-read ring buffer for
  seq scans of large tables, so `shared_buffers` keeps its working set. The real cost is
  I/O bandwidth — on RDS, watch burst balance rather than cache hit rate.
- **Stage 2 is nearly free.** `item_details_id` leads the covering index
  `[item_details_id, completed, created_at, trade_role, quantity]`, so a filtered query
  is an index-only scan that never touches the heap. That's why README 05 ran in 1–3s
  while the unfiltered 01/04 took 10–40s.
- These queries take no locks that block writers.

If a query needs to be killed:

```sql
SELECT pid, now() - query_start AS runtime, left(query, 60)
FROM pg_stat_activity WHERE state = 'active' AND query LIKE 'COPY%';
SELECT pg_cancel_backend(<pid>);          -- pg_terminate_backend only if that fails
```

---

## Using DBeaver instead

Every `.sql` file is self-contained and safe to paste — the read-only and timeout lines
are in each one. Change `COPY (…) TO STDOUT WITH (FORMAT csv, HEADER)` to just the inner
`SELECT` and use DBeaver's CSV export.

Two caveats: raise the fetch size (Preferences → Editors → Data Editor) or a
million-row result crawls through the JVM, and DBeaver holds the result set open for the
whole export, which keeps a connection and a snapshot alive longer than `COPY` does.
For the three stage-1 queries, prefer the script.

---

## Known gaps this export cannot fill

- **Stock history is ~1 day.** `item_stock_snapshot` reached prod with the
  2026-08-14 08:49 UTC API deploy. Anything stock-conditional is under-powered until
  this accumulates. Nothing recovers it retroactively.
- **Refused demand writes nothing.** The cart rejects overstocked sells client-side
  before a `Trade` row exists, so cap-blocked demand leaves no trace. Cancelled trades
  (`in_qty_attempted` − `in_qty`) are a partial proxy and the best available.
- **`stock_limit` has no history before the snapshot table.** The denormalised column on
  each snapshot row fixes this going forward; earlier changes are only datable
  indirectly, as in README 02.
- **`setting` keeps no history** — only `updated_at`. The `price.spread` history has to
  come from realised spreads in the `price` table (`quotes.realised_spread` in
  `load.sql`).
