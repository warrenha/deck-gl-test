export type Encounter = {
    voyageAId: string
    voyageBId: string
    startedAt: Date
    closestAt: Date
    endedAt: Date
    closestLongitude: number
    closestLatitude: number
    minimumDistanceMetres: number
    dcpaMetres: number
    tcpaSeconds: number
    relativeSpeedKnots: number
    sampleCount: number
}
