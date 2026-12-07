export type VesselTypeBreakdown = {
    datasetId: string
    totalVessels: number
    hierarchy: {
        name: string
        children: Array<{
            name: string
            color: string
            children: Array<{
                name: string
                value: number
            }>
        }>
    }
}
