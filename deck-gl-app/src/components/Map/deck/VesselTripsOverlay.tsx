import { MapLibreOverlay } from 'deck.gl'
import { useEffect, useRef } from 'react'

import createHeatmapLayer from './createHeatmapLayer'
import createLayer from './createLayer'
import createStationaryLayer from './createStationaryLayer'
import getTooltip from './getTooltip'
import prepareReplayVoyages from './prepareReplayVoyages'
import showLiveVessels from './showLiveVessels'
import './VesselTripsOverlay.css'

import type { Map as MapLibreMap } from 'maplibre-gl'
import type { LiveVessel } from '../../../types/LiveVessel'
import type { VesselTrip } from '../../../types/VesselTrip'

type Props = {
    map: MapLibreMap
    voyages: VesselTrip[]
    liveVessels?: LiveVessel[]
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
    const { map, voyages, liveVessels, playing, heatmap, trailLengthMultiplier } = props
    const overlayRef = useRef<MapLibreOverlay | null>(null)
    const playingRef = useRef(playing)

    useEffect(() => {
        playingRef.current = playing
    }, [playing])

    useEffect(() => {
        const overlay = new MapLibreOverlay({ interleaved: false })
        map.addControl(overlay)
        overlayRef.current = overlay

        return () => {
            overlayRef.current = null
            if (map.hasControl(overlay)) map.removeControl(overlay)
        }
    }, [map])

    useEffect(() => {
        const overlay = overlayRef.current
        if (!overlay) return

        if (liveVessels) return showLiveVessels(overlay, liveVessels)

        if (heatmap) {
            overlay.setProps({
                layers: voyages.length > 0 ? [createHeatmapLayer(voyages)] : [],
                getTooltip: undefined
            })
            return
        }

        const [start, end] = getTimeRange(voyages)
        const hasVoyages = Number.isFinite(start) && Number.isFinite(end)
        const range = hasVoyages ? Math.max(end - start, 1) : 1
        const trailLength = BaseTrailLengthSeconds * trailLengthMultiplier
        const { moving, stationary } = prepareReplayVoyages(voyages)
        let currentTime = start
        const getLayers = () => [
            createLayer(moving, currentTime, trailLength),
            createStationaryLayer(stationary, currentTime)
        ]

        overlay.setProps({
            layers: hasVoyages ? getLayers() : [],
            getTooltip: (info) => getTooltip(info, currentTime)
        })
        let previousFrameTime: number | undefined
        let animationFrame: number | undefined

        const animate = (time: number): void => {
            previousFrameTime ??= time
            const elapsedSeconds = (time - previousFrameTime) / 1_000
            previousFrameTime = time

            if (playingRef.current) {
                currentTime = start + ((currentTime - start) + elapsedSeconds * PlaybackRate) % range
                overlay.setProps({ layers: getLayers() })
            }
            animationFrame = requestAnimationFrame(animate)
        }

        if (hasVoyages) animationFrame = requestAnimationFrame(animate)

        return () => {
            if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
        }
    }, [heatmap, liveVessels, map, trailLengthMultiplier, voyages])

    return null
}

export default VesselTripsOverlay
