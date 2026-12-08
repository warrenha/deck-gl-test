import SunburstChart from './SunburstChart'

import { useVesselTypeBreakdown } from './useVesselTypeBreakdown'
import './VesselTypeSunburst.css'

type Props = {
    datasetId: string | null
}

const VesselTypeSunburst = (props: Props) => {
    const { datasetId } = props
    const { breakdown, loading, error } = useVesselTypeBreakdown(datasetId)

    if (!datasetId) return null

    return (
        <section className="vessel-type-sunburst">
            <h2>Vessels by type</h2>
            <p className="vessel-type-sunburst__description">
                The inner ring shows AIS vessel groups and the outer ring shows individual vessel types.
                Select a group to focus it.
            </p>
            {loading && <p className="loading-message">Loading vessel type chart…</p>}
            {error && <p className="vessel-type-sunburst__error">{error}</p>}
            {breakdown && breakdown.totalVessels === 0 && <p>No classified vessels are available.</p>}
            {breakdown && breakdown.totalVessels > 0 && <SunburstChart breakdown={breakdown} />}
        </section>
    )
}

export default VesselTypeSunburst
