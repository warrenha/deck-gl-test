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
import { useDatasets } from './useDatasets'
import { useVoyages } from './useVoyages'

import './Map.css'

setWorkerUrl(workerUrl)

const Map = () => {
    const container = useRef<HTMLDivElement>(null)
    const [map, setMap] = useState<MapLibreMap | null>(null)
    const [playing, setPlaying] = useState(true)
    const [datasetId, setDatasetId] = useState<string | null>(null)
    const { basemap, loading: basemapLoading, error: basemapError } = useBasemap()
    const { datasets, loading: datasetsLoading, error: datasetsError } = useDatasets()
    const voyageState = useVoyages(datasetId)
    const selectedDataset = datasets.find((d) => d.id === datasetId) ?? null
    const voyagesLoaded = voyageState.dataset?.id === datasetId
    const voyages = voyagesLoaded ? voyageState.voyages : []
    const datasetInfo = voyagesLoaded ? voyageState.datasetInfo : null
    const datasetLegend = voyagesLoaded ? voyageState.datasetLegend : []
    const loading = datasetsLoading || voyageState.loading || Boolean(
        selectedDataset && !voyagesLoaded && !voyageState.error
    )
    const error = datasetsError ?? voyageState.error

    useEffect(() => {
        setDatasetId((id) => id && datasets.some((d) => d.id === id) ? id : datasets[0]?.id ?? null)
    }, [datasets])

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
        if (!map || !selectedDataset) return

        map.fitBounds(selectedDataset.viewBounds ?? selectedDataset.bounds, { padding: 0 })
    }, [map, selectedDataset])

    return (
        <>
            {basemapLoading && <p className="loading-message map-message">Loading basemap…</p>}
            {basemapError && <p className="map-message map-message-error">{basemapError}</p>}
            <div className="map-container">
                <div className="map" ref={container} />
                <MapInfoOverlay
                    datasets={datasets}
                    datasetId={datasetId}
                    dataset={selectedDataset}
                    info={datasetInfo}
                    loading={loading}
                    error={error}
                    onDatasetChange={setDatasetId}
                />
                <MapLegendOverlay items={datasetLegend} />
            </div>
            {map && (
                <>
                    <LayerInspector map={map} />
                    <VesselTripsOverlay map={map} voyages={voyages} playing={playing} />
                    <MapControls map={map} playing={playing} onPlayingChange={setPlaying} />
                </>
            )}
            <VesselFlagChart datasetId={datasetId} />
            <VesselTypeSunburst datasetId={datasetId} />
        </>
    )
}

export default Map
