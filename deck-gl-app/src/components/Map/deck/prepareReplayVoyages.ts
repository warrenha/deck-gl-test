import type { VesselTrip, VesselWaypoint } from '../../../types/VesselTrip'

export type MovingTrack = {
    trip: VesselTrip
    waypoints: VesselWaypoint[]
}

type StationaryReport = {
    waypoint: VesselWaypoint
    end: number
}

export type StationaryTrack = {
    trip: VesselTrip
    reports: StationaryReport[]
}

const StationarySpeedKnots = 0.5
const MinimumStationaryReports = 3
export const StationaryReportMaxAge = 10 * 60

const isSlow = (p: VesselWaypoint): boolean => {
    const speed = p.speedOverGroundKnots
    return speed != null && speed >= 0 && speed < StationarySpeedKnots
}

const prepareReplayVoyages = (voyages: VesselTrip[]) => {
    const moving: MovingTrack[] = []
    const stationary: StationaryTrack[] = []

    for (const trip of voyages) {
        const { waypoints } = trip
        const reports: StationaryReport[] = []
        let movingStart = 0
        let index = 0

        while (index < waypoints.length) {
            const start = index
            const point = waypoints[index++]!
            if (!isSlow(point)) continue

            while (
                index < waypoints.length &&
                isSlow(waypoints[index]!) &&
                waypoints[index]!.timestamp - waypoints[index - 1]!.timestamp < StationaryReportMaxAge
            ) {
                index++
            }
            if (index - start < MinimumStationaryReports) continue

            // Keep the approach and departure while omitting short paths within the stop.
            if (start > movingStart) moving.push({ trip, waypoints: waypoints.slice(movingStart, start + 1) })
            movingStart = index - 1

            for (let i = start; i < index; i++) {
                const waypoint = waypoints[i]!
                reports.push({ waypoint, end: waypoints[i + 1]?.timestamp ?? Infinity })
            }
        }

        if (movingStart === 0 && reports.length === 0 && waypoints.length > 1) {
            moving.push({ trip, waypoints })
        } else if (waypoints.length - movingStart > 1) {
            moving.push({ trip, waypoints: waypoints.slice(movingStart) })
        }
        if (reports.length > 0) stationary.push({ trip, reports })
    }

    return { moving, stationary }
}

export default prepareReplayVoyages
