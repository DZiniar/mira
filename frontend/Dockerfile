# --- build -----------------------------------------------------------------
FROM node:24-bookworm AS build

WORKDIR /app

# The workspace manifest first, so dependency installs cache independently of
# the source tree.
COPY package.json package-lock.json ./
RUN npm ci

COPY frontend ./frontend

# The API is proxied by nginx at runtime; the build itself only needs Vite.
RUN npx vite build frontend

# --- serve -----------------------------------------------------------------
FROM nginx:1.29-alpine AS runner

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html

EXPOSE 80
