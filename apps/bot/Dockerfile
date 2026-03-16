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
COPY apps/bot/package.json apps/bot/
COPY packages/ ./packages

# Install deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @bloxswaps/bot...

# Copy source code
COPY . .

# Build
RUN pnpm --filter=@bloxswaps/bot build
RUN pnpm --filter=@bloxswaps/bot deploy --prod /app/bot

FROM node:22-slim AS runtime

WORKDIR /usr/src/app

# Install openssl to make prisma happy, adb for bot emulator communication, and curl for health checks - also remove cache for image size
RUN apt-get update -y && apt-get install -y openssl adb curl && rm -rf /var/lib/apt/lists/*

# Copy over the lean build files
COPY --from=build /app/bot/node_modules/ ./node_modules
COPY --from=build /app/bot/dist/ ./dist
COPY --from=build /usr/src/app/apps/bot/lua/ ./lua

# Copy over the entrypoint script and make it executable
COPY apps/bot/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 80

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

CMD ["node", "dist/src/main"]
