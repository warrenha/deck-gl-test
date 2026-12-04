import { MapLibreOverlay, TripsLayer } from 'deck.gl'
import { useEffect } from 'react'

import './VesselTripsOverlay.css'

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

const getColor = (trip: VesselTrip): [number, number, number] => Colors[trip.mmsi % Colors.length]!

const escapeHtml = (value: string): string => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')

const getFieldHtml = (label: string, value: string): string => `
    <div class="vessel-tooltip__field">
        <span class="vessel-tooltip__label">${label}:</span>
        <span class="vessel-tooltip__value">${escapeHtml(value)}</span>
    </div>
`

const getFlagCode = (code: string | null): string => {
    if (!code || !/^[A-Za-z]{2}$/.test(code)) return ''

    return code.toLowerCase()
}

const getTooltip = ({ object }: PickingInfo<VesselTrip>) => {
    if (!object) return null

    const flag = getFlagCode(object.flag)
    const name = escapeHtml(object.name ?? `MMSI ${object.mmsi}`)
    const flagHtml = flag ? `
        <img
            class="vessel-tooltip__flag"
            src="https://flagcdn.com/w40/${flag}.png"
            srcset="https://flagcdn.com/w80/${flag}.png 2x"
            width="40"
            alt="${flag.toUpperCase()} flag"
        >
    ` : ''
    const fields: string[] = []

    if (object.shipTypeDescription) {
        const code = object.shipType === null ? '' : ` (${object.shipType})`
        fields.push(getFieldHtml('Type', `${object.shipTypeDescription}${code}`))
    } else if (object.shipType !== null) {
        fields.push(getFieldHtml('Type code', String(object.shipType)))
    }

    if (object.shipTypeGroup) fields.push(getFieldHtml('Group', object.shipTypeGroup))
    if (object.destination) fields.push(getFieldHtml('Destination', object.destination))

    return {
        html: `
            <div class="vessel-tooltip">
                <div class="vessel-tooltip__heading">${flagHtml}<strong>${name}</strong></div>
                <div class="vessel-tooltip__fields">${fields.join('')}</div>
            </div>
        `
    }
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

const VesselTripsOverlay = (props: Props) => {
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
