import { Pool } from 'pg'

import type { PoolClient } from 'pg'
import type { AnalysisParameters } from './types/AnalysisParameters.js'
import type { Dataset } from './types/Dataset.js'
import type { Encounter } from './types/Encounter.js'
import type { PositionReport } from './types/PositionReport.js'

type DatasetRow = {
    id: string
    location_name: string
    voyage_date: string
    bounds: number[]
}

type PositionRow = {
    voyage_id: string
    mmsi: number
    observed_at: Date
    longitude: number
    latitude: number
}

type RunRow = {
    id: string
}

const rollback = async (client: PoolClient): Promise<void> => {
    try {
        await client.query('ROLLBACK')
    } catch {
        // Preserve the original database error.
    }
}

const asBounds = (bounds: number[]): Dataset['bounds'] => {
    if (bounds.length !== 4 || bounds.some((value) => !Number.isFinite(value))) {
        throw new Error('Dataset has invalid bounds')
    }

    return [bounds[0]!, bounds[1]!, bounds[2]!, bounds[3]!]
}

export class Database {
    private readonly pool: Pool

    constructor(databaseUrl: string) {
        this.pool = new Pool({ connectionString: databaseUrl, max: 2 })
    }

    async verifySchema(): Promise<void> {
        const result = await this.pool.query<{ analysis_run: string | null, vessel_encounter: string | null }>(`
            SELECT
                to_regclass('analysis.encounter_analysis_run')::text AS analysis_run,
                to_regclass('analysis.vessel_encounter')::text AS vessel_encounter
        `)
        const schema = result.rows[0]

        if (!schema?.analysis_run || !schema.vessel_encounter) {
            throw new Error(
                'Encounter analysis schema is missing; apply migration 019_create_encounter_analysis.sql'
            )
        }
    }

    async getDataset(datasetId: string): Promise<Dataset> {
        const result = await this.pool.query<DatasetRow>(`
            SELECT
                id::text,
                location_name,
                voyage_date::text,
                bounds
            FROM ais.ais_dataset
            WHERE id = $1
        `, [datasetId])
        const row = result.rows[0]

        if (!row) throw new Error(`AIS dataset ${datasetId} was not found`)

        return {
            id: row.id,
            locationName: row.location_name,
            voyageDate: row.voyage_date,
            bounds: asBounds(row.bounds)
        }
    }

    async getPositionReports(dataset: Dataset): Promise<PositionReport[]> {
        const result = await this.pool.query<PositionRow>(`
            SELECT
                voyage.id::text AS voyage_id,
                voyage.mmsi,
                report.observed_at,
                ST_X(report.position)::double precision AS longitude,
                ST_Y(report.position)::double precision AS latitude
            FROM ais.vessel_voyage AS voyage
            JOIN ais.vessel AS vessel
              ON vessel.mmsi = voyage.mmsi
            JOIN ais.position_report AS report
              ON report.voyage_id = voyage.id
            WHERE voyage.voyage_date = $1::date
              AND vessel.kind = 'vessel'
              AND ST_Intersects(
                  report.position,
                  ST_MakeEnvelope($2, $3, $4, $5, 4326)
              )
            ORDER BY voyage.id, report.observed_at, report.id
        `, [dataset.voyageDate, ...dataset.bounds])

        return result.rows.map((row) => ({
            voyageId: row.voyage_id,
            mmsi: row.mmsi,
            observedAt: row.observed_at,
            longitude: row.longitude,
            latitude: row.latitude
        }))
    }

    async createRun(datasetId: string, algorithmVersion: string, parameters: AnalysisParameters): Promise<string> {
        const result = await this.pool.query<RunRow>(`
            INSERT INTO analysis.encounter_analysis_run (
                dataset_id,
                algorithm_version,
                parameters,
                status
            )
            VALUES ($1, $2, $3::jsonb, 'running')
            RETURNING id::text
        `, [datasetId, algorithmVersion, JSON.stringify(parameters)])
        const run = result.rows[0]

        if (!run) throw new Error('Unable to create encounter analysis run')
        return run.id
    }

    async completeRun(runId: string, encounters: Encounter[]): Promise<void> {
        const client = await this.pool.connect()

        try {
            await client.query('BEGIN')

            if (encounters.length > 0) {
                await client.query(`
                    INSERT INTO analysis.vessel_encounter (
                        analysis_run_id,
                        voyage_a_id,
                        voyage_b_id,
                        started_at,
                        closest_at,
                        ended_at,
                        closest_position,
                        minimum_distance_metres,
                        dcpa_metres,
                        tcpa_seconds,
                        relative_speed_knots,
                        sample_count
                    )
                    SELECT
                        $1,
                        encounter."voyageAId",
                        encounter."voyageBId",
                        encounter."startedAt",
                        encounter."closestAt",
                        encounter."endedAt",
                        ST_SetSRID(
                            ST_MakePoint(
                                encounter."closestLongitude",
                                encounter."closestLatitude"
                            ),
                            4326
                        ),
                        encounter."minimumDistanceMetres",
                        encounter."dcpaMetres",
                        encounter."tcpaSeconds",
                        encounter."relativeSpeedKnots",
                        encounter."sampleCount"
                    FROM jsonb_to_recordset($2::jsonb) AS encounter(
                        "voyageAId" bigint,
                        "voyageBId" bigint,
                        "startedAt" timestamptz,
                        "closestAt" timestamptz,
                        "endedAt" timestamptz,
                        "closestLongitude" double precision,
                        "closestLatitude" double precision,
                        "minimumDistanceMetres" double precision,
                        "dcpaMetres" double precision,
                        "tcpaSeconds" double precision,
                        "relativeSpeedKnots" double precision,
                        "sampleCount" integer
                    )
                `, [runId, JSON.stringify(encounters)])
            }

            await client.query(`
                UPDATE analysis.encounter_analysis_run
                SET status = 'completed',
                    completed_at = now()
                WHERE id = $1
                  AND status = 'running'
            `, [runId])
            await client.query('COMMIT')
        } catch (error) {
            await rollback(client)
            throw error
        } finally {
            client.release()
        }
    }

    async failRun(runId: string, error: unknown): Promise<void> {
        const message = error instanceof Error ? error.message : String(error)

        await this.pool.query(`
            UPDATE analysis.encounter_analysis_run
            SET status = 'failed',
                error_message = $2,
                completed_at = now()
            WHERE id = $1
              AND status = 'running'
        `, [runId, message])
    }

    async close(): Promise<void> {
        await this.pool.end()
    }
}
