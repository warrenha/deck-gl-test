import type { VesselFlagBreakdown } from '../types/VesselFlagBreakdown'

const ApiUrl = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '')

export const fetchVesselFlagBreakdown = async (
    datasetId: string,
    signal: AbortSignal
): Promise<VesselFlagBreakdown> => {
    const response = await fetch(`${ApiUrl}/api/datasets/${datasetId}/country-breakdown`, { signal })

    if (!response.ok) {
        throw new Error(`Unable to load the vessel flag breakdown (${response.status})`)
    }

    return response.json() as Promise<VesselFlagBreakdown>
}
