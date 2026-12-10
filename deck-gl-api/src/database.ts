import { Pool } from 'pg'

type StyleOverride = {
    propertyType: 'paint' | 'layout'
    property: string
    value: unknown
}

type StyleOverrides = Record<string, StyleOverride[]>

type BasemapRow = {
    id: string
    name: string
    style_url: string
    bounds: [west: number, south: number, east: number, north: number]
    padding: number
    style_overrides: StyleOverrides
    style_hide_layers: string[]
}

type DatasetRow = {
    id: string
    location_name: string
    voyage_date: string
    bounds: [west: number, south: number, east: number, north: number]
    view_bounds: [west: number, south: number, east: number, north: number] | null
    trail_length_multiplier: number
    is_default: boolean
}

export type DatasetLegendItem = {
    groupName: string
    color: string
    vesselCount: number
}

type DatasetMetadataRow = {
    start_time: Date | null
    end_time: Date | null
    vessel_count: number
    country_count: number
    dataset_legend: DatasetLegendItem[]
}

type VesselTypeBreakdownRow = {
    group_name: string
    color: string
    description: string
    vessel_count: number
}

type VesselFlagBreakdownRow = {
    total_vessels: number
    countries: Array<{
        countryCode: string
        countryName: string
        continent: string
        vesselCount: number
    }>
}

type EncounterAnalysisRunRow = {
    id: string
    algorithm_version: string
    parameters: Record<string, unknown>
    completed_at: Date
}

type EncounterRow = {
    id: string
    voyage_a_id: string
    voyage_b_id: string
    closest_at: Date
    longitude: number
    latitude: number
    minimum_distance_nautical_miles: number
    dcpa_nautical_miles: number
    tcpa_minutes: number
    relative_speed_knots: number
}

export type Basemap = {
    id: string
    name: string
    styleUrl: string
    bounds: [west: number, south: number, east: number, north: number]
    padding: number
    styleOverrides: StyleOverrides
    styleHideLayers: string[]
}

export type Dataset = {
    id: string
    locationName: string
    voyageDate: string
    bounds: [west: number, south: number, east: number, north: number]
    viewBounds: [west: number, south: number, east: number, north: number] | null
    trailLengthMultiplier: number
    isDefault: boolean
}

export type DatasetInfo = {
    startTime: string | null
    endTime: string | null
    vesselCount: number
    countryCount: number
}

export type DatasetMetadata = {
    info: DatasetInfo
    legend: DatasetLegendItem[]
}

export type VesselTypeBreakdown = {
    datasetId: string
    totalVessels: number
    hierarchy: {
        name: string
        children: Array<{
            name: string
            color: string
            children: Array<{
                name: string
                value: number
            }>
        }>
    }
}

export type VesselFlagBreakdown = {
    datasetId: string
    totalVessels: number
    countries: Array<{
        countryCode: string
        countryName: string
        continent: string
        vesselCount: number
    }>
}

export type EncounterAnalysis = {
    datasetId: string
    run: {
        id: string
        algorithmVersion: string
        parameters: Record<string, unknown>
        completedAt: string
    } | null
    encounters: Array<{
        id: string
        voyageAId: string
        voyageBId: string
        closestAt: string
        coordinates: [longitude: number, latitude: number]
        minimumDistanceNauticalMiles: number
        dcpaNauticalMiles: number
        tcpaMinutes: number
        relativeSpeedKnots: number
    }>
}

type VoyageRow = {
    voyage_id: string
    mmsi: number
    name: string | null
    flag: string | null
    ship_type: number | null
    ship_type_group: string | null
    ship_type_description: string | null
    color: string
    destination: string | null
    longitude: number
    latitude: number
    speed_over_ground_knots: number | null
    received_at: Date
}

type Waypoint = {
    coordinates: [longitude: number, latitude: number]
    timestamp: number
    speedOverGroundKnots: number | null
}

