#!/usr/bin/env bash

set -euo pipefail

script_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repository_directory="$(cd -- "$script_directory/.." && pwd)"
archive="$(mktemp "${TMPDIR:-/tmp}/deck-gl-kubernetes-images.XXXXXX.tar")"

cleanup() {
    rm -f -- "$archive"
}

trap cleanup EXIT

images=(
    deck-gl-postgis:18
    deck-gl-api:latest
    deck-gl-go-api:latest
    deck-gl-app:latest
)

echo "Checking access to k3s..."
sudo -v

echo "Building Docker images..."
(
    cd "$repository_directory/docker"
    docker compose build postgres api go-api app
)

echo "Saving Docker images to a temporary archive..."
docker save --output "$archive" "${images[@]}"

echo "Importing images into the k3s containerd image store..."
sudo k3s ctr images import "$archive"

echo "Imported images:"
sudo k3s ctr images list | grep -E 'deck-gl-(postgis|api|go-api|app)'
