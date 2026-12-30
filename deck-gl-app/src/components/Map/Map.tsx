import { AttributionControl, Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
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

import { useLiveFeed } from '../../hooks/useLiveFeed'
import './Map.css'
import { applyMapStyleOverrides } from './mapStyle'
import { useBasemap } from './useBasemap'
import { useVoyages } from './useVoyages'

import type { Dataset } from '../../types/Dataset'
import type { VesselTrip } from '../../types/VesselTrip'

type Props = {
    datasets: Dataset[]
    datasetId: string | null
    datasetsLoading: boolean
    datasetsError: string | null
    heatmap: boolean
    live: boolean
}

const HeatmapStyleUrl = 'https://styles.maptoolkit.org/dark.json'
const LiveBounds: Dataset['bounds'] = [-2, 49.2, 3.6, 52.2]
const MaptoolkitLogoUrl = 'https://docs.maptoolkit.org/images/maptoolkit-attribution.png'
const NoVoyages: VesselTrip[] = []

setWorkerUrl(workerUrl)

const Map = (props: Props) => {
    const { datasets, datasetId, datasetsLoading, datasetsError, heatmap, live } = props
    const container = useRef<HTMLDivElement>(null)
    const [map, setMap] = useState<MapLibreMap | null>(null)
    const [playing, setPlaying] = useState(true)
    const { basemap, loading: basemapLoading, error: basemapError } = useBasemap()
    const liveFeed = useLiveFeed(live)
    const voyageState = useVoyages(datasetId)
    const selectedDataset = datasets.find((d) => d.id === datasetId) ?? null
    const viewBounds = live ? LiveBounds : selectedDataset?.viewBounds ?? selectedDataset?.bounds
    const voyagesLoaded = voyageState.dataset?.id === datasetId
    const voyages = voyagesLoaded ? voyageState.voyages : NoVoyages
    const datasetInfo = voyagesLoaded ? voyageState.datasetInfo : null
    const datasetLegend = voyagesLoaded ? voyageState.datasetLegend : []
    const loading = datasetsLoading || voyageState.loading || Boolean(
        selectedDataset && !voyagesLoaded && !voyageState.error
    )
    const error = datasetsError ?? voyageState.error

    useEffect(() => {
        if (!container.current || !basemap) return

        const instance = new MapLibreMap({
            container: container.current,
            style: basemap.styleUrl,
            bounds: basemap.bounds,
            fitBoundsOptions: { padding: basemap.padding },
            attributionControl: false,
            cooperativeGestures: true
        })
        instance.on('style.load', () => {
            if (instance.getStyleUrl() !== HeatmapStyleUrl) {
                applyMapStyleOverrides(instance, basemap.styleOverrides, basemap.styleHideLayers)
            }
        })
        setMap(instance)

        return () => {
            instance.remove()
        }
    }, [basemap])

    useEffect(() => {
        if (!map || !basemap) return

        const styleUrl = heatmap ? HeatmapStyleUrl : basemap.styleUrl
        if (map.getStyleUrl() !== styleUrl) {
            map.setStyle(styleUrl, { diff: false })
        }
    }, [map, basemap, heatmap])

    useEffect(() => {
        if (!map) return

        const attribution = new AttributionControl(heatmap ? { compact: false } : undefined)
        map.addControl(attribution)

        if (!heatmap) {
            return () => {
                if (map.hasControl(attribution)) map.removeControl(attribution)
            }
        }

        const link = document.createElement('a')
        link.className = 'maplibregl-ctrl maptoolkit-logo'
        link.href = 'https://www.maptoolkit.org/'

        const image = document.createElement('img')
        image.src = MaptoolkitLogoUrl
        image.alt = 'Maptoolkit'
        image.height = 24
        link.append(image)

        const logo = { onAdd: () => link, onRemove: () => link.remove() }
        map.addControl(logo, 'bottom-right')

        return () => {
            if (map.hasControl(logo)) map.removeControl(logo)
            if (map.hasControl(attribution)) map.removeControl(attribution)
        }
    }, [map, heatmap])

    useEffect(() => {
        if (!map || !viewBounds) return

        map.fitBounds(viewBounds, { padding: 0 })
    }, [map, viewBounds])

    return (
        <>
            {basemapLoading && <p className="loading-message map-message">Loading basemap…</p>}
            {basemapError && <p className="map-message map-message-error">{basemapError}</p>}
            <div className={heatmap ? 'map-container map-container--heatmap' : 'map-container'}>
                <div className="map" ref={container} />
                <MapInfoOverlay
                    dataset={selectedDataset}
                    info={datasetInfo}
                    loading={loading}
                    error={error}
                    liveStatus={liveFeed?.status}
                />
                {!live && !heatmap && <MapLegendOverlay items={datasetLegend} />}
            </div>
            {map && (
                <>
                    <LayerInspector map={map} />
                    <VesselTripsOverlay
                        map={map}
                        voyages={voyages}
                        liveVessels={liveFeed?.vessels}
                        playing={playing}
                        heatmap={heatmap}
                        trailLengthMultiplier={selectedDataset?.trailLengthMultiplier ?? 1}
                    />
                    <MapControls
                        map={map}
                        playing={playing}
                        showPlayback={!live && !heatmap}
                        onPlayingChange={setPlaying}
                    />
                </>
            )}
            <VesselFlagChart datasetId={datasetId} />
            <VesselTypeSunburst datasetId={datasetId} />
        </>
    )
}

export default Map
