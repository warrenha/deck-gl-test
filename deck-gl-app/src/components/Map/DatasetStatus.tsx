import './DatasetStatus.css'

import type { Dataset } from '../../types/Dataset'

type Props = {
    dataset: Dataset | null
    loading: boolean
    error: string | null
    voyageCount: number
}

const DatasetStatus = (props: Props) => {
    const { dataset, loading, error, voyageCount } = props
    const status = loading
        ? 'Loading voyages…'
        : error ?? `${voyageCount} ${voyageCount === 1 ? 'voyage' : 'voyages'}`

    return (
        <div className="dataset-status">
            {dataset && <span>{dataset.locationName} ({dataset.voyageDate})</span>}
            <span className={error ? 'dataset-count dataset-count-error' : 'dataset-count'}>{status}</span>
        </div>
    )
}

export default DatasetStatus
