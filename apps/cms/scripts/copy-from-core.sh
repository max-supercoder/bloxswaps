#!/usr/bin/env bash
# Copies CMS content out of the BloxSwaps database into the CMS's own database.
#
# Run once per environment at cutover. Both connection strings are read from the environment:
#
#   SOURCE_DATABASE_URL=postgresql://…/bloxswaps \
#   CMS_DATABASE_URL=postgresql://…/bloxswaps_cms \
#   ./copy-from-core.sh
#
# Needs pg_dump and psql on PATH. Locally there is no postgres client on the host, so run it
# inside the container: docker exec -i bloxswaps-bloxswaps-db-1 bash -s < copy-from-core.sh
#
# The target must be migrated and empty. Set FORCE=1 to copy into a database that already holds
# content — rows collide on primary key rather than merge, so this is almost never what you want.

set -euo pipefail

: "${SOURCE_DATABASE_URL:?SOURCE_DATABASE_URL is required}"
: "${CMS_DATABASE_URL:?CMS_DATABASE_URL is required}"

# Parents before children — the copy runs with foreign keys enforced, so order is load-bearing.
TABLES=(
  author category category_translation tag banner
  page page_translation faq faq_translation redirect
  post post_author post_revision post_translation
  _PostTags _PostBanners
  setting
)

# Every table, not just `post`: a half-populated target still collides, and the failure would land
# partway through the copy.
occupied=()
for table in "${TABLES[@]}"; do
  count=$(psql "$CMS_DATABASE_URL" -tAc "select count(*) from public.\"$table\"")
  [ "$count" != "0" ] && occupied+=("$table=$count")
done

if [ ${#occupied[@]} -gt 0 ] && [ "${FORCE:-0}" != "1" ]; then
  echo "Target is not empty: ${occupied[*]}. Set FORCE=1 to copy anyway." >&2
  exit 1
fi

dump=$(mktemp)
trap 'rm -f "$dump"' EXIT

# --strict-names so a table that has been renamed out from under this list fails the run instead
# of silently dumping nothing for it.
dump_args=(--strict-names)
for table in "${TABLES[@]}"; do dump_args+=(--table="public.\"$table\""); done

echo "Dumping ${#TABLES[@]} tables…"
# To a file rather than straight down a pipe: psql --single-transaction commits on a clean EOF, so
# a pg_dump that dies mid-stream would have its partial output committed before the pipeline
# reported the failure.
pg_dump "$SOURCE_DATABASE_URL" --data-only --no-owner --no-privileges "${dump_args[@]}" > "$dump"

# The two former foreign keys into `user` are plain columns now. Names are captured at write time
# going forward; for rows copied out of the old database this is the one chance to resolve them.
# Loaded before the transaction because it streams from the *source* connection — a scratch table
# is harmless if the copy then rolls back, and truncating keeps a retry from colliding.
echo "Loading editor names…"
psql "$CMS_DATABASE_URL" --quiet --set ON_ERROR_STOP=1 \
  -c 'create table if not exists _core_user (id text primary key, name text)' \
  -c 'truncate _core_user'

psql "$SOURCE_DATABASE_URL" --quiet \
  -c '\copy (select id, coalesce(roblox_display_name, roblox_username) from "user") to stdout' \
  | psql "$CMS_DATABASE_URL" --quiet --set ON_ERROR_STOP=1 -c '\copy _core_user (id, name) from stdin'

# Everything that touches real content in one rollback boundary: the restore, the settings filter
# that follows it, and the backfill that depends on both. Tables are schema-qualified because the
# dump sets an empty search_path for the rest of the session.
echo "Restoring…"
psql "$CMS_DATABASE_URL" --quiet --single-transaction --set ON_ERROR_STOP=1 --output=/dev/null \
  -f "$dump" \
  -c "delete from public.setting where key not like 'content.%'" \
  -c 'update public.post_revision r set created_by_name = u.name
        from public._core_user u where u.id = r.created_by_id and r.created_by_name is null' \
  -c 'update public.post_translation t set reviewed_by_name = u.name
        from public._core_user u where u.id = t.reviewed_by_id and t.reviewed_by_name is null' \
  -c 'drop table public._core_user'

psql "$CMS_DATABASE_URL" -tAc \
  "select 'posts=' || (select count(*) from post) || ' translations=' || (select count(*) from post_translation) || ' authors=' || (select count(*) from author) || ' categories=' || (select count(*) from category) || ' settings=' || (select count(*) from setting)"
