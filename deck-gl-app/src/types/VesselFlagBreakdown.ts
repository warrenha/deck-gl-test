export type Continent = 'Africa' | 'Asia' | 'Europe' | 'North America' | 'Oceania' | 'South America' | 'Unknown'

export type VesselFlagBreakdown = {
    datasetId: string
    totalVessels: number
    countries: Array<{
        countryCode: string
        countryName: string
        continent: Continent
        vesselCount: number
    }>
}
