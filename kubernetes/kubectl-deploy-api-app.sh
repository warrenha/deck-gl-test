#!/usr/bin/env bash

set -euo pipefail

script_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
namespace="vessels"

postgres_ready="$(kubectl get statefulset postgres \
    --namespace "$namespace" \
    --output jsonpath='{.status.readyReplicas}' 2>/dev/null || true)"

if [[ "$postgres_ready" != "1" ]]; then
    echo "PostgreSQL is not ready in the $namespace namespace." >&2
    echo "Run $script_directory/kubectl-setup-db.sh first." >&2
    exit 1
fi

migrations_complete="$(kubectl get job migrate \
    --namespace "$namespace" \
    --output jsonpath='{.status.conditions[?(@.type=="Complete")].status}' 2>/dev/null || true)"

if [[ "$migrations_complete" != "True" ]]; then
    echo "The database migration Job has not completed successfully." >&2
    echo "Run $script_directory/kubectl-setup-db.sh first." >&2
    exit 1
fi

echo "Deploying the API..."
if ! kubectl get secret go-api-postgres --namespace "$namespace" >/dev/null; then
    echo "Set up the Go API database login as described in kubernetes/README.md." >&2
    exit 1
fi

kubectl apply -f "$script_directory/api/service.yaml"
kubectl apply -f "$script_directory/api/deployment.yaml"

echo "Deploying the Go API..."
kubectl apply -f "$script_directory/go-api/service.yaml"
kubectl apply -f "$script_directory/go-api/deployment.yaml"

echo "Deploying the app..."
kubectl apply -f "$script_directory/app/service.yaml"
kubectl apply -f "$script_directory/app/deployment.yaml"

echo "Waiting for the API rollout..."
kubectl rollout status deployment/api \
    --namespace "$namespace" \
    --timeout=180s

echo "Waiting for the Go API rollout..."
kubectl rollout status deployment/go-api \
    --namespace "$namespace" \
    --timeout=180s

echo "Waiting for the app rollout..."
kubectl rollout status deployment/app \
    --namespace "$namespace" \
    --timeout=180s

kubectl get deployment,pod,service --namespace "$namespace"

echo
echo "The Kubernetes app is ready at http://kudamono.local:30517/"
