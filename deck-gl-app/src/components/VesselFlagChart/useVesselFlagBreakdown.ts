import { useEffect, useState } from 'react'

import { fetchVesselFlagBreakdown } from '../../api/vesselFlagBreakdown'

import type { VesselFlagBreakdown } from '../../types/VesselFlagBreakdown'

type State = {
    breakdown: VesselFlagBreakdown | null
    loading: boolean
    error: string | null
}

const InitialState: State = {
    breakdown: null,
    loading: false,
    error: null
}

export const useVesselFlagBreakdown = (datasetId: string | null): State => {
    const [state, setState] = useState<State>(InitialState)

    useEffect(() => {
        if (!datasetId) {
            setState(InitialState)
            return
        }

        const controller = new AbortController()
        setState({ breakdown: null, loading: true, error: null })

        fetchVesselFlagBreakdown(datasetId, controller.signal)
            .then((breakdown) => setState({ breakdown, loading: false, error: null }))
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                const message = error instanceof Error ? error.message : 'Unable to load the vessel flag breakdown'
                setState({ breakdown: null, loading: false, error: message })
            })

        return () => controller.abort()
    }, [datasetId])

    return state
}
