# Activate pnpm
FROM node:22 AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Build our app
FROM base AS build

WORKDIR /usr/src/app

# Manifests first so a source-only change reuses the install layer
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/botops/package.json apps/botops/
COPY packages/ ./packages

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @bloxswaps/botops...

COPY . .

# Generates the prisma client, then builds — next traces the workspace into .next/standalone
RUN pnpm --filter=@bloxswaps/botops build

FROM node:22-slim AS runtime

WORKDIR /usr/src/app

# openssl for prisma's query engine, curl so the container can answer a docker-level health check
RUN apt-get update -y && apt-get install -y openssl curl && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3000

# The standalone server, then the two things tracing deliberately leaves behind
COPY --from=build /usr/src/app/apps/botops/.next/standalone/ ./
COPY --from=build /usr/src/app/apps/botops/.next/static/ ./apps/botops/.next/static/
COPY --from=build /usr/src/app/apps/botops/public/ ./apps/botops/public/

USER node

EXPOSE 3000

# ECS injects its own HOSTNAME, and next binds whatever it finds there — which is the task's own
# name, not loopback. Setting it here wins over the injected value, so localhost always answers.
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 exec node apps/botops/server.js"]
