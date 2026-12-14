import type { VesselTrip } from '../../../types/VesselTrip'

const DefaultColor: [number, number, number] = [128, 128, 128]

const getVesselColor = (trip: VesselTrip): [number, number, number] => {
    const match = /^#([0-9A-Fa-f]{6})$/.exec(trip.color)

    if (!match) return DefaultColor

    const value = Number.parseInt(match[1]!, 16)
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

export default getVesselColor
