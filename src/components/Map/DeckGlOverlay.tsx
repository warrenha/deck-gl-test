import { ColumnLayer, MapLibreOverlay } from 'deck.gl'
import { useEffect } from 'react'

import type { PickingInfo } from 'deck.gl'
import type { Map as MapLibreMap } from 'maplibre-gl'

type Location = {
    name: string
    coordinates: [number, number]
    size: number
    color: [number, number, number, number]
}

type Props = {
    map: MapLibreMap
}

const Locations: Location[] = [
    { name: 'Bath', coordinates: [-2.36, 51.38], size: 500, color: [255, 99, 71, 230] },
    { name: 'Bristol', coordinates: [-2.59, 51.45], size: 800, color: [65, 105, 225, 230] },
    { name: 'Cardiff', coordinates: [-3.18, 51.48], size: 1200, color: [50, 205, 50, 230] }
]

function DeckGlOverlay(props: Props) {
    const { map } = props

    useEffect(() => {
        const layer = new ColumnLayer<Location>({
            id: 'cities',
            data: Locations,
            getPosition: (d) => d.coordinates,
            getRadius: (d) => d.size,
            getElevation: (d) => d.size * 2,
            getFillColor: (d) => d.color,
            diskResolution: 32,
            extruded: true,
            pickable: true,
            radiusMinPixels: 4
        })
        const overlay = new MapLibreOverlay({
            interleaved: false,
            layers: [layer],
            getTooltip: ({ object }: PickingInfo<Location>) => object?.name ?? null
        })

        map.addControl(overlay)

        return () => {
            if (map.hasControl(overlay)) map.removeControl(overlay)
        }
    }, [map])

    return null
}

export default DeckGlOverlay
