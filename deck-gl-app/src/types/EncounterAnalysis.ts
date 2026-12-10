export type EncounterPoint = {
    id: string
    voyageAId: string
    voyageBId: string
    closestAt: string
    coordinates: [longitude: number, latitude: number]
    minimumDistanceNauticalMiles: number
    dcpaNauticalMiles: number
    tcpaMinutes: number
    relativeSpeedKnots: number
}

export type EncounterAnalysis = {
    datasetId: string
    run: {
        id: string
        algorithmVersion: string
        parameters: Record<string, unknown>
        completedAt: string
    } | null
    encounters: EncounterPoint[]
}
