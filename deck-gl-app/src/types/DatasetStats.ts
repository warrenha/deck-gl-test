export type DatasetStats = {
    id: string
    locationName: string
    voyageDate: string
    voyageCount: number
    vesselCount: number
    flagCount: number
    positionCount: number
    firstPositionAt?: string
    lastPositionAt?: string
}
