export type AnalysisParameters = {
    sampleIntervalSeconds: number
    maximumInterpolationGapSeconds: number
    candidateDistanceNauticalMiles: number
    encounterDistanceNauticalMiles: number
    predictionHorizonMinutes: number
    episodeGapSeconds: number
    minimumVesselSpeedKnots: number
}
