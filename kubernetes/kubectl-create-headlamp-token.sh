#!/usr/bin/env bash

set -euo pipefail

exec kubectl --namespace headlamp create token headlamp-viewer --duration=1h
