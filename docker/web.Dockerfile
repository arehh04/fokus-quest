# syntax=docker/dockerfile:1
# Build context: repository root (see docker-compose.yml).

# ---- Build stage: install, test and build the static site ----
FROM node:22-alpine AS build
WORKDIR /app

# Every workspace manifest is needed so `npm ci` can validate the lockfile.
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm test && npm run build

# ---- Runtime stage: serve dist/ with an unprivileged nginx ----
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

EXPOSE 8080
USER nginx

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
