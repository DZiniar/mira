#!/bin/sh
# Prepare the SQLite volume, then run the API. Safe to run on every start:
# migrations are idempotent and the demo seed only runs when it is missing.
set -eu

demo_dir="${DEMO_DB_DIR:-/app/data/demo}"

if [ ! -f "$demo_dir/manifest.json" ]; then
  echo "api: seeding demo databases in $demo_dir"
  node_modules/.bin/tsx backend/seed-demo-databases.ts
fi

echo "api: applying migrations"
node_modules/.bin/tsx backend/migrate.ts

exec node_modules/.bin/tsx backend/index.ts
