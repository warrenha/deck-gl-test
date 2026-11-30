import { Pool } from 'pg'

type VoyageRow = {
    voyage_id: string
    mmsi: number
    name: string | null
    flag: string | null
    ship_type: number | null
    destination: string | null
    longitude: number
    latitude: number
    timestamp: number
}

type Waypoint = {
    coordinates: [longitude: number, latitude: number]
    timestamp: number
}

export type VesselTrip = {
    voyageId: string
    mmsi: number
    name: string | null
    flag: string | null
    shipType: number | null
    destination: string | null
    waypoints: Waypoint[]
}

export class Database {
    private readonly pool: Pool

    constructor(databaseUrl: string) {
        this.pool = new Pool({ connectionString: databaseUrl, max: 4 })
    }

    async getVoyages(date: string): Promise<VesselTrip[]> {
        const result = await this.pool.query<VoyageRow>(`
            SELECT
                voyage.id::text AS voyage_id,
                voyage.mmsi,
                vessel.name,
                vessel.flag,
                vessel.ship_type,
                voyage.destination,
                ST_X(report.position)::double precision AS longitude,
                ST_Y(report.position)::double precision AS latitude,
                EXTRACT(EPOCH FROM (
                    report.observed_at - ($1::date::timestamp AT TIME ZONE 'UTC')
                ))::double precision AS timestamp
            FROM ais.vessel_voyage AS voyage
            JOIN ais.vessel AS vessel
              ON vessel.mmsi = voyage.mmsi
            JOIN ais.position_report AS report
              ON report.voyage_id = voyage.id
            WHERE voyage.voyage_date = $1::date
            ORDER BY voyage.id, report.observed_at, report.id
        `, [date])
        const trips = new Map<string, VesselTrip>()

        for (const row of result.rows) {
            let trip = trips.get(row.voyage_id)

            if (!trip) {
                trip = {
                    voyageId: row.voyage_id,
                    mmsi: row.mmsi,
                    name: row.name,
                    flag: row.flag?.trim() ?? null,
                    shipType: row.ship_type,
                    destination: row.destination,
                    waypoints: []
                }
                trips.set(row.voyage_id, trip)
            }

            trip.waypoints.push({
                coordinates: [row.longitude, row.latitude],
                timestamp: row.timestamp
            })
        }

        return [...trips.values()].filter((trip) => trip.waypoints.length >= 2)
    }

    async close(): Promise<void> {
        await this.pool.end()
    }
}
