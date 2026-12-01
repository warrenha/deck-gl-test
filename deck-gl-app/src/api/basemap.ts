import type { Basemap } from '../types/Basemap'

const ApiUrl = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '')

export async function fetchBasemap(signal: AbortSignal): Promise<Basemap> {
    const response = await fetch(`${ApiUrl}/api/basemap`, { signal })

    if (!response.ok) {
        throw new Error(`Unable to load the basemap (${response.status})`)
    }

    return response.json() as Promise<Basemap>
}
