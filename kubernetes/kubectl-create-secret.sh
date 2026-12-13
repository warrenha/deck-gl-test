#!/usr/bin/env bash

set -euo pipefail

script_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
env_file="${1:-$script_directory/postgres.env}"
namespace="vessels"
secret="postgres-credentials"
required_keys=(POSTGRES_DB POSTGRES_USER POSTGRES_PASSWORD)

if [[ ! -f "$env_file" ]]; then
    echo "Missing PostgreSQL environment file: $env_file" >&2
    echo "Create it with:" >&2
    echo "  cp $script_directory/postgres.env.example $script_directory/postgres.env" >&2
    exit 1
fi

if grep -qE '^(POSTGRES_USER_RO|POSTGRES_PASSWORD_RO)=' "$env_file"; then
    required_keys+=(POSTGRES_USER_RO POSTGRES_PASSWORD_RO)
fi

for key in "${required_keys[@]}"; do
    if ! grep -qE "^${key}=.+" "$env_file"; then
        echo "Missing or empty value for $key in $env_file" >&2
        exit 1
    fi
done

if grep -q 'replace-with-' "$env_file"; then
    echo "Replace the example passwords in $env_file before creating the Secret." >&2
    exit 1
fi

if ! kubectl get namespace "$namespace" >/dev/null 2>&1; then
    echo "The $namespace namespace does not exist. Create it first with:" >&2
    echo "  kubectl apply -f $script_directory/namespace.yaml" >&2
    exit 1
fi

chmod 600 "$env_file"

kubectl create secret generic "$secret" \
    --namespace "$namespace" \
    --from-env-file="$env_file" \
    --dry-run=client \
    --output yaml | kubectl apply -f -

echo "Secret $namespace/$secret is ready."
