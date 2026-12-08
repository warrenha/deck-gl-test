import type { VoyagesResponse } from '../types/VesselTrip'

const ApiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export async function fetchVoyages(datasetId: string, signal: AbortSignal): Promise<VoyagesResponse> {
    const response = await fetch(`${ApiUrl}/api/datasets/${datasetId}/voyages`, { signal })

    if (!response.ok) {
        throw new Error(`Unable to load voyages (${response.status})`)
    }

    return response.json() as Promise<VoyagesResponse>
}
