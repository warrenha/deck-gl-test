#!/usr/bin/env bash

set -euo pipefail

namespace="vessels"
local_port="${1:-5433}"
postgres_port="5432"

if [[ ! "$local_port" =~ ^[0-9]+$ ]]; then
    echo "The local port must be a number from 1 to 65535." >&2
    exit 1
fi

local_port_number=$((10#$local_port))

if (( local_port_number < 1 || local_port_number > 65535 )); then
    echo "The local port must be a number from 1 to 65535." >&2
    exit 1
fi

local_port="$local_port_number"

if ! kubectl get service postgres --namespace "$namespace" >/dev/null 2>&1; then
    echo "The PostgreSQL Service does not exist in the $namespace namespace." >&2
    echo "Run kubernetes/kubectl-setup-db.sh first." >&2
    exit 1
fi

echo "Forwarding 127.0.0.1:$local_port to PostgreSQL in Kubernetes."
echo "Press Ctrl+C to stop."

exec kubectl port-forward \
    service/postgres "$local_port:$postgres_port" \
    --namespace "$namespace"
