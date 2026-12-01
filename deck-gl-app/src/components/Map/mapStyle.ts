import type { AllLayoutProperties, AllPaintProperties, Map as MapLibreMap } from 'maplibre-gl'
import type { StyleOverrides } from '../../types/Basemap'

export function applyMapStyleOverrides(
    map: MapLibreMap,
    overrides: StyleOverrides,
    hideLayers: string[]
): void {
    for (const [layerId, layerOverrides] of Object.entries(overrides)) {
        if (!map.getLayer(layerId)) continue

        for (const override of layerOverrides) {
            if (override.propertyType === 'paint') {
                const property = override.property as keyof AllPaintProperties
                const value = override.value as AllPaintProperties[typeof property]
                map.setPaintProperty(layerId, property, value)
            } else {
                const property = override.property as keyof AllLayoutProperties
                const value = override.value as AllLayoutProperties[typeof property]
                map.setLayoutProperty(layerId, property, value)
            }
        }
    }

    for (const layerId of hideLayers) {
        if (map.getLayer(layerId)) map.setLayoutProperty(layerId, 'visibility', 'none')
    }
}
