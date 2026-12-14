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
const UnderwaySpeedKnots = 1
export const StationaryReportMaxAge = 30 * 60

const prepareReplayVoyages = (voyages: VesselTrip[]) => {
    const moving: MovingTrack[] = []
    const stationary: StationaryTrack[] = []

    for (const trip of voyages) {
        const { waypoints } = trip
        const reports: StationaryReport[] = []
        let movingStart = 0
        let lastStop: StationaryReport | undefined

        for (const [index, waypoint] of waypoints.entries()) {
            const speed = waypoint.speedOverGroundKnots
            const hasSpeed = speed != null && Number.isFinite(speed) && speed >= 0
            const recentStop = lastStop !== undefined &&
                waypoint.timestamp - lastStop.waypoint.timestamp < StationaryReportMaxAge
            const speedLimit = recentStop ? UnderwaySpeedKnots : StationarySpeedKnots
            const stopped = hasSpeed ? speed < speedLimit : recentStop

            if (!stopped) {
                if (lastStop) lastStop.end = waypoint.timestamp
                lastStop = undefined
                continue
            }

            if (!lastStop && index > movingStart) {
                moving.push({ trip, waypoints: waypoints.slice(movingStart, index + 1) })
            }
            movingStart = index

            // A missing speed can continue a recent stop without refreshing the dot.
            if (hasSpeed) {
                if (lastStop) lastStop.end = waypoint.timestamp
                lastStop = { waypoint, end: Infinity }
                reports.push(lastStop)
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
