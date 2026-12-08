import { useEffect, useState } from 'react'

import DatasetSelect from './components/DatasetSelect/DatasetSelect'
import Map from './components/Map/Map'

import { useDatasets } from './hooks/useDatasets'

import type { ReactElement } from 'react'

const App = (): ReactElement => {
    const [datasetId, setDatasetId] = useState<string | null>(null)
    const { datasets, loading, error } = useDatasets()

    useEffect(() => {
        const defaultId = datasets.find((d) => d.isDefault)?.id ?? datasets[0]?.id ?? null

        setDatasetId((id) => id && datasets.some((d) => d.id === id) ? id : defaultId)
    }, [datasets])

    return (
        <main>
            <header className="page-header">
                <div className="page-header__copy">
                    <h1>MapLibre + deck.gl example</h1>
                    <p>
                        Animated AIS vessel voyages rendered with deck.gl’s TripsLayer, shown above MapLibre with an
                        Open Waters basemap.
                    </p>
                </div>
                <DatasetSelect datasets={datasets} datasetId={datasetId} onDatasetChange={setDatasetId} />
            </header>
            <Map
                datasets={datasets}
                datasetId={datasetId}
                datasetsLoading={loading}
                datasetsError={error}
            />
            <div className="map-footer-space" aria-hidden="true" />
        </main>
    )
}

export default App
