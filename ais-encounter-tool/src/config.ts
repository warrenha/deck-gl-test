import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import type { AnalysisParameters } from './types/AnalysisParameters.js'
import type { CliOptions } from './types/CliOptions.js'

const DefaultParameters: AnalysisParameters = {
    sampleIntervalSeconds: 60,
    maximumInterpolationGapSeconds: 300,
    candidateDistanceNauticalMiles: 5,
    encounterDistanceNauticalMiles: 1,
    predictionHorizonMinutes: 30,
    episodeGapSeconds: 120,
    minimumVesselSpeedKnots: 0.5
}

const parsePositiveNumber = (name: string, value: string): number => {
    const number = Number(value)

    if (!Number.isFinite(number) || number <= 0) {
        throw new Error(`${name} must be a positive number, received: ${value}`)
    }

    return number
}

const parseNonNegativeNumber = (name: string, value: string): number => {
    const number = Number(value)

    if (!Number.isFinite(number) || number < 0) {
        throw new Error(`${name} must be a non-negative number, received: ${value}`)
    }

    return number
}

const parseDatasetId = (value: string): string => {
    if (!/^\d+$/.test(value) || BigInt(value) <= 0n) {
        throw new Error(`--dataset must be a positive integer, received: ${value}`)
    }

    return value
}

const readOption = (args: string[], index: number, name: string): [string, number] => {
    const argument = args[index]!
    const prefix = `${name}=`

    if (argument.startsWith(prefix)) return [argument.slice(prefix.length), index]

    const value = args[index + 1]
    if (!value) throw new Error(`${name} requires a value`)
    return [value, index + 1]
}

export const loadEnvironment = (): void => {
    const envFile = fileURLToPath(new URL('../.env', import.meta.url))

    if (existsSync(envFile)) process.loadEnvFile(envFile)
}

export const loadDatabaseUrl = (): string => {
    const databaseUrl = process.env.DATABASE_URL

    if (!databaseUrl) {
        throw new Error('DATABASE_URL is required; copy .env.example to .env and configure it')
    }

    return databaseUrl
}

export const parseCliOptions = (args: string[]): CliOptions => {
    const parameters = { ...DefaultParameters }
    let datasetId: string | undefined
    let episodeGapConfigured = false

    for (let index = 0; index < args.length; index += 1) {
        const argument = args[index]!

        if (argument === '--') continue
        if (argument === '--help' || argument === '-h') return { help: true, parameters }

        if (argument === '--dataset' || argument.startsWith('--dataset=')) {
            const [value, valueIndex] = readOption(args, index, '--dataset')
            datasetId = parseDatasetId(value)
            index = valueIndex
            continue
        }

        const numericOptions: Array<[string, keyof AnalysisParameters]> = [
            ['--sample-seconds', 'sampleIntervalSeconds'],
            ['--max-gap-seconds', 'maximumInterpolationGapSeconds'],
            ['--candidate-distance-nm', 'candidateDistanceNauticalMiles'],
            ['--encounter-distance-nm', 'encounterDistanceNauticalMiles'],
            ['--prediction-minutes', 'predictionHorizonMinutes'],
            ['--episode-gap-seconds', 'episodeGapSeconds'],
            ['--minimum-vessel-speed-knots', 'minimumVesselSpeedKnots']
        ]
        const option = numericOptions.find(([name]) => argument === name || argument.startsWith(`${name}=`))

        if (option) {
            const [name, key] = option
            const [value, valueIndex] = readOption(args, index, name)
            parameters[key] = key === 'minimumVesselSpeedKnots'
                ? parseNonNegativeNumber(name, value)
                : parsePositiveNumber(name, value)
            if (key === 'episodeGapSeconds') episodeGapConfigured = true
            index = valueIndex
            continue
        }

        throw new Error(`Unknown argument: ${argument}`)
    }

    if (!episodeGapConfigured) parameters.episodeGapSeconds = parameters.sampleIntervalSeconds * 2

    if (parameters.encounterDistanceNauticalMiles > parameters.candidateDistanceNauticalMiles) {
        throw new Error('--encounter-distance-nm cannot exceed --candidate-distance-nm')
    }

    return { datasetId, help: false, parameters }
}

export const printHelp = (): void => {
    console.log(`Usage: ais-encounter-tool --dataset <dataset-id> [options]

Calculates and stores potential vessel encounter episodes for a static AIS dataset.

Options:
  --sample-seconds <seconds>         Resampling interval (default: 60)
  --max-gap-seconds <seconds>        Largest gap to interpolate (default: 300)
  --candidate-distance-nm <nm>       Pair search distance (default: 5)
  --encounter-distance-nm <nm>       Observed or predicted DCPA threshold (default: 1)
  --prediction-minutes <minutes>     CPA prediction horizon (default: 30)
  --episode-gap-seconds <seconds>    Gap that separates episodes (default: twice sample interval)
  --minimum-vessel-speed-knots <kn>  Ignore pairs where both are slower (default: 0.5)
  --help                             Show this help`)
}
