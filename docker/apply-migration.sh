#!/usr/bin/env bash

set -euo pipefail

docker_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
default_migration="$docker_dir/../deck-gl-api/migrations/001_create_ais_schema.sql"
migration=${1:-$default_migration}

if [[ ! -f "$docker_dir/.env" ]]; then
    echo "Missing $docker_dir/.env. Copy .env.example to .env and configure it first." >&2
    exit 1
fi

if [[ ! -f "$migration" ]]; then
    echo "Migration not found: $migration" >&2
    exit 1
fi

echo "Applying $(basename -- "$migration")"

docker compose \
    --env-file "$docker_dir/.env" \
    --project-directory "$docker_dir" \
    -f "$docker_dir/compose.yaml" \
    exec -T postgres \
    sh -c 'psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB"' \
    < "$migration"

echo "Migration applied successfully"
