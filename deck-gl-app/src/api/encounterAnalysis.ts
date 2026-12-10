import type { EncounterAnalysis } from '../types/EncounterAnalysis'

const ApiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export const fetchEncounterAnalysis = async (
    datasetId: string,
    signal: AbortSignal
): Promise<EncounterAnalysis> => {
    const response = await fetch(`${ApiUrl}/api/datasets/${datasetId}/encounters`, { signal })

    if (!response.ok) {
        throw new Error(`Unable to load encounter analysis (${response.status})`)
    }

    return response.json() as Promise<EncounterAnalysis>
}
