import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'

import MapControls from './controls/MapControls'
import VesselTripsOverlay from './VesselTripsOverlay'
import VoyageControls from './VoyageControls'

import { applyMapStyleOverrides } from './mapStyle'
import { useBasemap } from './useBasemap'
import { useVoyages } from './useVoyages'

import './Map.css'

const today = new Date().toISOString().slice(0, 10)

setWorkerUrl(workerUrl)

function Map() {
    const container = useRef<HTMLDivElement>(null)
    const [map, setMap] = useState<MapLibreMap | null>(null)
    const [date, setDate] = useState(today)
    const { basemap, loading: basemapLoading, error: basemapError } = useBasemap()
    const { voyages, loading, error } = useVoyages(date)

    useEffect(() => {
        if (!container.current || !basemap) return

        const instance = new MapLibreMap({
            container: container.current,
            style: basemap.styleUrl,
            bounds: basemap.bounds,
            fitBoundsOptions: { padding: basemap.padding },
            cooperativeGestures: true
        })
        instance.on('style.load', () => applyMapStyleOverrides(instance, basemap.styleOverrides))
        setMap(instance)

        return () => {
            instance.remove()
        }
    }, [basemap])

    return (
        <>
            <VoyageControls
                date={date}
                loading={loading}
                error={error}
                voyageCount={voyages.length}
                onDateChange={setDate}
            />
            {basemapLoading && <p className="map-message">Loading basemap…</p>}
            {basemapError && <p className="map-message map-message-error">{basemapError}</p>}
            <div className="map" ref={container} />
            {map && (
                <>
                    <VesselTripsOverlay map={map} voyages={voyages} />
                    <MapControls map={map} />
                </>
            )}
        </>
    )
}

export default Map