export type VesselTrip = {
    voyageId: string
    mmsi: number
    name: string | null
    flag: string | null
    shipType: number | null
    shipTypeGroup: string | null
    shipTypeDescription: string | null
    color: string
    destination: string | null
    waypoints: Waypoint[]
}

export type VoyageResult = {
    timeOrigin: string
    voyages: VesselTrip[]
}

export class Database {
    private readonly pool: Pool

    constructor(databaseUrl: string | undefined) {
        this.pool = new Pool(databaseUrl ? { connectionString: databaseUrl, max: 4 } : { max: 4 })
    }

    async getActiveBasemap(): Promise<Basemap | null> {
        const result = await this.pool.query<BasemapRow>(`
            SELECT
                id::text,
                name,
                style_url,
                bounds,
                padding,
                style_overrides,
                style_hide_layers
            FROM app.basemap
            WHERE is_active
        `)
        const row = result.rows[0]

        if (!row) return null

        return {
            id: row.id,
            name: row.name,
            styleUrl: row.style_url,
            bounds: row.bounds,
            padding: row.padding,
            styleOverrides: row.style_overrides,
            styleHideLayers: row.style_hide_layers
        }
    }

    async getActiveDatasets(): Promise<Dataset[]> {
        const result = await this.pool.query<DatasetRow>(`
            SELECT
                id::text,
                location_name,
                voyage_date::text,
                bounds,
                view_bounds,
                trail_length_multiplier::double precision AS trail_length_multiplier,
                is_default
            FROM ais.ais_dataset
            WHERE is_active
            ORDER BY is_default DESC, location_name, voyage_date DESC, id DESC
        `)
        return result.rows.map((row) => ({
            id: row.id,
            locationName: row.location_name,
            voyageDate: row.voyage_date,
            bounds: row.bounds,
            viewBounds: row.view_bounds,
            trailLengthMultiplier: row.trail_length_multiplier,
            isDefault: row.is_default
        }))
    }

    async getDataset(id: string): Promise<Dataset | null> {
        const result = await this.pool.query<DatasetRow>(`
            SELECT
                id::text,
                location_name,
                voyage_date::text,
                bounds,
                view_bounds,
                trail_length_multiplier::double precision AS trail_length_multiplier,
                is_default
            FROM ais.ais_dataset
            WHERE id = $1::bigint
        `, [id])
        const row = result.rows[0]

        if (!row) return null

        return {
            id: row.id,
            locationName: row.location_name,
            voyageDate: row.voyage_date,
            bounds: row.bounds,
            viewBounds: row.view_bounds,
            trailLengthMultiplier: row.trail_length_multiplier,
            isDefault: row.is_default
        }
    }

