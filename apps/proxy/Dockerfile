FROM node:24 AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Build our app
FROM base AS build

WORKDIR /usr/src/app

# First install all BE dependencies - do this by copying package.jsons
# Done before copying src code to take advantage of docker layer optimisations
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/proxy/package.json apps/proxy/

# Install Proxy deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @bloxswaps/proxy

# Copy source code
COPY . .

# Build
RUN pnpm --filter=@bloxswaps/proxy build
RUN pnpm --filter=@bloxswaps/proxy deploy --prod /app/proxy

FROM node:24-slim AS runtime

WORKDIR /usr/src/app

# Install curl for health checks - also remove cache for image size
RUN apt-get update -y && apt-get install -y curl && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/proxy/node_modules/ ./node_modules
COPY --from=build /app/proxy/dist/ ./dist

EXPOSE 3000

CMD ["node", "dist/index"]
