import HorizontalBarChart from './HorizontalBarChart'

import { useVesselFlagBreakdown } from './useVesselFlagBreakdown'
import './VesselFlagChart.css'

type Props = {
    datasetId: string | null
}

const VesselFlagChart = (props: Props) => {
    const { datasetId } = props
    const { breakdown, loading, error } = useVesselFlagBreakdown(datasetId)

    if (!datasetId) return null

    return (
        <section className="vessel-flag-chart">
            <h2>Vessels by flag</h2>
            <p className="vessel-flag-chart__description">
                The top 20 flag countries inferred from each vessel&apos;s MMSI.
            </p>
            {loading && <p className="loading-message">Loading vessel flag chart…</p>}
            {error && <p className="vessel-flag-chart__error">{error}</p>}
            {breakdown && breakdown.countries.length === 0 && <p>No vessel flags are available.</p>}
            {breakdown && breakdown.countries.length > 0 && <HorizontalBarChart breakdown={breakdown} />}
        </section>
    )
}

export default VesselFlagChart
