import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'

import DeckGlOverlay from './DeckGlOverlay'
import MapControls from './controls/MapControls'

import './Map.css'

import type { LngLatBoundsLike } from 'maplibre-gl'

const englishChannelBounds: LngLatBoundsLike = [[-6.5, 48.2], [4.5, 52.2]]

setWorkerUrl(workerUrl)

function Map() {
    const container = useRef<HTMLDivElement>(null)
    const [map, setMap] = useState<MapLibreMap | null>(null)

    useEffect(() => {
        if (!container.current) return

        const instance = new MapLibreMap({
            container: container.current,
            style: 'https://tiles.openwaters.io/seamap/style.json',
            bounds: englishChannelBounds,
            fitBoundsOptions: { padding: 24 },
            cooperativeGestures: true
        })
        setMap(instance)

        return () => {
            instance.remove()
        }
    }, [])

    return (
        <>
            <div className="map" ref={container} />
            {map && (
                <>
                    <DeckGlOverlay map={map} />
                    <MapControls map={map} />
                </>
            )}
        </>
    )
}

export default Map
