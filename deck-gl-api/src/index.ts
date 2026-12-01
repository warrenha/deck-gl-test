import { createServer } from 'node:http'

import { loadConfig } from './config.js'
import { Database } from './database.js'

import type { ServerResponse } from 'node:http'

const DatePattern = /^\d{4}-\d{2}-\d{2}$/
const config = loadConfig()
const database = new Database(config.databaseUrl)

const writeJson = (response: ServerResponse, status: number, body: unknown): void => {
    response.writeHead(status, {
        'access-control-allow-origin': '*',
        'content-type': 'application/json'
    })
    response.end(JSON.stringify(body))
}

const isValidDate = (value: string): boolean => {
    if (!DatePattern.test(value)) return false

    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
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

    if (request.method === 'GET' && url.pathname === '/api/voyages') {
        const date = url.searchParams.get('date')

        if (!date || !isValidDate(date)) {
            writeJson(response, 400, { error: 'date must be a valid date in YYYY-MM-DD format' })
            return
        }

        try {
            const result = await database.getVoyages(date)

            writeJson(response, 200, {
                date,
                timeOrigin: result.timeOrigin,
                voyages: result.voyages
            })
        } catch (error) {
            console.error('Unable to load voyages', error)
            writeJson(response, 500, { error: 'Unable to load voyages' })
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
