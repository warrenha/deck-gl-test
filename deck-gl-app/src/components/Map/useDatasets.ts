import { useEffect, useState } from 'react'

import { fetchDatasets } from '../../api/datasets'

import type { Dataset } from '../../types/Dataset'

type State = {
    datasets: Dataset[]
    loading: boolean
    error: string | null
}

const InitialState: State = {
    datasets: [],
    loading: true,
    error: null
}

export const useDatasets = (): State => {
    const [state, setState] = useState<State>(InitialState)

    useEffect(() => {
        const controller = new AbortController()

        fetchDatasets(controller.signal)
            .then((datasets) => setState({ datasets, loading: false, error: null }))
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                const message = error instanceof Error ? error.message : 'Unable to load AIS datasets'
                setState({ datasets: [], loading: false, error: message })
            })

        return () => controller.abort()
    }, [])

    return state
}
