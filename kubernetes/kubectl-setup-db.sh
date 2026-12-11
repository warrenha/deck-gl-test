#!/usr/bin/env bash

set -euo pipefail

script_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repository_directory="$(cd -- "$script_directory/.." && pwd)"
migrations_directory="$repository_directory/deck-gl-api/migrations"
namespace="vessels"
secret="postgres-credentials"
config_map="deck-gl-migrations"
migration_job="migrate"

wait_for_job() {
    local completed
    local deadline
    local failed

    deadline=$(($(date +%s) + 300))

    while (( $(date +%s) < deadline )); do
        completed="$(kubectl get job "$migration_job" \
            --namespace "$namespace" \
            --output jsonpath='{.status.conditions[?(@.type=="Complete")].status}')"
        failed="$(kubectl get job "$migration_job" \
            --namespace "$namespace" \
            --output jsonpath='{.status.conditions[?(@.type=="Failed")].status}')"

        if [[ "$completed" == "True" ]]; then
            return 0
        fi

        if [[ "$failed" == "True" ]]; then
            echo "The migration Job failed." >&2
            return 1
        fi

        sleep 2
    done

    echo "Timed out waiting for the migration Job." >&2
    return 1
}

if ! kubectl get namespace "$namespace" >/dev/null 2>&1; then
    echo "The $namespace namespace does not exist. Create it first with:" >&2
    echo "  kubectl apply -f $script_directory/namespace.yaml" >&2
    exit 1
fi

if ! kubectl get secret "$secret" --namespace "$namespace" >/dev/null 2>&1; then
    echo "The $namespace/$secret Secret does not exist. Create it first with:" >&2
    echo "  $script_directory/kubectl-create-secret.sh" >&2
    exit 1
fi

if ! find "$migrations_directory" -maxdepth 1 -type f -name '*.sql' -print -quit | grep -q .; then
    echo "No SQL migrations found in $migrations_directory" >&2
    exit 1
fi

echo "Creating or updating the migration ConfigMap..."
kubectl create configmap "$config_map" \
    --namespace "$namespace" \
    --from-file="$migrations_directory" \
    --dry-run=client \
    --output yaml | kubectl apply -f -

echo "Creating the PostgreSQL Service, PVC and StatefulSet..."
kubectl apply -f "$script_directory/postgres/service.yaml"
kubectl apply -f "$script_directory/postgres/pvc.yaml"
kubectl apply -f "$script_directory/postgres/statefulset.yaml"

echo "Waiting for PostgreSQL..."
kubectl rollout status statefulset/postgres \
    --namespace "$namespace" \
    --timeout=180s

echo "Running database migrations..."
kubectl delete job "$migration_job" \
    --namespace "$namespace" \
    --ignore-not-found
kubectl apply -f "$script_directory/jobs/migrate.yaml"

if ! wait_for_job; then
    kubectl describe job "$migration_job" --namespace "$namespace" || true
    kubectl logs job/"$migration_job" --namespace "$namespace" || true
    exit 1
fi

kubectl logs job/"$migration_job" --namespace "$namespace"
kubectl get pod,pvc --namespace "$namespace"

echo "The Kubernetes PostgreSQL database is ready."
