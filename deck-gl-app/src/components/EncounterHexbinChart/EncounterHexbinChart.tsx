import HexbinChart from './HexbinChart'

import './EncounterHexbinChart.css'
import { useEncounterAnalysis } from './useEncounterAnalysis'

type Props = {
    datasetId: string
}

const EncounterHexbinChart = (props: Props) => {
    const { datasetId } = props
    const { analysis, loading, error } = useEncounterAnalysis(datasetId)
    const future = analysis?.encounters.filter((e) => e.tcpaMinutes > 0) ?? []
    const alreadyCloseCount = (analysis?.encounters.length ?? 0) - future.length

    return (
        <section className="encounter-hexbin">
            <h2>Potential vessel encounters</h2>
            <p className="encounter-hexbin__description">
                Future encounter episodes by predicted distance and time at closest approach. Larger, darker hexagons contain
                more episodes; encounters that are closer and sooner appear towards the lower-left corner.
            </p>
            {loading && <p className="loading-message">Loading vessel encounter chart…</p>}
            {error && <p className="encounter-hexbin__error">{error}</p>}
            {analysis && !analysis.run && <p>No encounter analysis is available for this dataset.</p>}
            {analysis?.run && analysis.encounters.length === 0 && <p>No potential encounter episodes were found.</p>}
            {analysis?.run && alreadyCloseCount > 0 && (
                <p className="encounter-hexbin__excluded">
                    Already within the encounter threshold (TCPA 0): {alreadyCloseCount.toLocaleString('en')}
                </p>
            )}
            {analysis?.run && analysis.encounters.length > 0 && future.length === 0 && (
                <p>No predicted future encounter episodes were found.</p>
            )}
            {analysis && future.length > 0 && <HexbinChart analysis={analysis} encounters={future} />}
        </section>
    )
}

export default EncounterHexbinChart
