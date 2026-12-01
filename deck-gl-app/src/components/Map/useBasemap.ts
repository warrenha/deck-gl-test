import { useEffect, useState } from 'react'

import { fetchBasemap } from '../../api/basemap'

import type { Basemap } from '../../types/Basemap'

type BasemapState = {
    basemap: Basemap | null
    loading: boolean
    error: string | null
}

const InitialState: BasemapState = {
    basemap: null,
    loading: true,
    error: null
}

export function useBasemap(): BasemapState {
    const [state, setState] = useState<BasemapState>(InitialState)

    useEffect(() => {
        const controller = new AbortController()

        fetchBasemap(controller.signal)
            .then((basemap) => setState({ basemap, loading: false, error: null }))
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                const message = error instanceof Error ? error.message : 'Unable to load the basemap'
                setState({ basemap: null, loading: false, error: message })
            })

        return () => controller.abort()
    }, [])

    return state
}
