import type { VesselTypeBreakdown } from '../types/VesselTypeBreakdown'

const ApiUrl = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '')

export const fetchVesselTypeBreakdown = async (
    datasetId: string,
    signal: AbortSignal
): Promise<VesselTypeBreakdown> => {
    const response = await fetch(`${ApiUrl}/api/datasets/${datasetId}/vessel-type-breakdown`, { signal })

    if (!response.ok) {
        throw new Error(`Unable to load the vessel type breakdown (${response.status})`)
    }

    return response.json() as Promise<VesselTypeBreakdown>
}
