import { loadConfig, loadEnvironment, parseCliOptions, printHelp } from './config.js'
import { Database } from './database.js'
import { streamOpenWaters } from './openWatersClient.js'
import { EventProcessor } from './processEvent.js'

import type { IngestionStats } from './types.js'

const formatStats = (stats: IngestionStats): string =>
    [
        `frames=${stats.frames}`,
        `positions=${stats.positions}`,
        `static=${stats.staticUpdates}`,
        `ignored=${stats.controlFrames + stats.unsupportedFrames + stats.missingEventIds}`,
        `control=${stats.controlFrames}`,
        `unsupported=${stats.unsupportedFrames}`,
        `missingEventId=${stats.missingEventIds}`,
        `invalid=${stats.invalid}`,
        `duplicates=${stats.duplicatePositions}`
    ].join(' ')

const main = async (): Promise<void> => {
    const options = parseCliOptions(process.argv.slice(2))

    if (options.help) {
        printHelp()
        return
    }

    loadEnvironment()
    const config = loadConfig()
    const database = new Database(config.databaseUrl)
    const controller = new AbortController()
    const stats: IngestionStats = {
        frames: 0,
        controlFrames: 0,
        unsupportedFrames: 0,
        missingEventIds: 0,
        invalid: 0,
        positions: 0,
        duplicatePositions: 0,
        staticUpdates: 0
    }
    let durationTimer: NodeJS.Timeout | undefined
    let progressLineActive = false

    const writeProgress = (): void => {
        process.stdout.write('.')
        progressLineActive = true
    }

    const endProgressLine = (): void => {
        if (!progressLineActive) return
        process.stdout.write('\n')
        progressLineActive = false
    }

    const writeDiagnostic = (message: string): void => {
        endProgressLine()
        console.log(message)
    }

    const stop = (reason: string): void => {
        if (controller.signal.aborted) return
        endProgressLine()
        console.log(`Stopping: ${reason}`)
        controller.abort()
    }

    process.once('SIGINT', () => stop('SIGINT received'))
    process.once('SIGTERM', () => stop('SIGTERM received'))

    if (options.minutes !== undefined) {
        durationTimer = setTimeout(
            () => stop(`${options.minutes} minute run completed`),
            options.minutes * 60_000
        )
        console.log(`Run duration: ${options.minutes} minute(s)`)
    } else {
        console.log('Run duration: until interrupted')
    }

    let datasetId: string | undefined
    try {
        await database.verifySchema()
        datasetId = await database.createDataset(config.locationName, config.boundingBox)
        console.log(`AIS dataset: ${datasetId}`)
        const processor = new EventProcessor(database, datasetId, stats, writeProgress, writeDiagnostic)
        console.log(`Location: ${config.locationName}`)
        console.log(`Bounding box: ${config.boundingBox.join(',')}`)
        await streamOpenWaters({
            url: config.openWatersUrl,
            boundingBox: config.boundingBox,
            signal: controller.signal,
            processFrame: (frame) => processor.process(frame)
        })
        await database.finishDataset(datasetId, 'ready', stats.positions > 0)
        console.log(`AIS dataset ready: ${datasetId}`)
    } catch (error) {
        if (datasetId) {
            try {
                await database.finishDataset(datasetId, 'failed')
            } catch (statusError) {
                console.error(`Unable to mark AIS dataset ${datasetId} as failed`, statusError)
            }
        }
        throw error
    } finally {
        if (durationTimer) clearTimeout(durationTimer)
        await database.close()
        endProgressLine()
        console.log(`Finished: ${formatStats(stats)}`)
    }
}

main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`Fatal error: ${message}`)
    process.exitCode = 1
})
