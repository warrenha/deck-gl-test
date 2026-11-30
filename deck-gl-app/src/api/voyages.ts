import type { VoyagesResponse } from '../types/VesselTrip'

const ApiUrl = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '')

export async function fetchVoyages(date: string, signal: AbortSignal): Promise<VoyagesResponse> {
    const url = new URL('/api/voyages', ApiUrl)
    url.searchParams.set('date', date)

    const response = await fetch(url, { signal })

    if (!response.ok) {
        throw new Error(`Unable to load voyages (${response.status})`)
    }

    return response.json() as Promise<VoyagesResponse>
}
