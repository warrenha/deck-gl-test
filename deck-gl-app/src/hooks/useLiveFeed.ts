import { useEffect, useState } from 'react'

import { liveVesselExpiresAt, updateLiveTrack } from '../liveTracks'

import type { LiveBatch } from '../types/LiveBatch'
import type { LiveVessel } from '../types/LiveVessel'

type State = {
    status: string
    vessels: LiveVessel[]
}

const InitialState: State = { status: 'Connecting to live AIS…', vessels: [] }
const FirstRetryDelay = 1_000
const MaxRetryDelay = 15_000

const parseBatch = (data: unknown): LiveBatch | undefined => {
    if (typeof data !== 'string') return

    try {
        const batch = JSON.parse(data) as LiveBatch
        if (Array.isArray(batch?.positions) && batch.vessels && batch.voyages) return batch
    } catch {
        // Ignore malformed frames and continue listening.
    }
}

export const useLiveFeed = (enabled: boolean): State | undefined => {
    const [state, setState] = useState(InitialState)

    useEffect(() => {
        setState(InitialState)
        if (!enabled) return

        const url = new URL('/api/live/ws', window.location.href)
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
        const vessels = new Map<number, LiveVessel>()
        let socket: WebSocket
        let retry: ReturnType<typeof setTimeout> | undefined
        let delay = FirstRetryDelay

        const connect = (): void => {
            socket = new WebSocket(url)
            socket.onopen = () => setState({ status: 'Waiting for AIS reports…', vessels: [] })
            socket.onmessage = ({ data }) => {
                const batch = parseBatch(data)
                if (!batch?.positions.length) return

                delay = FirstRetryDelay
                for (const position of batch.positions) {
                    const coordinates = position?.coordinates
                    if (!Array.isArray(coordinates) || coordinates.length !== 2 || !coordinates.every(Number.isFinite)) {
                        continue
                    }

                    const { mmsi } = position
                    const metadata = batch.vessels[mmsi]
                    if (!metadata) continue

                    const destination = batch.voyages[mmsi]?.destination ?? null
                    const updated = updateLiveTrack({ ...metadata, destination, position }, vessels.get(mmsi))
                    if (updated) vessels.set(mmsi, updated)
                }

                const now = Date.now()
                const visible: LiveVessel[] = []
                for (const [mmsi, vessel] of vessels) {
                    if (now >= liveVesselExpiresAt(vessel)) vessels.delete(mmsi)
                    else if (vessel.shipTypeGroup) visible.push(vessel)
                }
                setState({
                    status: visible.length ? 'Live' : 'Waiting for vessel details…',
                    vessels: visible
                })
            }
            socket.onclose = () => {
                vessels.clear()
                setState({ status: 'Reconnecting to live AIS…', vessels: [] })
                retry = setTimeout(connect, delay)
                delay = Math.min(delay * 2, MaxRetryDelay)
            }
        }

        connect()

        return () => {
            clearTimeout(retry)
            socket.onopen = null
            socket.onmessage = null
            socket.onclose = null
            socket.close()
        }
    }, [enabled])

    return enabled ? state : undefined
}
