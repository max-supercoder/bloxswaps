#!/bin/sh

# Exit immediately if a command exits with a non-zero status.
set -e

# --- Determine Environment ---
# Use NODE_ENV to determine the environment. Default to "development" if not set.
# Your ECS task definition should set NODE_ENV="production" for production.
APP_ENV="${NODE_ENV:-development}"

echo "Entrypoint: Running in APP_ENV='${APP_ENV}' environment."

# --- Conditional Logic ---
# Only local development supplies DATABASE_URL directly (via .env); every deployed
# environment (production, staging, ...) builds it from the DB_* parts below.
if [ "$APP_ENV" = "development" ]; then
    echo "Entrypoint: Development environment ('${APP_ENV}'). Skipping database environment variable setup."
    echo "Entrypoint: Starting application directly..."
    exec "$@" # Execute the CMD passed to the Docker container
fi

# --- Configuration ---
# These environment variables are expected to be set by your ECS task definition:
# DB_USERNAME: The database username (from Secrets Manager)
# DB_PASSWORD: The database password (from Secrets Manager)
# DB_HOST: The database host
# DB_PORT: The database port
# DB_NAME: The database name
# DB_ENGINE: The database engine type (e.g., "postgresql", "mysql")

# --- Main script logic ---

echo "Entrypoint: Starting database configuration..."

# 1. Validate required environment variables
if [ -z "$DB_USERNAME" ]; then echo "Error: DB_USERNAME environment variable is not set." >&2; exit 1; fi
if [ -z "$DB_PASSWORD" ]; then echo "Error: DB_PASSWORD environment variable is not set." >&2; exit 1; fi
if [ -z "$DB_HOST" ]; then echo "Error: DB_HOST environment variable is not set." >&2; exit 1; fi
if [ -z "$DB_PORT" ]; then echo "Error: DB_PORT environment variable is not set." >&2; exit 1; fi
if [ -z "$DB_NAME" ]; then echo "Error: DB_NAME environment variable is not set." >&2; exit 1; fi
if [ -z "$DB_ENGINE" ]; then echo "Error: DB_ENGINE environment variable is not set (e.g., 'postgresql', 'mysql')." >&2; exit 1; fi

# 2. URL Encode username and password using Node.js's encodeURIComponent
# This is more robust than shell-based encoding.
# We pass the shell variable to Node.js via its own environment for the one-liner.
ENCODED_USER=$(DB_USERNAME_VAL="$DB_USERNAME" node -e "process.stdout.write(encodeURIComponent(process.env.DB_USERNAME_VAL))")
ENCODED_PASSWORD=$(DB_PASSWORD_VAL="$DB_PASSWORD" node -e "process.stdout.write(encodeURIComponent(process.env.DB_PASSWORD_VAL))")

# 3. Construct the DATABASE_URL
# Format: DB_ENGINE://USER:PASSWORD@HOST:PORT/DB_NAME
DATABASE_URL="${DB_ENGINE}://${ENCODED_USER}:${ENCODED_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}?connection_limit=20"

# 4. Export the DATABASE_URL so it's available to the application
export DATABASE_URL

echo "Entrypoint: DATABASE_URL has been configured."
# IMPORTANT: Do NOT print the $DATABASE_URL here in production logs as it contains credentials!

# 5. Execute the main command passed to the Docker container (e.g., ["node", "dist/main.js"])
echo "Entrypoint: Starting application..."
exec "$@"