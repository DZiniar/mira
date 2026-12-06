# --- dependencies -----------------------------------------------------------
FROM node:24-bookworm AS deps

WORKDIR /app

# better-sqlite3 is a native module; the full image carries the toolchain.
COPY package.json package-lock.json ./
RUN npm ci

# --- runtime ----------------------------------------------------------------
FROM node:24-bookworm-slim AS runner

ENV NODE_ENV=production
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY tsconfig.json tsconfig.app.json tsconfig.node.json tsconfig.server.json ./
COPY backend ./backend

COPY backend/docker-entrypoint.sh /usr/local/bin/api-entrypoint
RUN chmod +x /usr/local/bin/api-entrypoint \
  && mkdir -p /app/data \
  && chown node:node /app/data

USER node

EXPOSE 3000

ENTRYPOINT ["api-entrypoint"]
