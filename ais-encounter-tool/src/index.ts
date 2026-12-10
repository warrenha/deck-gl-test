import { analyzeEncounters } from './analyze.js'
import { loadDatabaseUrl, loadEnvironment, parseCliOptions, printHelp } from './config.js'
import { Database } from './database.js'

const AlgorithmVersion = '1.0.0'

const main = async (): Promise<void> => {
    const options = parseCliOptions(process.argv.slice(2))

    if (options.help) {
        printHelp()
        return
    }

    if (!options.datasetId) throw new Error('--dataset is required')

    loadEnvironment()
    const database = new Database(loadDatabaseUrl())
    let runId: string | undefined

    try {
        await database.verifySchema()
        const dataset = await database.getDataset(options.datasetId)
        runId = await database.createRun(dataset.id, AlgorithmVersion, options.parameters)
        console.log(`Analysis run: ${runId}`)
        console.log(`Dataset: ${dataset.locationName} (${dataset.voyageDate}, id=${dataset.id})`)
        console.log('Loading position reports...')
        const reports = await database.getPositionReports(dataset)
        console.log(`Position reports: ${reports.length}`)
        console.log('Calculating encounter episodes...')
        const encounters = analyzeEncounters(dataset, reports, options.parameters)
        await database.completeRun(runId, encounters)
        console.log(`Encounter episodes saved: ${encounters.length}`)
    } catch (error) {
        if (runId) {
            try {
                await database.failRun(runId, error)
            } catch (runError) {
                const message = runError instanceof Error ? runError.message : String(runError)
                console.error(`Unable to mark analysis run as failed: ${message}`)
            }
        }
        throw error
    } finally {
        await database.close()
    }
}

main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`Fatal error: ${message}`)
    process.exitCode = 1
})
