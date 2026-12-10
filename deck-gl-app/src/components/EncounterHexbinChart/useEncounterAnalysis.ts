import { useEffect, useState } from 'react'

import { fetchEncounterAnalysis } from '../../api/encounterAnalysis'

import type { EncounterAnalysis } from '../../types/EncounterAnalysis'

type State = {
    analysis: EncounterAnalysis | null
    loading: boolean
    error: string | null
}

const InitialState: State = {
    analysis: null,
    loading: false,
    error: null
}

export const useEncounterAnalysis = (datasetId: string): State => {
    const [state, setState] = useState<State>(InitialState)

    useEffect(() => {
        const controller = new AbortController()
        setState({ analysis: null, loading: true, error: null })

        fetchEncounterAnalysis(datasetId, controller.signal)
            .then((analysis) => setState({ analysis, loading: false, error: null }))
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                const message = error instanceof Error ? error.message : 'Unable to load encounter analysis'
                setState({ analysis: null, loading: false, error: message })
            })

        return () => controller.abort()
    }, [datasetId])

    return state
}
