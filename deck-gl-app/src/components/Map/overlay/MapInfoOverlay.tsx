import './MapInfoOverlay.css'

import type { Dataset } from '../../../types/Dataset'
import type { DatasetInfo } from '../../../types/DatasetInfo'

type Props = {
    dataset: Dataset | null
    info: DatasetInfo | null
    loading: boolean
    error: string | null
}

const DateFormatter = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric'
})
const TimeFormatter = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    timeZone: 'UTC'
})
const CountFormatter = new Intl.NumberFormat('en', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
    notation: 'compact'
})

const formatCount = (value: number): string => value >= 1_000 ? CountFormatter.format(value) : String(value)

const formatPeriod = (info: DatasetInfo): string | null => {
    if (!info.startTime || !info.endTime) return null
    const start = new Date(info.startTime)

    return `Trips are taken from ${DateFormatter.format(start)}`
}

const formatTime = (info: DatasetInfo): string | null => {
    if (!info.startTime || !info.endTime) return null
    const start = new Date(info.startTime)
    const end = new Date(info.endTime)

    return `${TimeFormatter.format(start)} – ${TimeFormatter.format(end)}`
}

const MapInfoOverlay = (props: Props) => {
    const { dataset, info, loading, error } = props
    const period = info ? formatPeriod(info) : null
    const time = info ? formatTime(info) : null

    return (
        <section className="map-info-overlay" aria-label="AIS dataset information">
            <h1>{dataset?.locationName ?? 'AIS vessel trips'}</h1>
            {loading && <p className="loading-message">Loading voyage data…</p>}
            {error && <p className="map-info-overlay__error">{error}</p>}
            {!loading && !error && period && <p>{period}</p>}
            {!loading && !error && time && <p>{time}</p>}
            {!loading && !error && dataset && !period && <p>No voyage reports are available for this dataset.</p>}
            {!loading && !error && !dataset && <p>No AIS datasets are available.</p>}
            <p>
                Data source:{' '}
                <a href="https://openwaters.io/ais/" target="_blank" rel="noreferrer">Open Waters AIS</a>
            </p>
            {info && (
                <div className="map-info-overlay__metrics">
                    <div>
                        <span className="map-info-overlay__metric-label">No. of vessels</span>
                        <strong>{formatCount(info.vesselCount)}</strong>
                    </div>
                    <div>
                        <span className="map-info-overlay__metric-label">No. of countries</span>
                        <strong>{formatCount(info.countryCount)}</strong>
                    </div>
                </div>
            )}
        </section>
    )
}

export default MapInfoOverlay
