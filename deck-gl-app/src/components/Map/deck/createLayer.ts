import { TripsLayer } from 'deck.gl'

import getVesselColor from './getVesselColor'

import type { MovingTrack } from './prepareReplayVoyages'

const createLayer = (
    tracks: MovingTrack[],
    currentTime: number,
    trailLength: number
) => new TripsLayer<MovingTrack>({
    id: 'vessel-voyages',
    data: tracks,
    getPath: (track) => track.waypoints.map((point) => point.coordinates),
    getTimestamps: (track) => track.waypoints.map((point) => point.timestamp),
    getColor: (track) => getVesselColor(track.trip),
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
