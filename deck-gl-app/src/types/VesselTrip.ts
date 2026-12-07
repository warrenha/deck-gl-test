import type { Dataset } from './Dataset'
import type { DatasetInfo } from './DatasetInfo'
import type { DatasetLegendItem } from './DatasetLegendItem'

export type VesselWaypoint = {
    coordinates: [longitude: number, latitude: number]
    timestamp: number
    speedOverGroundKnots: number | null
}

export type VesselTrip = {
    voyageId: string
    mmsi: number
    name: string | null
    flag: string | null
    shipType: number | null
    shipTypeGroup: string | null
    shipTypeDescription: string | null
    color: string
    destination: string | null
    waypoints: VesselWaypoint[]
}

export type VoyagesResponse = {
    dataset: Dataset
    datasetInfo: DatasetInfo
    datasetLegend: DatasetLegendItem[]
    timeOrigin: string
    voyages: VesselTrip[]
}
