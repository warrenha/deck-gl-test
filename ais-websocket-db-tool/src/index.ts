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
        `ignored=${stats.ignored}`,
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
        ignored: 0,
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

    const processor = new EventProcessor(database, stats, writeProgress)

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

    try {
        await database.verifySchema()
        console.log(`Location: ${config.locationName}`)
        console.log(`Bounding box: ${config.boundingBox.join(',')}`)
        await streamOpenWaters({
            url: config.openWatersUrl,
            boundingBox: config.boundingBox,
            signal: controller.signal,
            processFrame: (frame) => processor.process(frame)
        })
        const savedDatasets = await database.saveDatasets(
            config.locationName,
            config.boundingBox,
            processor.getVoyageDates()
        )
        console.log(`AIS datasets saved: ${savedDatasets}`)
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
