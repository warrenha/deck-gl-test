import { Popup } from 'maplibre-gl'
import { useEffect } from 'react'

import './LayerInspector.css'

import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'

type Props = {
    map: MapLibreMap
}

const QueryRadiusPixels = 3

const createPopupContent = (layerIds: string[]): HTMLElement => {
    const content = document.createElement('div')
    const title = document.createElement('strong')

    content.className = 'layer-inspector'
    title.textContent = 'Rendered layers'
    content.appendChild(title)

    if (layerIds.length === 0) {
        const empty = document.createElement('p')
        empty.textContent = 'No queryable feature layers at this point.'
        content.appendChild(empty)
        return content
    }

    const description = document.createElement('div')
    const list = document.createElement('ol')

    description.className = 'layer-inspector-description'
    description.textContent = 'Top to bottom'

    for (const layerId of layerIds) {
        const item = document.createElement('li')
        item.textContent = layerId
        list.appendChild(item)
    }

    content.append(description, list)
    return content
}

const LayerInspector = (props: Props) => {
    const { map } = props

    useEffect(() => {
        let popup: Popup | undefined

        const inspectLayers = (event: MapMouseEvent): void => {
            const { x, y } = event.point
            const area: [[number, number], [number, number]] = [
                [x - QueryRadiusPixels, y - QueryRadiusPixels],
                [x + QueryRadiusPixels, y + QueryRadiusPixels]
            ]
            const features = map.queryRenderedFeatures(area)
            const layerIds = [...new Set(features.map((feature) => feature.layer.id))]

            popup?.remove()
            popup = new Popup({ maxWidth: '320px' })
                .setLngLat(event.lngLat)
                .setDOMContent(createPopupContent(layerIds))
                .addTo(map)
        }

        map.on('click', inspectLayers)

        return () => {
            map.off('click', inspectLayers)
            popup?.remove()
        }
    }, [map])

    return null
}

export default LayerInspector
