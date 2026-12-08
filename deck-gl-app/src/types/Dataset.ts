export type Dataset = {
    id: string
    locationName: string
    voyageDate: string
    bounds: [west: number, south: number, east: number, north: number]
    viewBounds: [west: number, south: number, east: number, north: number] | null
    trailLengthMultiplier: number
    isDefault: boolean
}
