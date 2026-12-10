import HexbinChart from './HexbinChart'

import './EncounterHexbinChart.css'
import { useEncounterAnalysis } from './useEncounterAnalysis'

type Props = {
    datasetId: string
}

const EncounterHexbinChart = (props: Props) => {
    const { datasetId } = props
    const { analysis, loading, error } = useEncounterAnalysis(datasetId)

    return (
        <section className="encounter-hexbin">
            <h2>Potential vessel encounters</h2>
            <p className="encounter-hexbin__description">
                Hexagon area shows the number of encounter episodes by predicted distance and time at closest approach.
                Encounters that are closer and sooner appear towards the lower-left corner.
            </p>
            {loading && <p className="loading-message">Loading vessel encounter chart…</p>}
            {error && <p className="encounter-hexbin__error">{error}</p>}
            {analysis && !analysis.run && <p>No encounter analysis is available for this dataset.</p>}
            {analysis?.run && analysis.encounters.length === 0 && <p>No potential encounter episodes were found.</p>}
            {analysis && analysis.encounters.length > 0 && <HexbinChart analysis={analysis} />}
        </section>
    )
}

export default EncounterHexbinChart
