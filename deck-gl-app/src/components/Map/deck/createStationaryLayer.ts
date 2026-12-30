import { ScatterplotLayer } from 'deck.gl'

import { StationaryReportMaxAge } from '../../../vesselMovement'
import getVesselColor from './getVesselColor'

import type { VesselTrip, VesselWaypoint } from '../../../types/VesselTrip'
import type { StationaryTrack } from './prepareReplayVoyages'

type Dot = {
    trip: VesselTrip
    waypoint: VesselWaypoint
    alpha: number
}

const FadeStart = StationaryReportMaxAge / 2
const DotAlpha = 190

const createStationaryLayer = (tracks: StationaryTrack[], currentTime: number) => {
    const dots: Dot[] = []

    for (const { trip, reports } of tracks) {
        let low = 0
        let high = reports.length
        while (low < high) {
            const mid = Math.floor((low + high) / 2)
            if (reports[mid]!.waypoint.timestamp <= currentTime) low = mid + 1
            else high = mid
        }

        const report = reports[low - 1]
        if (!report || currentTime >= report.end) continue

        const age = currentTime - report.waypoint.timestamp
        if (age >= StationaryReportMaxAge) continue

        const alpha = Math.max(1, Math.round(
            DotAlpha * Math.min(1, (StationaryReportMaxAge - age) / (StationaryReportMaxAge - FadeStart))
        ))
        dots.push({ trip, waypoint: report.waypoint, alpha })
    }

    return new ScatterplotLayer<Dot>({
        id: 'stationary-vessels',
        data: dots,
        getPosition: (dot) => dot.waypoint.coordinates,
        getFillColor: (dot) => [...getVesselColor(dot.trip), dot.alpha],
        getRadius: 2.5,
        radiusUnits: 'pixels',
        pickable: true
    })
}

export default createStationaryLayer
