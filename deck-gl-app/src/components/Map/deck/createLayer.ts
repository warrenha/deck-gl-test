import { TripsLayer } from 'deck.gl'

import type { VesselTrip } from '../../../types/VesselTrip'

const Colors: [number, number, number][] = [
    [230, 57, 70],
    [29, 78, 216],
    [0, 128, 96],
    [245, 130, 32],
    [126, 71, 196],
    [0, 139, 190]
]

const getColor = (trip: VesselTrip): [number, number, number] => Colors[trip.mmsi % Colors.length]!

const createLayer = (
  voyages: VesselTrip[],
  currentTime: number,
  trailLength: number
) => new TripsLayer<VesselTrip>({
    id: 'vessel-voyages',
    data: voyages,
    getPath: (trip) => trip.waypoints.map((point) => point.coordinates),
    getTimestamps: (trip) => trip.waypoints.map((point) => point.timestamp),
    getColor,
    currentTime,
    trailLength,
    fadeTrail: true,
    widthMinPixels: 3,
    capRounded: true,
    jointRounded: true,
    opacity: 0.9,
    pickable: true
})

export default createLayer
