export type LiveBatch = {
    vessels: Record<string, {
        mmsi: number
        imo: number | null
        name: string | null
        flag: string | null
        shipType: number | null
        shipTypeGroup: string | null
        shipTypeDescription: string | null
        color: string
    }>
    voyages: Record<string, {
        mmsi: number
        destination: string | null
    }>
    positions: {
        mmsi: number
        coordinates: [longitude: number, latitude: number]
        speedOverGroundKnots: number | null
        courseOverGround: number | null
        observedAt: string
        fromStatic?: boolean
    }[]
}
