import { TripsLayer } from 'deck.gl'

import type { VesselTrip } from '../../../types/VesselTrip'

const DefaultColor: [number, number, number] = [128, 128, 128]

const getColor = (trip: VesselTrip): [number, number, number] => {
    const match = /^#([0-9A-Fa-f]{6})$/.exec(trip.color)

    if (!match) return DefaultColor

    const value = Number.parseInt(match[1]!, 16)
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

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
    widthMinPixels: 3.5,
    capRounded: true,
    jointRounded: true,
    opacity: 0.9,
    pickable: true
})

export default createLayer
