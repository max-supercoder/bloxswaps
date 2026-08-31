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
COPY apps/cms/package.json apps/cms/
COPY packages/ ./packages

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @bloxswaps/cms...

COPY . .

# Generates the prisma client, then builds — next traces the workspace into .next/standalone
RUN pnpm --filter=@bloxswaps/cms build

FROM node:22-slim AS runtime

WORKDIR /usr/src/app

# openssl for prisma's query engine, curl so the container can answer a docker-level health check
RUN apt-get update -y && apt-get install -y openssl curl && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3002

# The standalone server, then the static assets tracing deliberately leaves behind. The prisma
# client rides along inside standalone/ via outputFileTracingIncludes — it lives in apps/cms/
# generated/, not node_modules, so nothing else would pull it in.
COPY --from=build /usr/src/app/apps/cms/.next/standalone/ ./
COPY --from=build /usr/src/app/apps/cms/.next/static/ ./apps/cms/.next/static/

# Assembles CMS_DATABASE_URL from the DB_* parts ECS injects, so a rotated password is picked up at
# every task start rather than read from a copy that goes stale the moment RDS rotates it.
COPY --chmod=755 apps/cms/entrypoint.sh /usr/local/bin/entrypoint.sh

USER node

EXPOSE 3002

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

# ECS injects its own HOSTNAME, and next binds whatever it finds there — which is the task's own
# name, not loopback. Setting it here wins over the injected value, so localhost always answers.
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 exec node apps/cms/server.js"]
