import { MapLibreOverlay, TripsLayer } from 'deck.gl'
import { useEffect } from 'react'

import type { PickingInfo } from 'deck.gl'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { VesselTrip } from '../../types/VesselTrip'

type Props = {
    map: MapLibreMap
    voyages: VesselTrip[]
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
const TrailFraction = 0.25
const TooltipStyle: Partial<CSSStyleDeclaration> = { whiteSpace: 'pre-line' }

const getColor = (trip: VesselTrip): [number, number, number] => Colors[trip.mmsi % Colors.length]!

const getFlag = (code: string | null): string => {
    if (!code || !/^[A-Za-z]{2}$/.test(code)) return ''

    return [...code.toUpperCase()]
        .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
        .join('')
}

const getTooltip = ({ object }: PickingInfo<VesselTrip>) => {
    if (!object) return null

    const flag = getFlag(object.flag)
    const name = object.name ?? `MMSI ${object.mmsi}`
    const lines = [flag ? `${flag} ${name}` : name]

    if (object.shipTypeDescription) {
        const code = object.shipType === null ? '' : ` (${object.shipType})`
        lines.push(`Type: ${object.shipTypeDescription}${code}`)
    } else if (object.shipType !== null) {
        lines.push(`Type code: ${object.shipType}`)
    }

    if (object.shipTypeGroup) lines.push(`Group: ${object.shipTypeGroup}`)
    if (object.destination) lines.push(`Destination: ${object.destination}`)

    return { text: lines.join('\n'), style: TooltipStyle }
}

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
    fadeTrail: true,
    widthMinPixels: 3,
    capRounded: true,
    jointRounded: true,
    opacity: 0.9,
    pickable: true
})

function VesselTripsOverlay(props: Props) {
    const { map, voyages } = props

    useEffect(() => {
        const [start, end] = getTimeRange(voyages)
        const hasVoyages = Number.isFinite(start) && Number.isFinite(end)
        const range = hasVoyages ? Math.max(end - start, 1) : 1
        const trailLength = Math.max(60, range * TrailFraction)
        const overlay = new MapLibreOverlay({
            interleaved: false,
            layers: hasVoyages ? [createLayer(voyages, start, trailLength)] : [],
            getTooltip
        })
        let animationFrame: number | undefined
        let animationStart: number | undefined

        map.addControl(overlay)

        const animate = (time: number): void => {
            animationStart ??= time
            const progress = ((time - animationStart) % AnimationDurationMilliseconds) /
                AnimationDurationMilliseconds
            const currentTime = start + range * progress

            overlay.setProps({ layers: [createLayer(voyages, currentTime, trailLength)] })
            animationFrame = requestAnimationFrame(animate)
        }

        if (hasVoyages) animationFrame = requestAnimationFrame(animate)

        return () => {
            if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
            if (map.hasControl(overlay)) map.removeControl(overlay)
        }
    }, [map, voyages])

    return null
}

export default VesselTripsOverlay
