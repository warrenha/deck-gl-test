import type { LiveBatch } from './LiveBatch'

export type LiveVessel = LiveBatch['vessels'][string] & {
    destination: string | null
    position: LiveBatch['positions'][number]
    timestamp: number
    lastStationaryAt?: number
    waypoints: {
        coordinates: LiveBatch['positions'][number]['coordinates']
        timestamp: number
    }[]
}
