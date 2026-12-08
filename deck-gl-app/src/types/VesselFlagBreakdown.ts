export type VesselFlagBreakdown = {
    datasetId: string
    totalVessels: number
    countries: Array<{
        countryCode: string
        vesselCount: number
    }>
}