    async getDatasetMetadata(dataset: Dataset): Promise<DatasetMetadata> {
        const result = await this.pool.query<DatasetMetadataRow>(`
            WITH voyage_reports AS (
                SELECT
                    voyage.id AS voyage_id,
                    voyage.mmsi,
                    vessel.flag,
                    vessel_type.group_name,
                    COALESCE(vessel_color.color, '#808080') AS color,
                    report.received_at,
                    count(*) OVER (PARTITION BY voyage.id) AS position_count
                FROM ais.vessel_voyage AS voyage
                JOIN ais.vessel AS vessel
                  ON vessel.mmsi = voyage.mmsi
                LEFT JOIN ais.vessel_type AS vessel_type
                  ON vessel_type.code = vessel.ship_type
                LEFT JOIN ais.vessel_color AS vessel_color
                  ON vessel_color.group_name = vessel_type.group_name
                JOIN ais.position_report AS report
                  ON report.voyage_id = voyage.id
                WHERE voyage.voyage_date = $1::date
                  AND ST_Intersects(
                      report.position,
                      ST_MakeEnvelope($2, $3, $4, $5, 4326)
                  )
            ),
            visible_reports AS (
                SELECT *
                FROM voyage_reports
                WHERE position_count >= 2
            ),
            visible_vessels AS (
                SELECT DISTINCT mmsi, flag, group_name, color
                FROM visible_reports
            ),
            legend_rows AS (
                SELECT group_name, color, count(*)::integer AS vessel_count
                FROM visible_vessels
                WHERE group_name IS NOT NULL
                  AND group_name NOT IN ('Other', 'Not available')
                GROUP BY group_name, color
                ORDER BY vessel_count DESC, group_name
                LIMIT 6
            )
            SELECT
                min(received_at) AS start_time,
                max(received_at) AS end_time,
                (SELECT count(*)::integer FROM visible_vessels) AS vessel_count,
                (SELECT count(DISTINCT flag)::integer FROM visible_vessels) AS country_count,
                COALESCE((
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'groupName', group_name,
                            'color', color,
                            'vesselCount', vessel_count
                        )
                        ORDER BY vessel_count DESC, group_name
                    )
                    FROM legend_rows
                ), '[]'::jsonb) AS dataset_legend
            FROM visible_reports
        `, [dataset.voyageDate, ...dataset.bounds])
        const row = result.rows[0]!

        return {
            info: {
                startTime: row.start_time?.toISOString() ?? null,
                endTime: row.end_time?.toISOString() ?? null,
                vesselCount: row.vessel_count,
                countryCount: row.country_count
            },
            legend: row.dataset_legend
        }
    }

    async getVesselTypeBreakdown(dataset: Dataset): Promise<VesselTypeBreakdown> {
        const result = await this.pool.query<VesselTypeBreakdownRow>(`
            WITH voyage_reports AS (
                SELECT
                    voyage.id AS voyage_id,
                    voyage.mmsi,
                    vessel_type.group_name,
                    vessel_type.description,
                    COALESCE(vessel_color.color, '#808080') AS color,
                    count(*) OVER (PARTITION BY voyage.id) AS position_count
                FROM ais.vessel_voyage AS voyage
                JOIN ais.vessel AS vessel
                  ON vessel.mmsi = voyage.mmsi
                LEFT JOIN ais.vessel_type AS vessel_type
                  ON vessel_type.code = vessel.ship_type
                LEFT JOIN ais.vessel_color AS vessel_color
                  ON vessel_color.group_name = vessel_type.group_name
                JOIN ais.position_report AS report
                  ON report.voyage_id = voyage.id
                WHERE voyage.voyage_date = $1::date
                  AND ST_Intersects(
                      report.position,
                      ST_MakeEnvelope($2, $3, $4, $5, 4326)
                  )
            ),
            visible_vessels AS (
                SELECT DISTINCT mmsi, group_name, description, color
                FROM voyage_reports
                WHERE position_count >= 2
                  AND group_name IS NOT NULL
                  AND group_name NOT IN ('Other', 'Not available')
            ),
            type_counts AS (
                SELECT group_name, color, description, count(*)::integer AS vessel_count
                FROM visible_vessels
                GROUP BY group_name, color, description
            ),
            group_counts AS (
                SELECT group_name, color, sum(vessel_count)::integer AS vessel_count
                FROM type_counts
                GROUP BY group_name, color
            )
            SELECT
                type_counts.group_name,
                type_counts.color,
                type_counts.description,
                type_counts.vessel_count
            FROM type_counts
            JOIN group_counts
              ON group_counts.group_name = type_counts.group_name
             AND group_counts.color = type_counts.color
            ORDER BY
                group_counts.vessel_count DESC,
                type_counts.group_name,
                type_counts.vessel_count DESC,
                type_counts.description
        `, [dataset.voyageDate, ...dataset.bounds])
        const groups = new Map<string, VesselTypeBreakdown['hierarchy']['children'][number]>()
        let totalVessels = 0

        for (const row of result.rows) {
            let group = groups.get(row.group_name)

            if (!group) {
                group = { name: row.group_name, color: row.color, children: [] }
                groups.set(row.group_name, group)
            }

            group.children.push({ name: row.description, value: row.vessel_count })
            totalVessels += row.vessel_count
        }

        return {
            datasetId: dataset.id,
            totalVessels,
            hierarchy: { name: 'Vessels', children: [...groups.values()] }
        }
    }

