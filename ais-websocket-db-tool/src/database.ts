import { Pool } from 'pg'

import type { BoundingBox, IdentifiedOpenWatersEvent, PositionData, StaticData } from './types.js'
import type { PoolClient } from 'pg'

type VoyageRow = {
    id: string
}

const rollback = async (client: PoolClient): Promise<void> => {
    try {
        await client.query('ROLLBACK')
    } catch {
        // Preserve the original database error.
    }
}

export class Database {
    private readonly pool: Pool

    constructor(databaseUrl: string) {
        this.pool = new Pool({ connectionString: databaseUrl, max: 4 })
    }

    async verifySchema(): Promise<void> {
        const result = await this.pool.query<{
            position_report: string | null
            has_event_id: boolean
            has_numeric_identifiers: boolean
            has_mid_country: boolean
            has_ais_dataset: boolean
        }>(`
            SELECT
                to_regclass('ais.position_report')::text AS position_report,
                EXISTS (
                    SELECT 1
                    FROM information_schema.columns
                    WHERE table_schema = 'ais'
                      AND table_name = 'position_report'
                      AND column_name = 'event_id'
                ) AS has_event_id,
                (
                    SELECT count(*) = 3
                    FROM information_schema.columns
                    WHERE (table_schema, table_name, column_name) IN (
                        ('ais', 'vessel', 'mmsi'),
                        ('ais', 'vessel', 'imo'),
                        ('ais', 'vessel_voyage', 'mmsi')
                    )
                    AND data_type = 'integer'
                ) AS has_numeric_identifiers,
                to_regclass('ais.mid_country') IS NOT NULL AS has_mid_country,
                to_regclass('ais.ais_dataset') IS NOT NULL AS has_ais_dataset
        `)
        const schema = result.rows[0]

        if (!schema?.position_report) {
            throw new Error('AIS schema is missing; apply migration 001_create_ais_schema.sql')
        }

        if (!schema.has_event_id) {
            throw new Error('Position event ID is missing; apply migration 002_add_position_event_id.sql')
        }

        if (!schema.has_numeric_identifiers) {
            throw new Error(
                'Numeric vessel identifiers are missing; apply migration ' +
                '003_convert_vessel_identifiers_to_integers.sql'
            )
        }

        if (!schema.has_mid_country) {
            throw new Error('MID country lookup is missing; apply migration 006_create_mid_country.sql')
        }

        if (!schema.has_ais_dataset) {
            throw new Error('AIS dataset configuration is missing; apply migrations 008 and 009')
        }
    }

    async savePosition(event: IdentifiedOpenWatersEvent, position: PositionData): Promise<boolean> {
        const client = await this.pool.connect()

        try {
            await client.query('BEGIN')
            await this.upsertPlaceholderVessel(client, position)
            const voyageId = await this.upsertVoyage(client, position.mmsi, position.voyageDate)
            const result = await client.query(`
                INSERT INTO ais.position_report (
                    event_id, voyage_id, position, speed_over_ground_knots,
                    course_over_ground_degrees, true_heading_degrees, navigational_status,
                    source, station, message_type, observed_at, raw_message
                )
                VALUES (
                    $1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), $5, $6, $7,
                    $8, $9, $10, $11, $12, $13::jsonb
                )
                ON CONFLICT (event_id) DO NOTHING
            `, [
                event.id, voyageId, position.longitude, position.latitude,
                position.speedOverGround, position.courseOverGround, position.trueHeading,
                position.navigationalStatus, event.source ?? null, event.station ?? null,
                event.msg_type, position.observedAt, JSON.stringify(event)
            ])

            await client.query('COMMIT')
            return result.rowCount === 1
        } catch (error) {
            await rollback(client)
            throw error
        } finally {
            client.release()
        }
    }

