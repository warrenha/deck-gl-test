import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'

import VesselFlagChart from '../VesselFlagChart/VesselFlagChart'
import VesselTypeSunburst from '../VesselTypeSunburst/VesselTypeSunburst'
import LayerInspector from './LayerInspector'
import MapControls from './controls/MapControls'
import VesselTripsOverlay from './deck/VesselTripsOverlay'
import MapInfoOverlay from './overlay/MapInfoOverlay'
import MapLegendOverlay from './overlay/MapLegendOverlay'

import { applyMapStyleOverrides } from './mapStyle'
import { useBasemap } from './useBasemap'
import { useVoyages } from './useVoyages'

import './Map.css'

setWorkerUrl(workerUrl)

const Map = () => {
    const container = useRef<HTMLDivElement>(null)
    const [map, setMap] = useState<MapLibreMap | null>(null)
    const [playing, setPlaying] = useState(true)
    const { basemap, loading: basemapLoading, error: basemapError } = useBasemap()
    const { dataset, datasetInfo, datasetLegend, voyages, loading, error } = useVoyages()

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
        if (!map || !dataset) return

        map.fitBounds(dataset.viewBounds ?? dataset.bounds, { padding: 0 })
    }, [dataset, map])

    return (
        <>
            {basemapLoading && <p className="loading-message map-message">Loading basemap…</p>}
            {basemapError && <p className="map-message map-message-error">{basemapError}</p>}
            <div className="map-container">
                <div className="map" ref={container} />
                <MapInfoOverlay dataset={dataset} info={datasetInfo} loading={loading} error={error} />
                <MapLegendOverlay items={datasetLegend} />
            </div>
            {map && (
                <>
                    <LayerInspector map={map} />
                    <VesselTripsOverlay map={map} voyages={voyages} playing={playing} />
                    <MapControls map={map} playing={playing} onPlayingChange={setPlaying} />
                </>
            )}
            <VesselFlagChart datasetId={dataset?.id ?? null} />
            <VesselTypeSunburst datasetId={dataset?.id ?? null} />
        </>
    )
}

export default Map
