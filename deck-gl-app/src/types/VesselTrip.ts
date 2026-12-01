import type { Dataset } from './Dataset'

export type VesselWaypoint = {
    coordinates: [longitude: number, latitude: number]
    timestamp: number
}

export type VesselTrip = {
    voyageId: string
    mmsi: number
    name: string | null
    flag: string | null
    shipType: number | null
    destination: string | null
    waypoints: VesselWaypoint[]
}

export type VoyagesResponse = {
    dataset: Dataset
    timeOrigin: string
    voyages: VesselTrip[]
}
