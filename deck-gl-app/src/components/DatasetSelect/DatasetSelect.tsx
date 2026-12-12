import './DatasetSelect.css'

import type { Dataset } from '../../types/Dataset'

type Props = {
    datasets: Dataset[]
    datasetId: string | null
    onDatasetChange: (id: string) => void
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
    const { datasets, datasetId } = props

    if (datasets.length === 0) return null

    return (
        <label className="dataset-select">
            <span>Dataset</span>
            <select value={datasetId ?? ''} onChange={(e) => props.onDatasetChange(e.target.value)}>
                {datasets.map((d) => (
                    <option key={d.id} value={d.id}>{getDatasetLabel(d, datasets)}</option>
                ))}
            </select>
        </label>
    )
}

export default DatasetSelect
