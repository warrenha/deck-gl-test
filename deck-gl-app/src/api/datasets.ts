import type { Dataset } from '../types/Dataset'

const ApiUrl = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '')

export const fetchDatasets = async (signal: AbortSignal): Promise<Dataset[]> => {
    const response = await fetch(`${ApiUrl}/api/datasets`, { signal })

    if (!response.ok) {
        throw new Error(`Unable to load AIS datasets (${response.status})`)
    }

    return response.json() as Promise<Dataset[]>
}
