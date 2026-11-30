import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'

import VesselTripsOverlay from './VesselTripsOverlay'
import VoyageControls from './VoyageControls'
import MapControls from './controls/MapControls'
import { applySeaMapStyleOverrides } from './seaMapStyle'
import { useVoyages } from './useVoyages'

import './Map.css'

import type { LngLatBoundsLike } from 'maplibre-gl'

const englishChannelBounds: LngLatBoundsLike = [[-6.5, 48.2], [4.5, 52.2]]
const today = new Date().toISOString().slice(0, 10)

setWorkerUrl(workerUrl)

function Map() {
    const container = useRef<HTMLDivElement>(null)
    const [map, setMap] = useState<MapLibreMap | null>(null)
    const [date, setDate] = useState(today)
    const [replay, setReplay] = useState(0)
    const { voyages, loading, error } = useVoyages(date)

    useEffect(() => {
        if (!container.current) return

        const instance = new MapLibreMap({
            container: container.current,
            style: 'https://tiles.openwaters.io/seamap/style.json',
            bounds: englishChannelBounds,
            fitBoundsOptions: { padding: 24 },
            cooperativeGestures: true
        })
        instance.on('style.load', () => applySeaMapStyleOverrides(instance))
        setMap(instance)

        return () => {
            instance.remove()
        }
    }, [])

    return (
        <>
            <VoyageControls
                date={date}
                loading={loading}
                error={error}
                voyageCount={voyages.length}
                onDateChange={setDate}
                onReplay={() => setReplay((value) => value + 1)}
            />
            <div className="map" ref={container} />
            {map && (
                <>
                    <VesselTripsOverlay map={map} voyages={voyages} replay={replay} />
                    <MapControls map={map} />
                </>
            )}
        </>
    )
}

export default Map