    async saveStaticData(data: StaticData): Promise<void> {
        const client = await this.pool.connect()

        try {
            await client.query('BEGIN')
            await client.query(`
                INSERT INTO ais.vessel (
                    mmsi,
                    imo,
                    name,
                    call_sign,
                    kind,
                    ais_class,
                    flag,
                    ship_type,
                    length_metres,
                    beam_metres,
                    draught_metres,
                    dimension_to_bow_metres,
                    dimension_to_stern_metres,
                    dimension_to_port_metres,
                    dimension_to_starboard_metres
                )
                VALUES (
                    $1, $2, $3, $4, $5, $6,
                    (SELECT country_code FROM ais.mid_country WHERE mid = $7),
                    $8, $9, $10, $11, $12, $13, $14, $15
                )
                ON CONFLICT (mmsi) DO UPDATE SET
                    imo = COALESCE(EXCLUDED.imo, ais.vessel.imo),
                    name = COALESCE(EXCLUDED.name, ais.vessel.name),
                    call_sign = COALESCE(EXCLUDED.call_sign, ais.vessel.call_sign),
                    kind = EXCLUDED.kind,
                    ais_class = EXCLUDED.ais_class,
                    flag = COALESCE(EXCLUDED.flag, ais.vessel.flag),
                    ship_type = COALESCE(EXCLUDED.ship_type, ais.vessel.ship_type),
                    length_metres = COALESCE(EXCLUDED.length_metres, ais.vessel.length_metres),
                    beam_metres = COALESCE(EXCLUDED.beam_metres, ais.vessel.beam_metres),
                    draught_metres = COALESCE(EXCLUDED.draught_metres, ais.vessel.draught_metres),
                    dimension_to_bow_metres = COALESCE(
                        EXCLUDED.dimension_to_bow_metres,
                        ais.vessel.dimension_to_bow_metres
                    ),
                    dimension_to_stern_metres = COALESCE(
                        EXCLUDED.dimension_to_stern_metres,
                        ais.vessel.dimension_to_stern_metres
                    ),
                    dimension_to_port_metres = COALESCE(
                        EXCLUDED.dimension_to_port_metres,
                        ais.vessel.dimension_to_port_metres
                    ),
                    dimension_to_starboard_metres = COALESCE(
                        EXCLUDED.dimension_to_starboard_metres,
                        ais.vessel.dimension_to_starboard_metres
                    ),
                    updated_at = now()
            `, [
                data.mmsi,
                data.imo,
                data.name,
                data.callSign,
                data.kind,
                data.aisClass,
                data.mid,
                data.shipType,
                data.lengthMetres,
                data.beamMetres,
                data.draughtMetres,
                data.dimensionToBowMetres,
                data.dimensionToSternMetres,
                data.dimensionToPortMetres,
                data.dimensionToStarboardMetres
            ])
            await this.upsertVoyage(
                client,
                data.mmsi,
                data.voyageDate,
                data.destination,
                data.etaRaw,
                data.etaResolved
            )
            await client.query('COMMIT')
        } catch (error) {
            await rollback(client)
            throw error
        } finally {
            client.release()
        }
    }

    async saveDatasets(locationName: string, boundingBox: BoundingBox, voyageDates: string[]): Promise<number> {
        const dates = [...new Set(voyageDates)].sort()

        if (dates.length === 0) return 0

        const [minLat, minLon, maxLat, maxLon] = boundingBox
        const bounds = [minLon, minLat, maxLon, maxLat]
        const activeDate = dates.at(-1)!
        const client = await this.pool.connect()

        try {
            await client.query('BEGIN')

            for (const voyageDate of dates) {
                await client.query(`
                    INSERT INTO ais.ais_dataset (
                        location_name,
                        voyage_date,
                        bounds,
                        is_active
                    )
                    VALUES ($1, $2, $3::double precision[], false)
                    ON CONFLICT (location_name, voyage_date) DO UPDATE SET
                        bounds = EXCLUDED.bounds,
                        updated_at = now()
                `, [locationName, voyageDate, bounds])
            }

            await client.query(`
                UPDATE ais.ais_dataset
                SET is_active = false,
                    updated_at = now()
                WHERE is_active
            `)
            await client.query(`
                UPDATE ais.ais_dataset
                SET is_active = true,
                    updated_at = now()
                WHERE location_name = $1
                  AND voyage_date = $2
            `, [locationName, activeDate])
            await client.query('COMMIT')
            return dates.length
        } catch (error) {
            await rollback(client)
            throw error
        } finally {
            client.release()
        }
    }

    async close(): Promise<void> {
        await this.pool.end()
    }

    private async upsertPlaceholderVessel(client: PoolClient, position: PositionData): Promise<void> {
        await client.query(`
            INSERT INTO ais.vessel (mmsi, name, kind, ais_class, flag)
            VALUES ($1, $2, $3, $4, (
                SELECT country_code FROM ais.mid_country WHERE mid = $5
            ))
            ON CONFLICT (mmsi) DO UPDATE SET
                name = COALESCE(EXCLUDED.name, ais.vessel.name),
                kind = EXCLUDED.kind,
                ais_class = EXCLUDED.ais_class,
                flag = COALESCE(EXCLUDED.flag, ais.vessel.flag),
                updated_at = now()
        `, [position.mmsi, position.name, position.kind, position.aisClass, position.mid])
    }

    private async upsertVoyage(
        client: PoolClient,
        mmsi: number,
        voyageDate: string,
        destination: string | null = null,
        etaRaw: string | null = null,
        etaResolved: Date | null = null
    ): Promise<string> {
        const result = await client.query<VoyageRow>(`
            INSERT INTO ais.vessel_voyage (mmsi, voyage_date, destination, eta_raw, eta_resolved)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (mmsi, voyage_date) DO UPDATE SET
                destination = COALESCE(EXCLUDED.destination, ais.vessel_voyage.destination),
                eta_raw = COALESCE(EXCLUDED.eta_raw, ais.vessel_voyage.eta_raw),
                eta_resolved = COALESCE(EXCLUDED.eta_resolved, ais.vessel_voyage.eta_resolved),
                updated_at = now()
            RETURNING id
        `, [mmsi, voyageDate, destination, etaRaw, etaResolved])

        const voyage = result.rows[0]

        if (!voyage) throw new Error(`Unable to create voyage for MMSI ${mmsi} on ${voyageDate}`)
        return voyage.id
    }
}
