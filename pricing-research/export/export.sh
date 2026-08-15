#!/usr/bin/env bash
# Export the pricing-research dataset from prod. Read-only, streaming, gzipped.
#
#   ./export.sh check      # what you are about to scan — run this first
#   ./export.sh smalls     # reference tables only, seconds, no scans. Start here.
#   ./export.sh stage1     # smalls + the three full-history aggregates
#   ./export.sh stage2     # per-item panels; needs data/population.txt
#
# Connection comes from PRICING_DB_URL. Point it at a READ REPLICA if one exists —
# stage1 seq-scans 19GB of trade_item and 3.7GB of trade, and a replica removes the
# question entirely.
#
#   export PRICING_DB_URL='postgresql://user:pass@host:5432/bloxswaps?sslmode=require'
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
  check|smalls|stage1|stage2) ;;
  *) sed -n '2,8p' "$0" | sed 's/^# \?//'; exit 1 ;;
esac

: "${PRICING_DB_URL:?set PRICING_DB_URL to the prod (ideally replica) connection string}"

# Belt and braces alongside the SET lines in each .sql: a typo cannot write anything.
export PGOPTIONS='-c default_transaction_read_only=on'

# Stage-2 lookbacks. Worth tuning here and NOT in stage 1: with an item filter,
# created_at is the third column of the covering index and a date bound is a real
# range seek. Stage 1 has no item predicate and no index leads with created_at, so a
# cutoff there reads all 19GB anyway and only shrinks the output file.
PANEL_DAYS=${PANEL_DAYS:-180}
RAW_DAYS=${RAW_DAYS:-90}

SMALL_TABLES=(price item_details item_stock_snapshot stat_snapshot setting item_group item_group_member bot)

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

run_sql() {
  local file=$1 out=$2; shift 2
  log "$file -> $DATA/$out"
  local start=$SECONDS
  psql "$PRICING_DB_URL" -X -q -v ON_ERROR_STOP=1 "$@" -f "sql/$file" | gzip > "$DATA/$out"
  printf '    %ss, %s\n' "$((SECONDS - start))" "$(du -h "$DATA/$out" | cut -f1)"
}

case "$MODE" in

check)
  log 'Sizes and estimated row counts'
  psql "$PRICING_DB_URL" -X -c "
    SELECT relname AS table,
           pg_size_pretty(pg_total_relation_size(c.oid)) AS total,
           pg_size_pretty(pg_relation_size(c.oid))       AS heap,
           to_char(reltuples, 'FM999,999,999')           AS est_rows
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC;"
  log 'Replica check — f = primary (writable), t = replica'
  psql "$PRICING_DB_URL" -X -tAc 'SELECT pg_is_in_recovery();'
  ;;

smalls|stage1)
  log 'Reference tables'
  for t in "${SMALL_TABLES[@]}"; do
    printf '    %-22s' "$t"
    psql "$PRICING_DB_URL" -X -q -v ON_ERROR_STOP=1 \
      -c "SET statement_timeout = '600s'; COPY public.\"$t\" TO STDOUT WITH (FORMAT csv, HEADER);" \
      | gzip > "$DATA/$t.csv.gz"
    du -h "$DATA/$t.csv.gz" | cut -f1
  done

  # `smalls` stops here. price is 6.2MB and settles the go/no-go question for the whole
  # modelling effort — whether our quotes ever moved independently of the anchor — so
  # it is worth having before committing to the scans below.
  [[ $MODE == smalls ]] && { log 'smalls done — run load-smalls.sql, then 00-price-variation.py'; exit 0; }

  run_sql 03-users-daily.sql          users-daily.csv.gz
  run_sql 02-site-activity-hourly.sql site-activity-hourly.csv.gz
  run_sql 01-legs-daily-all.sql       legs-daily-all.csv.gz   # the 19GB scan, last

  log 'stage1 done — now pick the population (see README) into data/population.txt'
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
