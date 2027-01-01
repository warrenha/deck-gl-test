import { StationaryReportMaxAge, StationarySpeedKnots, UnderwaySpeedKnots } from './vesselMovement'

import type { LiveVessel } from './types/LiveVessel'

type Report = Omit<LiveVessel, 'timestamp' | 'lastStationaryAt' | 'waypoints'>

export const LiveTrailSeconds = 15 * 60
const TrailWindow = LiveTrailSeconds * 1_000
const StationaryWindow = StationaryReportMaxAge * 1_000
const MaxWaypoints = LiveTrailSeconds + 1

export const liveVesselExpiresAt = (v: LiveVessel): number => v.lastStationaryAt === undefined
    ? v.timestamp + TrailWindow
    : v.lastStationaryAt + StationaryWindow

export const updateLiveTrack = (report: Report, previous: LiveVessel | undefined): LiveVessel | undefined => {
    const timestamp = Date.parse(report.position.observedAt)
    if (previous?.position.fromStatic && !report.position.fromStatic) previous = undefined
    if (!Number.isFinite(timestamp) || (previous && timestamp < previous.timestamp)) return
    if (report.position.fromStatic) {
        if (previous && !previous.position.fromStatic) return
        return { ...report, timestamp, waypoints: [] }
    }

    const previousStop = previous?.lastStationaryAt
    const recentStop = previousStop !== undefined && timestamp - previousStop < StationaryWindow
    const speed = report.position.speedOverGroundKnots
    const hasSpeed = speed !== null && Number.isFinite(speed) && speed >= 0
    const speedLimit = recentStop ? UnderwaySpeedKnots : StationarySpeedKnots
    let lastStationaryAt = recentStop ? previousStop : undefined
    if (hasSpeed) lastStationaryAt = speed < speedLimit ? timestamp : undefined
    let waypoints: LiveVessel['waypoints'] = []

    if (lastStationaryAt === undefined) {
        if (previous && timestamp - previous.timestamp < TrailWindow) {
            const firstRecent = previous.waypoints.findIndex((p) => p.timestamp >= timestamp - TrailWindow)
            const start = Math.max(0, firstRecent - 1, previous.waypoints.length - MaxWaypoints + 1)
            // Keep one point before the cutoff so TripsLayer can clip the fading tail.
            waypoints = previous.waypoints.slice(start)
        }
        if (waypoints.at(-1)?.timestamp === timestamp) waypoints.pop()
        waypoints.push({ coordinates: report.position.coordinates, timestamp })
    }

    return { ...report, timestamp, lastStationaryAt, waypoints }
}
