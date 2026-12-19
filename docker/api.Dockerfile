# syntax=docker/dockerfile:1
# Build context: repository root (see docker-compose.yml).
# The API runs its TypeScript source through tsx, so dev dependencies stay in the image.
# The same image runs the one-off `migrate` service with a different command.

# ---- Dependencies stage: install only the API and shared workspaces ----
FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --no-audit --no-fund \
      --workspace @fokus-quest/api --workspace @fokus-quest/shared \
      --include-workspace-root

# ---- Runtime stage ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json package-lock.json tsconfig.base.json ./
COPY --chown=node:node packages/shared ./packages/shared
COPY --chown=node:node apps/api ./apps/api
COPY --chown=node:node db ./db

# Docker sets these in docker-compose.yml; defaults here make the image safe to run alone.
ENV API_HOST=0.0.0.0 \
    API_PORT=3000

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/v1/ready || exit 1

CMD ["node", "--import", "tsx", "apps/api/src/index.ts"]
