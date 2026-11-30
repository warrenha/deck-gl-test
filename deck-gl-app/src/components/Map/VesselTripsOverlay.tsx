import { MapLibreOverlay, PathLayer, TripsLayer } from 'deck.gl'
import { useEffect } from 'react'

import type { PickingInfo } from 'deck.gl'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { VesselTrip } from '../../types/VesselTrip'

type Props = {
    map: MapLibreMap
    voyages: VesselTrip[]
    replay: number
}

const Colors: [number, number, number][] = [
    [230, 57, 70],
    [29, 78, 216],
    [0, 128, 96],
    [245, 130, 32],
    [126, 71, 196],
    [0, 139, 190]
]

const AnimationDurationMilliseconds = 30_000

const getColor = (trip: VesselTrip): [number, number, number] => Colors[trip.mmsi % Colors.length]!

const createCompletePathsLayer = (voyages: VesselTrip[]) => new PathLayer<VesselTrip>({
    id: 'complete-vessel-voyages',
    data: voyages,
    getPath: (trip) => trip.waypoints.map((point) => point.coordinates),
    getColor,
    widthMinPixels: 2,
    capRounded: true,
    jointRounded: true,
    opacity: 0.2,
    pickable: false
})

const getTimeRange = (voyages: VesselTrip[]): [number, number] => {
    let start = Number.POSITIVE_INFINITY
    let end = Number.NEGATIVE_INFINITY

    for (const trip of voyages) {
        for (const point of trip.waypoints) {
            start = Math.min(start, point.timestamp)
            end = Math.max(end, point.timestamp)
        }
    }

    return [start, end]
}

const createLayer = (voyages: VesselTrip[], currentTime: number, trailLength: number) => new TripsLayer<VesselTrip>({
    id: 'vessel-voyages',
    data: voyages,
    getPath: (trip) => trip.waypoints.map((point) => point.coordinates),
    getTimestamps: (trip) => trip.waypoints.map((point) => point.timestamp),
    getColor,
    currentTime,
    trailLength,
    fadeTrail: false,
    widthMinPixels: 3,
    capRounded: true,
    jointRounded: true,
    opacity: 0.9,
    pickable: true
})

function VesselTripsOverlay(props: Props) {
    const { map, voyages, replay } = props

    useEffect(() => {
        const [start, end] = getTimeRange(voyages)
        const hasVoyages = Number.isFinite(start) && Number.isFinite(end)
        const range = hasVoyages ? Math.max(end - start, 1) : 1
        const trailLength = range + 1
        const completePathsLayer = createCompletePathsLayer(voyages)
        const overlay = new MapLibreOverlay({
            interleaved: false,
            layers: hasVoyages ? [completePathsLayer, createLayer(voyages, start, trailLength)] : [],
            getTooltip: ({ object }: PickingInfo<VesselTrip>) => {
                if (!object) return null

                const vessel = object.name ?? `MMSI ${object.mmsi}`
                return object.destination ? `${vessel} → ${object.destination}` : vessel
            }
        })
        let animationFrame: number | undefined
        let animationStart: number | undefined

        map.addControl(overlay)

        const animate = (time: number): void => {
            animationStart ??= time
            const progress = Math.min((time - animationStart) / AnimationDurationMilliseconds, 1)
            const currentTime = start + range * progress

            overlay.setProps({ layers: [completePathsLayer, createLayer(voyages, currentTime, trailLength)] })
            if (progress < 1) animationFrame = requestAnimationFrame(animate)
        }

        if (hasVoyages) animationFrame = requestAnimationFrame(animate)

        return () => {
            if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
            if (map.hasControl(overlay)) map.removeControl(overlay)
        }
    }, [map, voyages, replay])

    return null
}

export default VesselTripsOverlay
