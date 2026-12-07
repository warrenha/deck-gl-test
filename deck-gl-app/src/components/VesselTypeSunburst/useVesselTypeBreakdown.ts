import { useEffect, useState } from 'react'

import { fetchVesselTypeBreakdown } from '../../api/vesselTypeBreakdown'

import type { VesselTypeBreakdown } from '../../types/VesselTypeBreakdown'

type State = {
    breakdown: VesselTypeBreakdown | null
    loading: boolean
    error: string | null
}

const InitialState: State = {
    breakdown: null,
    loading: false,
    error: null
}

export const useVesselTypeBreakdown = (datasetId: string | null): State => {
    const [state, setState] = useState<State>(InitialState)

    useEffect(() => {
        if (!datasetId) {
            setState(InitialState)
            return
        }

        const controller = new AbortController()
        setState({ breakdown: null, loading: true, error: null })

        fetchVesselTypeBreakdown(datasetId, controller.signal)
            .then((breakdown) => setState({ breakdown, loading: false, error: null }))
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                const message = error instanceof Error ? error.message : 'Unable to load the vessel type breakdown'
                setState({ breakdown: null, loading: false, error: message })
            })

        return () => controller.abort()
    }, [datasetId])

    return state
}
