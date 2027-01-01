#!/usr/bin/env bash

set -euo pipefail

count=
filter=false
for arg in "$@"; do
    if [[ "$arg" == --filter ]]; then
        filter=true
    elif [[ -z "$count" && "$arg" =~ ^[1-9][0-9]*$ ]]; then
        count=$arg
    else
        echo "Usage: $(basename "$0") [message-count] [--filter]" >&2
        exit 1
    fi
done

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

node --env-file=.env --input-type=module - "${count:-10}" "$filter" <<'JS' | jq -s .
import WebSocket from 'ws'

const count = Number(process.argv[2])
const filter = process.argv[3] === 'true'
const url = process.env.OPEN_WATERS_URL?.trim()
const coordinates = process.env.OPEN_WATERS_BBOX?.split(',').map(value => value.trim()) ?? []
const bbox = coordinates.map(Number)

if (!Number.isSafeInteger(count)) throw new Error('Message count is too large')
if (!url) throw new Error('Set OPEN_WATERS_URL in .env')
if (bbox.length !== 4 || coordinates.includes('') || !bbox.every(Number.isFinite) ||
    bbox[0] >= bbox[2] || bbox[1] >= bbox[3]) {
    throw new Error('Set OPEN_WATERS_BBOX to minLat,minLon,maxLat,maxLon in .env')
}

const ws = new WebSocket(url)
let received = 0

ws.on('open', () => ws.send(JSON.stringify({ type: 'subscribe', bbox: [bbox], snapshot: true })))

ws.on('message', (data) => {
    if (received === count || process.exitCode) return

    const message = data.toString()
    const frame = JSON.parse(message)
    if (frame.type === 'error') {
        console.error(`Open Waters error: ${frame.error ?? message}`)
        process.exitCode = 1
        ws.close(1000)
        return
    }
    if (frame.type !== 'event') return
    if (filter && frame.msg_type !== 'PositionReport' && frame.msg_type !== 'ShipStaticData') return

    console.log(message)
    received += 1
    if (received === count) ws.close(1000)
})

ws.on('error', (error) => {
    console.error(`WebSocket error: ${error.message}`)
    process.exitCode = 1
})

ws.on('close', (code) => {
    if (received < count && !process.exitCode) {
        console.error(`WebSocket closed after ${received} of ${count} messages (${code})`)
        process.exitCode = 1
    }
})
JS
