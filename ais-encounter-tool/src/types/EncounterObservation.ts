export type EncounterObservation = {
    voyageAId: string
    voyageBId: string
    observedAt: Date
    closestAt: Date
    closestLongitude: number
    closestLatitude: number
    distanceMetres: number
    dcpaMetres: number
    tcpaSeconds: number
    relativeSpeedKnots: number
}
