#!/usr/bin/env bash

set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
env_file=${DELETE_DATA_ENV_FILE:-$script_dir/../.env}

if [[ $# -lt 1 || $# -gt 2 || ! "$1" =~ ^[1-9][0-9]*$ ]]; then
    echo "Usage: $0 DATASET_ID [--preview]" >&2
    echo "Set DELETE_DATA_ENV_FILE to use a different .env file." >&2
    exit 1
fi

case "${2---apply}" in
    --apply) apply=true ;;
    --preview) apply=false ;;
    *)
        echo "Usage: $0 DATASET_ID [--preview]" >&2
        exit 1
        ;;
esac

exec node --input-type=module - "$env_file" "$script_dir/delete_dataset.sql" "$1" "$apply" <<'JS'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const [envFile, sqlFile, datasetId, apply] = process.argv.slice(2)
let databaseUrl
try {
    databaseUrl = parseEnv(readFileSync(envFile, 'utf8')).DATABASE_URL
} catch {
    console.error(`Could not read the database environment file ${envFile}.`)
    process.exit(1)
}

let url
let password
try {
    url = new URL(databaseUrl)
    if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
        throw new Error('Invalid protocol')
    }
    password = url.searchParams.get('password') ?? decodeURIComponent(url.password)
} catch {
    console.error(`Set a valid PostgreSQL DATABASE_URL in ${envFile}.`)
    process.exit(1)
}

// Keep credentials out of the psql command-line arguments.
url.password = ''
if (url.searchParams.has('password')) url.searchParams.delete('password')
const result = spawnSync('psql', [
    '-X', '--dbname', url.href,
    '-v', `dataset_id=${datasetId}`, '-v', `apply=${apply}`, '-f', sqlFile
], {
    env: { ...process.env, PGPASSWORD: password },
    stdio: 'inherit'
})

if (result.error) console.error(`Could not run psql. ${result.error.message}`)
process.exit(result.status ?? 1)
JS
