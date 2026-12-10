import { createServer } from 'node:http'

import { loadConfig } from './config.js'
import { Database } from './database.js'

import type { OutgoingHttpHeaders, ServerResponse } from 'node:http'

const config = loadConfig()
const database = new Database(config.databaseUrl)
const DatasetCacheHeaders = {
    'cache-control': 'public, max-age=300, s-maxage=86400, stale-while-revalidate=60'
}

const writeJson = (
    response: ServerResponse,
    status: number,
    body: unknown,
    headers: OutgoingHttpHeaders = {}
): void => {
    response.writeHead(status, {
        'access-control-allow-origin': '*',
        'content-type': 'application/json',
        ...headers
    })
    response.end(JSON.stringify(body))
}

const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`)

    if (request.method === 'GET' && url.pathname === '/health') {
        writeJson(response, 200, { status: 'ok' })
        return
    }

    if (request.method === 'GET' && url.pathname === '/api/basemap') {
        try {
            const basemap = await database.getActiveBasemap()

            if (!basemap) {
                writeJson(response, 404, { error: 'No active basemap is configured' })
                return
            }

            writeJson(response, 200, basemap)
        } catch (error) {
            console.error('Unable to load the basemap configuration', error)
            writeJson(response, 500, { error: 'Unable to load the basemap configuration' })
        }
        return
    }

    if (request.method === 'GET' && url.pathname === '/api/datasets') {
        try {
            const datasets = await database.getActiveDatasets()
            writeJson(response, 200, datasets)
        } catch (error) {
            console.error('Unable to load AIS datasets', error)
            writeJson(response, 500, { error: 'Unable to load AIS datasets' })
        }
        return
    }

    const voyagesMatch = /^\/api\/datasets\/(\d+)\/voyages$/.exec(url.pathname)

    if (request.method === 'GET' && voyagesMatch) {
        try {
            const dataset = await database.getDataset(voyagesMatch[1]!)

            if (!dataset) {
                writeJson(response, 404, { error: 'AIS dataset not found' })
                return
            }

            const [result, metadata] = await Promise.all([
                database.getVoyages(dataset),
                database.getDatasetMetadata(dataset)
            ])

            writeJson(response, 200, {
                dataset,
                datasetInfo: metadata.info,
                datasetLegend: metadata.legend,
                timeOrigin: result.timeOrigin,
                voyages: result.voyages
            }, DatasetCacheHeaders)
        } catch (error) {
            console.error('Unable to load voyages', error)
            writeJson(response, 500, { error: 'Unable to load voyages' })
        }
        return
    }

    const breakdownMatch = /^\/api\/datasets\/(\d+)\/vessel-type-breakdown$/.exec(url.pathname)

    if (request.method === 'GET' && breakdownMatch) {
        try {
            const dataset = await database.getDataset(breakdownMatch[1]!)

            if (!dataset) {
                writeJson(response, 404, { error: 'AIS dataset not found' })
                return
            }

            const breakdown = await database.getVesselTypeBreakdown(dataset)
            writeJson(response, 200, breakdown, DatasetCacheHeaders)
        } catch (error) {
            console.error('Unable to load the vessel type breakdown', error)
            writeJson(response, 500, { error: 'Unable to load the vessel type breakdown' })
        }
        return
    }

    const countryBreakdownMatch = /^\/api\/datasets\/(\d+)\/country-breakdown$/.exec(url.pathname)

    if (request.method === 'GET' && countryBreakdownMatch) {
        try {
            const dataset = await database.getDataset(countryBreakdownMatch[1]!)

            if (!dataset) {
                writeJson(response, 404, { error: 'AIS dataset not found' })
                return
            }

            const breakdown = await database.getVesselFlagBreakdown(dataset)
            writeJson(response, 200, breakdown, DatasetCacheHeaders)
        } catch (error) {
            console.error('Unable to load the vessel flag breakdown', error)
            writeJson(response, 500, { error: 'Unable to load the vessel flag breakdown' })
        }
        return
    }

    const encountersMatch = /^\/api\/datasets\/(\d+)\/encounters$/.exec(url.pathname)

    if (request.method === 'GET' && encountersMatch) {
        try {
            const dataset = await database.getDataset(encountersMatch[1]!)

            if (!dataset) {
                writeJson(response, 404, { error: 'AIS dataset not found' })
                return
            }

            const analysis = await database.getEncounterAnalysis(dataset)
            const headers = analysis.run ? DatasetCacheHeaders : { 'cache-control': 'no-store' }
            writeJson(response, 200, analysis, headers)
        } catch (error) {
            console.error('Unable to load encounter analysis', error)
            writeJson(response, 500, { error: 'Unable to load encounter analysis' })
        }
        return
    }

    writeJson(response, 404, { error: 'Not found' })
})

const shutdown = async (): Promise<void> => {
    server.close()
    await database.close()
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)

server.listen(config.port, () => {
    console.log(`deck-gl-api listening on http://localhost:${config.port}`)
})
