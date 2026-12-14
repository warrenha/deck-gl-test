import { MapLibreOverlay } from 'deck.gl'
import { useEffect, useRef } from 'react'

import createHeatmapLayer from './createHeatmapLayer'
import createLayer from './createLayer'
import getTooltip from './getTooltip'
import './VesselTripsOverlay.css'

import type { Map as MapLibreMap } from 'maplibre-gl'
import type { VesselTrip } from '../../../types/VesselTrip'

type Props = {
    map: MapLibreMap
    voyages: VesselTrip[]
    playing: boolean
    heatmap: boolean
    trailLengthMultiplier: number
}

const PlaybackRate = 240
const BaseTrailLengthSeconds = 15 * 60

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

const VesselTripsOverlay = (props: Props) => {
    const { map, voyages, playing, heatmap, trailLengthMultiplier } = props
    const playingRef = useRef(playing)

    useEffect(() => {
        playingRef.current = playing
    }, [playing])

    useEffect(() => {
        const overlay = new MapLibreOverlay({ interleaved: false })
        let animationFrame: number | undefined

        const cleanup = (): void => {
            if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
            if (map.hasControl(overlay)) map.removeControl(overlay)
        }

        if (heatmap) {
            overlay.setProps({ layers: voyages.length > 0 ? [createHeatmapLayer(voyages)] : [] })
            map.addControl(overlay)
            return cleanup
        }

        const [start, end] = getTimeRange(voyages)
        const hasVoyages = Number.isFinite(start) && Number.isFinite(end)
        const range = hasVoyages ? Math.max(end - start, 1) : 1
        const trailLength = BaseTrailLengthSeconds * trailLengthMultiplier
        let currentTime = start

        overlay.setProps({
            layers: hasVoyages ? [createLayer(voyages, start, trailLength)] : [],
            getTooltip: (info) => getTooltip(info, currentTime)
        })
        let previousFrameTime: number | undefined

        map.addControl(overlay)

        const animate = (time: number): void => {
            previousFrameTime ??= time
            const elapsedSeconds = (time - previousFrameTime) / 1_000
            previousFrameTime = time

            if (playingRef.current) {
                currentTime = start + ((currentTime - start) + elapsedSeconds * PlaybackRate) % range
                overlay.setProps({ layers: [createLayer(voyages, currentTime, trailLength)] })
            }
            animationFrame = requestAnimationFrame(animate)
        }

        if (hasVoyages) animationFrame = requestAnimationFrame(animate)

        return cleanup
    }, [heatmap, map, trailLengthMultiplier, voyages])

    return null
}

export default VesselTripsOverlay
