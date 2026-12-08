import { useEffect, useState } from 'react'

import { fetchVoyages } from '../../api/voyages'

import type { Dataset } from '../../types/Dataset'
import type { DatasetInfo } from '../../types/DatasetInfo'
import type { DatasetLegendItem } from '../../types/DatasetLegendItem'
import type { VesselTrip } from '../../types/VesselTrip'

type VoyageState = {
    dataset: Dataset | null
    datasetInfo: DatasetInfo | null
    datasetLegend: DatasetLegendItem[]
    voyages: VesselTrip[]
    loading: boolean
    error: string | null
}

const InitialState: VoyageState = {
    dataset: null,
    datasetInfo: null,
    datasetLegend: [],
    voyages: [],
    loading: false,
    error: null
}

export function useVoyages(datasetId: string | null): VoyageState {
    const [state, setState] = useState<VoyageState>(InitialState)

    useEffect(() => {
        if (!datasetId) {
            setState(InitialState)
            return
        }

        const controller = new AbortController()
        setState({ ...InitialState, loading: true })

        fetchVoyages(datasetId, controller.signal)
            .then((response) => {
                setState({
                    dataset: response.dataset,
                    datasetInfo: response.datasetInfo,
                    datasetLegend: response.datasetLegend ?? [],
                    voyages: response.voyages,
                    loading: false,
                    error: null
                })
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                const message = error instanceof Error ? error.message : 'Unable to load voyages'
                setState({
                    dataset: null,
                    datasetInfo: null,
                    datasetLegend: [],
                    voyages: [],
                    loading: false,
                    error: message
                })
            })

        return () => controller.abort()
    }, [datasetId])

    return state
}
