import type { Map as MapLibreMap } from 'maplibre-gl'

const SeaColor = '#e9f7ff'

export function applySeaMapStyleOverrides(map: MapLibreMap): void {
    if (!map.getLayer('depth-areas')) return

    map.setPaintProperty('depth-areas', 'fill-color', SeaColor)
    map.setPaintProperty('depth-areas', 'fill-opacity', 1)
}
