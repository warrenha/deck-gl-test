import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import type { BoundingBox, CliOptions, Config } from './types.js'

const DefaultBoundingBox: BoundingBox = [49, -6, 52, 3]
const DefaultOpenWatersUrl = 'wss://ais.openwaters.io/v1/stream'

const parseMinutes = (value: string): number => {
    const minutes = Number(value)

    if (!Number.isFinite(minutes) || minutes <= 0) {
        throw new Error(`Run duration must be a positive number of minutes, received: ${value}`)
    }

    return minutes
}

const parseBoundingBox = (value: string | undefined): BoundingBox => {
    if (!value) return DefaultBoundingBox

    const coordinates = value.split(',').map(Number)

    if (coordinates.length !== 4 || coordinates.some((coordinate) => !Number.isFinite(coordinate))) {
        throw new Error('OPEN_WATERS_BBOX must contain minLat,minLon,maxLat,maxLon')
    }

    const [minLat, minLon, maxLat, maxLon] = coordinates

    if (minLat >= maxLat || minLon >= maxLon) {
        throw new Error('OPEN_WATERS_BBOX minimum coordinates must be less than maximum coordinates')
    }

    return [minLat, minLon, maxLat, maxLon]
}

export function loadEnvironment(): void {
    const envFile = fileURLToPath(new URL('../.env', import.meta.url))

    if (existsSync(envFile)) process.loadEnvFile(envFile)
}

export function loadConfig(): Config {
    const databaseUrl = process.env.DATABASE_URL
    const locationName = process.env.OPEN_WATERS_LOCATION_NAME?.trim()

    if (!databaseUrl) {
        throw new Error('DATABASE_URL is required; copy .env.example to .env and configure it')
    }

    if (!locationName) {
        throw new Error('OPEN_WATERS_LOCATION_NAME is required; configure it in .env')
    }

    return {
        databaseUrl,
        openWatersUrl: process.env.OPEN_WATERS_URL ?? DefaultOpenWatersUrl,
        locationName,
        boundingBox: parseBoundingBox(process.env.OPEN_WATERS_BBOX)
    }
}

export function parseCliOptions(args: string[]): CliOptions {
    let minutes: number | undefined

    for (let index = 0; index < args.length; index += 1) {
        const argument = args[index]

        if (argument === '--') continue
        if (argument === '--help' || argument === '-h') return { help: true }

        if (argument === '--minutes') {
            const value = args[index + 1]

            if (!value) throw new Error('--minutes requires a value')
            minutes = parseMinutes(value)
            index += 1
            continue
        }

        if (argument.startsWith('--minutes=')) {
            minutes = parseMinutes(argument.slice('--minutes='.length))
            continue
        }

        if (!argument.startsWith('-') && minutes === undefined) {
            minutes = parseMinutes(argument)
            continue
        }

        throw new Error(`Unknown argument: ${argument}`)
    }

    return { help: false, minutes }
}

export function printHelp(): void {
    console.log(`Usage: ais-websocket-db-tool [minutes]
       ais-websocket-db-tool --minutes <minutes>

Streams Class A AIS events from OpenWaters into PostgreSQL.
Omit the duration to run until interrupted.`)
}
