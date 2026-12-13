#!/usr/bin/env bash

set -euo pipefail

script_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
namespace="vessels"
image_tag="${1:-}"

if [[ $# -gt 1 ]] || { [[ $# -eq 1 ]] && [[ ! "$image_tag" =~ ^[0-9a-f]{40}$ ]]; }; then
    echo "Usage: $0 [GHCR_COMMIT_TAG]" >&2
    exit 1
fi

apply_deployment() {
    local name="$1"
    local manifest="$script_directory/$name/deployment.yaml"

    if [[ -z "$image_tag" ]]; then
        kubectl apply -f "$manifest"
        return
    fi

    # Set the registry image and pull policy in the same change.
    kubectl patch --local -f "$manifest" --type=strategic --output yaml --patch "{
        \"spec\": {\"template\": {\"spec\": {
            \"containers\": [{
                \"name\": \"$name\",
                \"image\": \"ghcr.io/warrenha/deck-gl-test-$name:$image_tag\",
                \"imagePullPolicy\": \"IfNotPresent\"
            }]${pull_secret_patch}
        }}}
    }" | kubectl apply -f -
}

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

go_credentials="$(kubectl get secret postgres-credentials --namespace "$namespace" \
    --output 'go-template={{if and (index .data "POSTGRES_USER_RO") (index .data "POSTGRES_PASSWORD_RO")}}ready{{end}}')"

if [[ "$go_credentials" != "ready" ]]; then
    echo "Set POSTGRES_USER_RO and POSTGRES_PASSWORD_RO in kubernetes/postgres.env." >&2
    echo "Then run $script_directory/kubectl-create-secret.sh." >&2
    exit 1
fi

pull_secret_patch=""
if [[ -n "$image_tag" ]]; then
    pull_secret="$(kubectl get secret ghcr-pull --namespace "$namespace" --ignore-not-found --output name)"
    if [[ -n "$pull_secret" ]]; then
        pull_secret_patch=', "imagePullSecrets": [{"name": "ghcr-pull"}]'
    fi
    echo "Using GHCR images tagged $image_tag."
fi

echo "Deploying the API..."
kubectl apply -f "$script_directory/api/service.yaml"
apply_deployment api

echo "Deploying the Go API..."
kubectl apply -f "$script_directory/go-api/service.yaml"
apply_deployment go-api

echo "Deploying the app..."
kubectl apply -f "$script_directory/app/service.yaml"
apply_deployment app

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
