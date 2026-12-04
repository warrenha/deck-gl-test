import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'

import DatasetStatus from './DatasetStatus'
import LayerInspector from './LayerInspector'
import MapControls from './controls/MapControls'
import VesselTripsOverlay from './deck/VesselTripsOverlay'

import { applyMapStyleOverrides } from './mapStyle'
import { useBasemap } from './useBasemap'
import { useVoyages } from './useVoyages'

import './Map.css'

setWorkerUrl(workerUrl)

const Map = () => {
    const container = useRef<HTMLDivElement>(null)
    const [map, setMap] = useState<MapLibreMap | null>(null)
    const { basemap, loading: basemapLoading, error: basemapError } = useBasemap()
    const { dataset, voyages, loading, error } = useVoyages()

    useEffect(() => {
        if (!container.current || !basemap) return

        const instance = new MapLibreMap({
            container: container.current,
            style: basemap.styleUrl,
            bounds: basemap.bounds,
            fitBoundsOptions: { padding: basemap.padding },
            cooperativeGestures: true
        })
        instance.on('style.load', () => applyMapStyleOverrides(
            instance,
            basemap.styleOverrides,
            basemap.styleHideLayers
        ))
        setMap(instance)

        return () => {
            instance.remove()
        }
    }, [basemap])

    useEffect(() => {
        if (!map || !dataset || !basemap) return

        map.fitBounds(dataset.bounds, { padding: basemap.padding })
    }, [basemap, dataset, map])

    return (
        <>
            <DatasetStatus
                dataset={dataset}
                loading={loading}
                error={error}
                voyageCount={voyages.length}
            />
            {basemapLoading && <p className="map-message">Loading basemap…</p>}
            {basemapError && <p className="map-message map-message-error">{basemapError}</p>}
            <div className="map" ref={container} />
            {map && (
                <>
                    <LayerInspector map={map} />
                    <VesselTripsOverlay map={map} voyages={voyages} />
                    <MapControls map={map} />
                </>
            )}
        </>
    )
}

export default Map
