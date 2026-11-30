import type { Map as MapLibreMap } from 'maplibre-gl'

const SeaColor = '#e9f7ff'
const ContourColor = '#d8e8f0'

export function applySeaMapStyleOverrides(map: MapLibreMap): void {
    if (map.getLayer('depth-areas')) {
        map.setPaintProperty('depth-areas', 'fill-color', SeaColor)
        map.setPaintProperty('depth-areas', 'fill-opacity', 1)
    }

    if (map.getLayer('contour-lines')) {
        map.setPaintProperty('contour-lines', 'line-color', ContourColor)
        map.setPaintProperty('contour-lines', 'line-width', 0.8)
    }

    if (map.getLayer('soundings')) {
        map.setLayoutProperty('soundings', 'visibility', 'none')
    }
}
