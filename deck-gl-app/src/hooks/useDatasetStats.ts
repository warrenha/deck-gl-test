import { useEffect, useState } from 'react'

import type { DatasetStats } from '../types/DatasetStats'

type State = {
    rows: DatasetStats[]
    loading: boolean
    error: string | null
}

export const useDatasetStats = (): State => {
    const [state, setState] = useState<State>({ rows: [], loading: true, error: null })

    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller

        const load = async (): Promise<void> => {
            try {
                const response = await fetch('/api/dataset-stats', { signal })
                if (!response.ok) throw new Error(`HTTP ${response.status}`)
                const rows = await response.json() as DatasetStats[]
                if (!signal.aborted) setState({ rows, loading: false, error: null })
            } catch (error) {
                if (!signal.aborted) {
                    const detail = error instanceof Error ? ` (${error.message})` : ''
                    setState({ rows: [], loading: false, error: `Unable to load dataset statistics${detail}.` })
                }
            }
        }

        void load()
        return () => controller.abort()
    }, [])

    return state
}
