#!/usr/bin/env bash
# Export the pricing-research dataset from prod. Read-only, streaming, gzipped.
#
#   ./export.sh check      # what you are about to scan — run this first
#   ./export.sh smalls     # reference tables only, seconds, no scans. Start here.
#   ./export.sh stage1     # smalls + the three full-history aggregates
#   ./export.sh legs      # retry just the long legs scan after an interruption
#   ./export.sh stage2     # per-item panels; needs data/population.txt
#
# Connection comes from export/.env — see the credentials block below. Point it at a
# READ REPLICA if one ever exists; stage1 seq-scans 19GB of trade_item and 3.7GB of
# trade, and a replica removes the question entirely.
#
# Why COPY (...) TO STDOUT and not \copy: psql backslash commands must fit on one
# line, and these queries do not. COPY TO STDOUT is plain SQL, streams server-side
# with no client-side buffering, and redirects straight into gzip.
#
# Everything runs in autocommit as separate statements — never wrap this in a
# transaction. A long-lived snapshot holds back vacuum on a 19GB table, and (the
# thing that cost a previous session a run) SET LOCAL outside a transaction block
# silently does nothing.

set -euo pipefail

cd "$(dirname "$0")"
DATA=data
mkdir -p "$DATA"

MODE=${1:-}
case "$MODE" in
  check|smalls|stage1|legs|stage2) ;;
  *) sed -n '2,8p' "$0" | sed 's/^# \?//'; exit 1 ;;
esac

# Credentials come from export/.env, which the root .gitignore already covers. Keeping
# them in a file rather than an inline env var keeps the master password out of shell
# history, out of `ps`, and out of anything that records a terminal session.
#
#   printf "PRICING_DB_URL='%s'\n" 'postgresql://postgres:PASS@HOST:5432/bloxswaps?sslmode=require' > .env
#   chmod 600 .env
#
# If the password contains URL-special characters (# ? % are the ones that bite), skip
# the URL and use libpq's own variables instead — no percent-encoding to get wrong:
#
#   PGHOST=... PGPORT=5432 PGDATABASE=bloxswaps PGUSER=postgres PGPASSWORD=... PGSSLMODE=require
# Only when nothing is already configured, so an explicit env var on the command line
# still wins. Sourcing unconditionally would silently redirect a deliberate
# `PRICING_DB_URL=<somewhere else> ./export.sh` back at prod.
if [[ -f .env && -z ${PRICING_DB_URL:-} && -z ${PGHOST:-} ]]; then
  set -a; . ./.env; set +a
fi

# Prisma's URLs carry pool parameters libpq has never heard of, and libpq rejects an
# unknown URI parameter outright ("invalid URI query parameter") rather than ignoring
# it. Every DATABASE_URL in this repo has at least ?schema=public, so a copied URL
# fails on the first connection until these come off.
strip_prisma_params() {
  local url=$1 p
  for p in schema connection_limit pool_timeout pgbouncer socket_timeout statement_cache_size; do
    url=$(sed -E "s/([?&])${p}=[^&]*&?/\1/g" <<<"$url")
  done
  sed -E 's/\?&/?/; s/&&+/\&/g; s/[?&]+$//' <<<"$url"
}

CONN=()
if [[ -n ${PRICING_DB_URL:-} ]]; then
  CONN=("$(strip_prisma_params "$PRICING_DB_URL")")
elif [[ -z ${PGHOST:-} ]]; then
  echo "no connection configured — put PRICING_DB_URL (or the PG* vars) in export/.env, see README" >&2
  exit 1
fi

# Belt and braces alongside the SET lines in each .sql: a typo cannot write anything.
# The server enforces this — an UPDATE or CREATE under it fails with "cannot execute
# ... in a read-only transaction" rather than being quietly skipped.
#
# tcp_keepalives_* are set on the SERVER side of this connection so an abandoned
# backend notices and exits on its own. Without them a killed client leaves the
# backend blocked in ClientWrite on a half-open socket — pg_cancel_backend cannot
# touch it, because a blocking socket write never reaches an interrupt check point,
# and the OS default only gives up after two hours.
export PGOPTIONS='-c default_transaction_read_only=on -c tcp_keepalives_idle=60 -c tcp_keepalives_interval=10 -c tcp_keepalives_count=6'

# Fail fast instead of hanging forever when the VPN is down — the failure mode looks
# identical to a wrong host, and both are indistinguishable from a slow connect.
export PGCONNECT_TIMEOUT=${PGCONNECT_TIMEOUT:-10}

# Optional cap on transfer rate, MB/s. Reaches the server through TCP backpressure, so
# it paces the scan itself and not just this end. Recommended for stage1:
#   THROTTLE_MBPS=20 ./export.sh stage1
THROTTLE=(cat)
[[ -n ${THROTTLE_MBPS:-} ]] && THROTTLE=(python3 ./throttle.py "$THROTTLE_MBPS")

