# syntax=docker/dockerfile:1
# Serves the Godot web export. Build context: repository root. Run `bash game/tools/export.sh web` first
# (game/tools/serve_web.sh does it). The web-debug export is used for acceptance by passing --build-arg EXPORT_DIR=build/web-debug.
FROM nginxinc/nginx-unprivileged:1.27-alpine
ARG EXPORT_DIR=build/web
COPY --chmod=0644 docker/nginx.game.conf /etc/nginx/conf.d/default.conf
COPY --chmod=u=rwX,go=rX ${EXPORT_DIR}/ /usr/share/nginx/html/
EXPOSE 8080
USER nginx
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
