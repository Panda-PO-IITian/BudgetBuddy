#!/bin/sh
set -eu
cd "$(dirname "$0")"
docker compose version >/dev/null
if [ ! -e .env ]; then
  umask 077
  admin=$(openssl rand -hex 32)
  app=$(openssl rand -hex 32)
  printf 'DB_ADMIN_PASSWORD=%s\nDB_PASSWORD=%s\n' "$admin" "$app" >.env
fi
docker compose up --build -d
echo 'Open http://127.0.0.1:8080 when the app has started. Check startup with docker compose logs app.'
