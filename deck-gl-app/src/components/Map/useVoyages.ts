import { useEffect, useState } from 'react'

import { fetchVoyages } from '../../api/voyages'

import type { VesselTrip } from '../../types/VesselTrip'

type VoyageState = {
    voyages: VesselTrip[]
    loading: boolean
    error: string | null
}

const InitialState: VoyageState = {
    voyages: [],
    loading: true,
    error: null
}

export function useVoyages(date: string): VoyageState {
    const [state, setState] = useState<VoyageState>(InitialState)

    useEffect(() => {
        const controller = new AbortController()

        setState({ voyages: [], loading: true, error: null })
        fetchVoyages(date, controller.signal)
            .then((response) => {
                setState({ voyages: response.voyages, loading: false, error: null })
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                const message = error instanceof Error ? error.message : 'Unable to load voyages'
                setState({ voyages: [], loading: false, error: message })
            })

        return () => controller.abort()
    }, [date])

    return state
}
