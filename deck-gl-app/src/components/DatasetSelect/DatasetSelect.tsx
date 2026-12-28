import './DatasetSelect.css'

import type { Dataset } from '../../types/Dataset'

type Props = {
    datasets: Dataset[]
    sourceId: string | null
    liveSourceId?: string
    onSourceChange: (id: string) => void
}

const DateFormatter = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric'
})

const getDatasetLabel = (dataset: Dataset, datasets: Dataset[]): string => {
    const duplicateName = datasets.some((d) => d.id !== dataset.id && d.locationName === dataset.locationName)

    if (!duplicateName) return dataset.locationName

    const label = `${dataset.locationName} — ${DateFormatter.format(new Date(dataset.voyageDate))}`
    const sameDay = datasets.some((d) =>
        d.id !== dataset.id && d.locationName === dataset.locationName && d.voyageDate === dataset.voyageDate
    )
    return sameDay ? `${label} (#${dataset.id})` : label
}

const DatasetSelect = (props: Props) => {
    const { datasets, sourceId, liveSourceId } = props

    if (datasets.length === 0 && !liveSourceId) return null

    return (
        <label className="dataset-select">
            <span>{liveSourceId ? 'Data source' : 'Dataset'}</span>
            <select value={sourceId ?? ''} onChange={(e) => props.onSourceChange(e.target.value)}>
                {sourceId === null && <option value="" disabled>Select a source</option>}
                {liveSourceId && <option value={liveSourceId}>Live</option>}
                {datasets.map((d) => (
                    <option key={d.id} value={d.id}>{getDatasetLabel(d, datasets)}</option>
                ))}
            </select>
        </label>
    )
}

export default DatasetSelect
