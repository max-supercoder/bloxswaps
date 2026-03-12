# Active pnpm
FROM node:22 AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Build our app
FROM base AS build

WORKDIR /usr/src/app

# First install all BE dependencies - do this by copying package.jsons
# Done before copying src code to take advantage of docker layer optimisations
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/ ./packages

# Install BE deps (--ignore-scripts skips root lefthook postinstall which needs .git)
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts --filter @bloxswaps/api...

# Copy source code
COPY . .

# Build workspace packages skipped by --ignore-scripts (prisma generate, dto tsc)
RUN pnpm --filter @bloxswaps/database build && pnpm --filter @bloxswaps/dto build && pnpm --filter @bloxswaps/pubsub build

# Build
RUN pnpm --filter=@bloxswaps/api build
RUN pnpm --filter=@bloxswaps/api deploy --legacy --prod /app/api

FROM node:22-slim AS runtime

WORKDIR /usr/src/app

# Install openssl to make prisma happy (needed for slim image) - also remove cache for image size
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy over the lean mean BE build files, leaving out everything else
COPY --from=build /app/api/node_modules/ ./node_modules
COPY --from=build /app/api/dist/ ./dist

# Copy over the entrypoint script and make it executable
COPY apps/api/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

# Expose our BE port
EXPOSE 3000

# Set entrypoint
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

# Run
CMD ["node", "dist/src/main"]
