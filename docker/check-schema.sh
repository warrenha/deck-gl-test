#!/usr/bin/env bash

set -euo pipefail

docker_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)

if [[ ! -f "$docker_dir/.env" ]]; then
    echo "Missing $docker_dir/.env. Copy .env.example to .env and configure it first." >&2
    exit 1
fi

docker compose \
    --env-file "$docker_dir/.env" \
    --project-directory "$docker_dir" \
    -f "$docker_dir/compose.yaml" \
    exec -T postgres \
    sh -c 'psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
        --command "\\dt ais.*" \
        --command "\\dt analysis.*"'
