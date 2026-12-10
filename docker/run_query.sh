#!/usr/bin/env bash

set -euo pipefail

docker_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)

if [[ ! -f "$docker_dir/.env" ]]; then
    echo "Missing $docker_dir/.env. Copy .env.example to .env and configure it first." >&2
    exit 1
fi

if [[ $# -ne 1 || -z "$1" ]]; then
    echo "Usage: $0 'SELECT ...;'" >&2
    exit 1
fi

query=$1

docker compose \
    --env-file "$docker_dir/.env" \
    --project-directory "$docker_dir" \
    -f "$docker_dir/compose.yaml" \
    exec -T postgres \
    sh -c 'psql --set ON_ERROR_STOP=1 \
        --username "$POSTGRES_USER" \
        --dbname "$POSTGRES_DB" \
        --command "$1"' \
    sh "$query"
