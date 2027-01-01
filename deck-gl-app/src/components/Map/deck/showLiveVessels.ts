import { ScatterplotLayer, TextLayer, TripsLayer } from 'deck.gl'

import { LiveTrailSeconds, liveVesselExpiresAt } from '../../../liveTracks'
import { getVesselTooltip } from './getTooltip'
import getVesselColor from './getVesselColor'

import type { MapLibreOverlay, PickingInfo } from 'deck.gl'
import type { LiveVessel } from '../../../types/LiveVessel'

const PositionMarker = '■'
const MarkerCharacterSet = [PositionMarker]

const hasTrail = (v: LiveVessel): boolean => {
    const first = v.waypoints[0]?.coordinates
    return Boolean(first && v.waypoints.some(({ coordinates: [lon, lat] }) => lon !== first[0] || lat !== first[1]))
}

const markerAlpha = (v: LiveVessel, now: number): number => {
    const expiresAt = liveVesselExpiresAt(v)
    const lifetime = expiresAt - (v.lastStationaryAt ?? v.timestamp)
    return Math.round(190 * Math.min(1, 2 * (expiresAt - now) / lifetime))
}

const showLiveVessels = (overlay: MapLibreOverlay, vessels: LiveVessel[]) => {
    const trails = vessels.filter(hasTrail)
    const moving = vessels.filter((v) => v.lastStationaryAt === undefined)
    const stationary = vessels.filter((v) => v.lastStationaryAt !== undefined)
    const expiresAt = vessels.reduce((latest, v) => Math.max(latest, liveVesselExpiresAt(v)), 0)
    const timeOrigin = Date.now()
    // TripsLayer stores timestamps as float32, so use seconds relative to this batch.
    const seconds = (timestamp: number) => (timestamp - timeOrigin) / 1_000
    let timer: ReturnType<typeof setInterval> | undefined

    const draw = (): void => {
        const now = Date.now()
        if (now >= expiresAt) {
            overlay.setProps({ layers: [] })
            clearInterval(timer)
            return
        }

        overlay.setProps({ layers: [
            new TripsLayer<LiveVessel>({
                id: 'live-vessel-trails',
                data: trails,
                getPath: (v) => v.waypoints.map((p) => p.coordinates),
                getTimestamps: (v) => v.waypoints.map((p) => seconds(p.timestamp)),
                getColor: getVesselColor,
                currentTime: seconds(now),
                trailLength: LiveTrailSeconds,
                fadeTrail: true,
                widthMinPixels: 3,
                capRounded: true,
                jointRounded: true,
                opacity: 0.9,
                pickable: true
            }),
            new ScatterplotLayer<LiveVessel>({
                id: 'live-stationary-vessels',
                data: stationary.filter((v) => now < liveVesselExpiresAt(v)),
                getPosition: (v) => v.position.coordinates,
                getFillColor: (v) => [...getVesselColor(v), markerAlpha(v, now)],
                getRadius: 2.5,
                radiusUnits: 'pixels',
                pickable: true
            }),
            new TextLayer<LiveVessel>({
                id: 'live-vessel-positions',
                data: moving.filter((v) => now < liveVesselExpiresAt(v)),
                characterSet: MarkerCharacterSet,
                getText: () => PositionMarker,
                getPosition: (v) => v.position.coordinates,
                getColor: getVesselColor,
                getSize: 8,
                sizeUnits: 'pixels',
                pickable: true
            })
        ] })
    }

    overlay.setProps({
        getTooltip: ({ object }: PickingInfo<LiveVessel>) => object
            ? getVesselTooltip(object, object.position.speedOverGroundKnots, object.position.observedAt)
            : null
    })
    if (timeOrigin < expiresAt) timer = setInterval(draw, 250)
    draw()

    return () => clearInterval(timer)
}

export default showLiveVessels