    async getVesselFlagBreakdown(dataset: Dataset): Promise<VesselFlagBreakdown> {
        const result = await this.pool.query<VesselFlagBreakdownRow>(`
            WITH voyage_reports AS (
                SELECT
                    voyage.id AS voyage_id,
                    voyage.mmsi,
                    upper(btrim(vessel.flag)) AS country_code,
                    COALESCE(country.country_name, upper(btrim(vessel.flag))) AS country_name,
                    COALESCE(country.continent, 'Unknown') AS continent,
                    count(*) OVER (PARTITION BY voyage.id) AS position_count
                FROM ais.vessel_voyage AS voyage
                JOIN ais.vessel AS vessel
                  ON vessel.mmsi = voyage.mmsi
                LEFT JOIN ais.country AS country
                  ON country.country_code = upper(btrim(vessel.flag))
                JOIN ais.position_report AS report
                  ON report.voyage_id = voyage.id
                WHERE voyage.voyage_date = $1::date
                  AND ST_Intersects(
                      report.position,
                      ST_MakeEnvelope($2, $3, $4, $5, 4326)
                  )
            ),
            visible_vessels AS (
                SELECT DISTINCT mmsi, country_code, country_name, continent
                FROM voyage_reports
                WHERE position_count >= 2
                  AND country_code ~ '^[A-Z]{2}$'
            ),
            country_counts AS (
                SELECT country_code, country_name, continent, count(*)::integer AS vessel_count
                FROM visible_vessels
                GROUP BY country_code, country_name, continent
            ),
            top_countries AS (
                SELECT country_code, country_name, continent, vessel_count
                FROM country_counts
                ORDER BY vessel_count DESC, country_code
                LIMIT 20
            )
            SELECT
                COALESCE((SELECT sum(vessel_count) FROM country_counts), 0)::integer AS total_vessels,
                COALESCE((
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'countryCode', country_code,
                            'countryName', country_name,
                            'continent', continent,
                            'vesselCount', vessel_count
                        )
                        ORDER BY vessel_count DESC, country_code
                    )
                    FROM top_countries
                ), '[]'::jsonb) AS countries
        `, [dataset.voyageDate, ...dataset.bounds])
        const row = result.rows[0]!

        return {
            datasetId: dataset.id,
            totalVessels: row.total_vessels,
            countries: row.countries
        }
    }

    async getEncounterAnalysis(dataset: Dataset): Promise<EncounterAnalysis> {
        const runResult = await this.pool.query<EncounterAnalysisRunRow>(`
            SELECT
                id::text,
                algorithm_version,
                parameters,
                completed_at
            FROM analysis.encounter_analysis_run
            WHERE dataset_id = $1::bigint
              AND status = 'completed'
            ORDER BY completed_at DESC, id DESC
            LIMIT 1
        `, [dataset.id])
        const run = runResult.rows[0]

        if (!run) return { datasetId: dataset.id, run: null, encounters: [] }

        const encounterResult = await this.pool.query<EncounterRow>(`
            SELECT
                id::text,
                voyage_a_id::text,
                voyage_b_id::text,
                closest_at,
                ST_X(closest_position)::double precision AS longitude,
                ST_Y(closest_position)::double precision AS latitude,
                minimum_distance_metres / 1852.0 AS minimum_distance_nautical_miles,
                dcpa_metres / 1852.0 AS dcpa_nautical_miles,
                tcpa_seconds / 60.0 AS tcpa_minutes,
                relative_speed_knots
            FROM analysis.vessel_encounter
            WHERE analysis_run_id = $1::bigint
            ORDER BY closest_at, id
        `, [run.id])

        return {
            datasetId: dataset.id,
            run: {
                id: run.id,
                algorithmVersion: run.algorithm_version,
                parameters: run.parameters,
                completedAt: run.completed_at.toISOString()
            },
            encounters: encounterResult.rows.map((row) => ({
                id: row.id,
                voyageAId: row.voyage_a_id,
                voyageBId: row.voyage_b_id,
                closestAt: row.closest_at.toISOString(),
                coordinates: [row.longitude, row.latitude],
                minimumDistanceNauticalMiles: row.minimum_distance_nautical_miles,
                dcpaNauticalMiles: row.dcpa_nautical_miles,
                tcpaMinutes: row.tcpa_minutes,
                relativeSpeedKnots: row.relative_speed_knots
            }))
        }
    }

