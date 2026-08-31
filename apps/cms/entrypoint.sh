#!/bin/sh

set -e

# Builds CMS_DATABASE_URL from the parts ECS injects, rather than reading a connection string
# somebody pasted into a secret. The RDS master secret rotates on a schedule; a copied password
# goes stale the moment it does and every query starts failing with P1000. Reading the parts means
# each task start picks up whatever the current password is.
#
# Mirrors apps/api/entrypoint.sh, which has done this since before the CMS existed.

if [ -z "$DB_USERNAME" ]; then echo "Error: DB_USERNAME is not set." >&2; exit 1; fi
if [ -z "$DB_PASSWORD" ]; then echo "Error: DB_PASSWORD is not set." >&2; exit 1; fi
if [ -z "$DB_HOST" ]; then echo "Error: DB_HOST is not set." >&2; exit 1; fi
if [ -z "$DB_PORT" ]; then echo "Error: DB_PORT is not set." >&2; exit 1; fi
if [ -z "$DB_NAME" ]; then echo "Error: DB_NAME is not set." >&2; exit 1; fi

# Node rather than shell escaping: a rotated password can contain anything, and getting this wrong
# produces a URL that parses but points somewhere else.
ENCODED_USER=$(DB_USERNAME_VAL="$DB_USERNAME" node -e "process.stdout.write(encodeURIComponent(process.env.DB_USERNAME_VAL))")
ENCODED_PASSWORD=$(DB_PASSWORD_VAL="$DB_PASSWORD" node -e "process.stdout.write(encodeURIComponent(process.env.DB_PASSWORD_VAL))")

CMS_DATABASE_URL="postgresql://${ENCODED_USER}:${ENCODED_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}"
export CMS_DATABASE_URL

# Never printed: it carries the password.
echo "Entrypoint: CMS_DATABASE_URL configured for ${DB_NAME}."

exec "$@"
