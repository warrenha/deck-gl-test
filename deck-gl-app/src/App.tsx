import { useEffect, useState } from 'react'

import DatasetSelect from './components/DatasetSelect/DatasetSelect'
import Map from './components/Map/Map'

import { useDatasetStats } from './hooks/useDatasetStats'
import { useDatasets } from './hooks/useDatasets'

import type { ReactElement } from 'react'

const CountFormatter = new Intl.NumberFormat()
const UtcTimeFormatter = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC'
})

const formatPositionTime = (value?: string): ReactElement | string => value
    ? <time dateTime={value} title={value}>{UtcTimeFormatter.format(new Date(value))}</time>
    : '—'

const App = (): ReactElement => {
    const [datasetId, setDatasetId] = useState<string | null>(null)
    const { datasets, loading, error } = useDatasets()
    const stats = useDatasetStats()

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
            <section className="dataset-stats" aria-labelledby="dataset-stats-title">
                <h2 id="dataset-stats-title">Dataset statistics</h2>
                {stats.loading && <p className="loading-message" role="status">Loading dataset statistics…</p>}
                {stats.error && <p role="status">{stats.error}</p>}
                {!stats.loading && !stats.error && stats.rows.length === 0 && <p>No ready datasets.</p>}
                {stats.rows.length > 0 && (
                    <div className="dataset-stats__scroll">
                        <table aria-labelledby="dataset-stats-title">
                            <thead>
                                <tr>
                                    <th scope="col">Dataset ID</th>
                                    <th scope="col">Location</th>
                                    <th scope="col">Date (UTC)</th>
                                    <th scope="col">First position (UTC)</th>
                                    <th scope="col">Last position (UTC)</th>
                                    <th scope="col">Voyages</th>
                                    <th scope="col">Vessels</th>
                                    <th scope="col">Flags</th>
                                    <th scope="col">Position reports</th>
                                </tr>
                            </thead>
                            <tbody>
                                {stats.rows.map((row) => (
                                    <tr key={row.id}>
                                        <th scope="row">{row.id}</th>
                                        <td>{row.locationName}</td>
                                        <td><time dateTime={row.voyageDate}>{row.voyageDate}</time></td>
                                        <td>{formatPositionTime(row.firstPositionAt)}</td>
                                        <td>{formatPositionTime(row.lastPositionAt)}</td>
                                        <td>{CountFormatter.format(row.voyageCount)}</td>
                                        <td>{CountFormatter.format(row.vesselCount)}</td>
                                        <td>{CountFormatter.format(row.flagCount)}</td>
                                        <td>{CountFormatter.format(row.positionCount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            <div className="map-footer-space" aria-hidden="true" />
        </main>
    )
}

export default App