# Stage-2 lookbacks. Worth tuning here and NOT in stage 1: with an item filter,
# created_at is the third column of the covering index and a date bound is a real
# range seek. Stage 1 has no item predicate and no index leads with created_at, so a
# cutoff there reads all 19GB anyway and only shrinks the output file.
PANEL_DAYS=${PANEL_DAYS:-180}
RAW_DAYS=${RAW_DAYS:-90}

SMALL_TABLES=(price item_details item_stock_snapshot stat_snapshot setting item_group item_group_member bot)

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

# Provenance. Without it, data/ is a pile of .gz with no record of which database each
# file came from, and a stale file from a local test sits next to prod data looking
# identical. The host is parsed out of the connection with credentials stripped.
DBHOST=$(sed -E 's#^.*@##; s#[:/?].*$##' <<<"${PRICING_DB_URL:-${PGHOST:-unknown}}")
MANIFEST=$DATA/MANIFEST.tsv
[[ -f $MANIFEST ]] || printf 'finished_at\tdb_host\tfile\tbytes\tseconds\n' > "$MANIFEST"

# An empty output is never valid here — every query returns at least a header line — so
# treat it as the failure it is rather than letting it load as an empty table later.
record() {
  local out=$1 secs=$2 bytes
  bytes=$(stat -c%s "$DATA/$out")
  if (( bytes == 0 )); then
    rm -f "$DATA/$out"
    echo "  FAILED: $out came back empty, removed so it cannot be loaded as real data" >&2
    return 1
  fi
  printf '%s\t%s\t%s\t%s\t%s\n' "$(date -u +%FT%TZ)" "$DBHOST" "$out" "$bytes" "$secs" >> "$MANIFEST"
  printf '    %ss, %s\n' "$secs" "$(du -h "$DATA/$out" | cut -f1)"
}

run_sql() {
  local file=$1 out=$2; shift 2
  log "$file -> $DATA/$out"
  local start=$SECONDS
  psql "${CONN[@]}" -X -q -v ON_ERROR_STOP=1 "$@" -f "sql/$file" | "${THROTTLE[@]}" | gzip > "$DATA/$out"
  record "$out" "$((SECONDS - start))"
}

case "$MODE" in

check)
  log 'Sizes and estimated row counts'
  psql "${CONN[@]}" -X -c "
    SELECT relname AS table,
           pg_size_pretty(pg_total_relation_size(c.oid)) AS total,
           pg_size_pretty(pg_relation_size(c.oid))       AS heap,
           to_char(reltuples, 'FM999,999,999')           AS est_rows
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC;"
  log 'Replica check — f = primary (writable), t = replica'
  psql "${CONN[@]}" -X -tAc 'SELECT pg_is_in_recovery();'
  ;;

smalls|stage1)
  log 'Reference tables'
  for t in "${SMALL_TABLES[@]}"; do
    printf '    %-22s' "$t"
    start=$SECONDS
    psql "${CONN[@]}" -X -q -v ON_ERROR_STOP=1 \
      -c "SET statement_timeout = '600s'; COPY public.\"$t\" TO STDOUT WITH (FORMAT csv, HEADER);" \
      | "${THROTTLE[@]}" | gzip > "$DATA/$t.csv.gz"
    record "$t.csv.gz" "$((SECONDS - start))"
  done

  # `smalls` stops here. price is 6.2MB and settles the go/no-go question for the whole
  # modelling effort — whether our quotes ever moved independently of the anchor — so
  # it is worth having before committing to the scans below.
  [[ $MODE == smalls ]] && { log 'smalls done — run load-smalls.sql, then 00-price-variation.py'; exit 0; }

  run_sql 03-users-daily.sql          users-daily.csv.gz
  run_sql 02-site-activity-hourly.sql site-activity-hourly.csv.gz
  ;&                                  # fall through to legs — the long one, last

# Resume point. The reference tables and the two small aggregates finish in a couple of
# minutes; the legs scan takes far longer, so an interruption should not mean redoing
# everything. Run this alone to retry just the expensive query.
legs)
  run_sql 01-legs-daily-all.sql legs-daily-all.csv.gz
  log 'done — now pick the population (see README) into data/population.txt'
  ;;

stage2)
  [[ -f $DATA/population.txt ]] || { echo "missing $DATA/population.txt — see README" >&2; exit 1; }
  ITEMS=$(grep -v '^\s*\(#\|$\)' "$DATA/population.txt" | paste -sd, -)
  RAW_ITEMS=$(grep -v '^\s*\(#\|$\)' "$DATA/population.txt" | head -15 | paste -sd, -)
  echo "population: $(tr ',' '\n' <<<"$ITEMS" | wc -l) items, raw sample: $(tr ',' '\n' <<<"$RAW_ITEMS" | wc -l)"

  run_sql 05-legs-hourly-population.sql legs-hourly-population.csv.gz -v item_ids="$ITEMS"     -v days="$PANEL_DAYS"
  run_sql 06-legs-raw-sample.sql        legs-raw-sample.csv.gz        -v item_ids="$RAW_ITEMS" -v days="$RAW_DAYS"
  ;;

esac
