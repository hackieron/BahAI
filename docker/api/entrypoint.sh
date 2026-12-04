#!/bin/sh
# Shared entrypoint for api, reverb and queue containers (local dev only).
set -e
cd /app

# Dev-only APP_KEY: generated once into a shared volume so all containers agree.
# Override by exporting APP_KEY before `docker compose up`.
if [ -z "${APP_KEY:-}" ]; then
  KEY_FILE=/keys/app.key
  if [ ! -s "$KEY_FILE" ]; then
    php -r 'echo "base64:".base64_encode(random_bytes(32));' > "$KEY_FILE"
  fi
  APP_KEY="$(cat "$KEY_FILE")"
  export APP_KEY
fi

mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
php artisan package:discover --ansi >/dev/null 2>&1 || true

exec "$@"