    async getVoyages(dataset: Dataset): Promise<VoyageResult> {
        const result = await this.pool.query<VoyageRow>(`
            WITH voyage_reports AS (
                SELECT
                    voyage.id::text AS voyage_id,
                    voyage.mmsi,
                    vessel.name,
                    vessel.flag,
                    vessel.ship_type,
                    vessel_type.group_name AS ship_type_group,
                    vessel_type.description AS ship_type_description,
                    COALESCE(vessel_color.color, '#808080') AS color,
                    voyage.destination,
                    ST_X(report.position)::double precision AS longitude,
                    ST_Y(report.position)::double precision AS latitude,
                    report.speed_over_ground_knots::double precision,
                    report.received_at,
                    report.id AS report_id,
                    count(*) OVER (PARTITION BY voyage.id) AS position_count
                FROM ais.vessel_voyage AS voyage
                JOIN ais.vessel AS vessel
                  ON vessel.mmsi = voyage.mmsi
                LEFT JOIN ais.vessel_type AS vessel_type
                  ON vessel_type.code = vessel.ship_type
                LEFT JOIN ais.vessel_color AS vessel_color
                  ON vessel_color.group_name = vessel_type.group_name
                JOIN ais.position_report AS report
                  ON report.voyage_id = voyage.id
                WHERE voyage.voyage_date = $1::date
                  AND ST_Intersects(
                      report.position,
                      ST_MakeEnvelope($2, $3, $4, $5, 4326)
                  )
            )
            SELECT
                voyage_id,
                mmsi,
                name,
                flag,
                ship_type,
                ship_type_group,
                ship_type_description,
                color,
                destination,
                longitude,
                latitude,
                speed_over_ground_knots,
                received_at
            FROM voyage_reports
            WHERE position_count >= 2
            ORDER BY voyage_id, received_at, report_id
        `, [dataset.voyageDate, ...dataset.bounds])
        const trips = new Map<string, VesselTrip>()
        const firstReceived = result.rows.reduce(
            (first, row) => Math.min(first, row.received_at.getTime()),
            Number.POSITIVE_INFINITY
        )
        const timeOrigin = Number.isFinite(firstReceived)
            ? new Date(firstReceived).toISOString()
            : `${dataset.voyageDate}T00:00:00.000Z`

        for (const row of result.rows) {
            let trip = trips.get(row.voyage_id)

            if (!trip) {
                trip = {
                    voyageId: row.voyage_id,
                    mmsi: row.mmsi,
                    name: row.name,
                    flag: row.flag?.trim() ?? null,
                    shipType: row.ship_type,
                    shipTypeGroup: row.ship_type_group,
                    shipTypeDescription: row.ship_type_description,
                    color: row.color,
                    destination: row.destination,
                    waypoints: []
                }
                trips.set(row.voyage_id, trip)
            }

            trip.waypoints.push({
                coordinates: [row.longitude, row.latitude],
                timestamp: (row.received_at.getTime() - firstReceived) / 1_000,
                speedOverGroundKnots: row.speed_over_ground_knots
            })
        }

        return { timeOrigin, voyages: [...trips.values()] }
    }

    async close(): Promise<void> {
        await this.pool.end()
    }
}
