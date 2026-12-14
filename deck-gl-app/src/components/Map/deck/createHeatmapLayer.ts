import { HeatmapLayer } from 'deck.gl'

import type { VesselTrip, VesselWaypoint } from '../../../types/VesselTrip'

const createHeatmapLayer = (voyages: VesselTrip[]) => new HeatmapLayer<VesselWaypoint>({
    id: 'vessel-position-density',
    data: voyages.flatMap((trip) => trip.waypoints),
    getPosition: (waypoint) => waypoint.coordinates,
    getWeight: 1,
    aggregation: 'SUM',
    radiusPixels: 20,
    opacity: 0.8
})

export default createHeatmapLayer
