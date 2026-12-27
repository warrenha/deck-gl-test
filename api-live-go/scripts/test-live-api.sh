#!/usr/bin/env bash

set -euo pipefail
set -o noclobber

scripts="$(dirname -- "${BASH_SOURCE[0]}")"
echo "scripts: ${scripts}"

output="out.$(date +%Y%m%d-%H%M).json"
if [[ -e "$output" ]]; then
    echo "$output already exists." >&2
    exit 1
fi

capture=$(
    node - <<'JS' | jq -s .
const url = 'ws://127.0.0.1:8081/api/live/ws'
const ws = new WebSocket(url)
let count = 0

ws.onmessage = ({data}) => {
    console.log(data)
    count += 1
    if (count === 2) {
        ws.onmessage = null
        ws.close(1000)
    }
}
ws.onerror = ({message, error}) => {
    const detail = error?.cause?.message || error?.message || message || 'Connection failed'
    console.error(`WebSocket error at ${url}: ${detail}`)
    process.exitCode = 1
}
ws.onclose = ({code}) => {
    if (count < 2 && !process.exitCode) {
        console.error(`WebSocket closed after ${count} messages (${code})`)
        process.exitCode = 1
    }
}
JS
)

printf '%s\n' "$capture" | $scripts/json-compact.sh > "$output"
echo "Wrote $output"
