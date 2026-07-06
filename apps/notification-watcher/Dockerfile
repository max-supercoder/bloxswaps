FROM node:22 AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Build our app
FROM base AS build

WORKDIR /usr/src/app

# First install all dependencies - do this by copying package.jsons
# Done before copying src code to take advantage of docker layer optimisations
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/notification-watcher/package.json apps/notification-watcher/
COPY packages/ ./packages

# Install deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @bloxswaps/notification-watcher...

# Copy source code
COPY . .

# Build
RUN pnpm --filter=@bloxswaps/notification-watcher build
RUN pnpm --filter=@bloxswaps/notification-watcher deploy --prod /app/notification-watcher

FROM node:22-slim AS runtime

WORKDIR /usr/src/app

# Install openssl to make prisma happy (needed for slim image) and curl for health checks - also remove cache for image size
RUN apt-get update -y && apt-get install -y openssl curl && rm -rf /var/lib/apt/lists/*

# Copy over the lean build files
COPY --from=build /app/notification-watcher/node_modules/ ./node_modules
COPY --from=build /app/notification-watcher/dist/ ./dist

# Copy over the entrypoint script and make it executable
COPY apps/notification-watcher/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 80

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

CMD ["node", "dist/src/main"]
