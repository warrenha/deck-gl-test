import WebSocket from 'ws'

import type { BoundingBox } from './types.js'
import type { RawData } from 'ws'

type StreamOptions = {
    url: string
    boundingBox: BoundingBox
    signal: AbortSignal
    processFrame: (frame: string) => Promise<void>
}

const waitForRetry = (milliseconds: number, signal: AbortSignal): Promise<void> =>
    new Promise((resolve) => {
        if (signal.aborted) {
            resolve()
            return
        }

        const timeout = setTimeout(resolve, milliseconds)
        signal.addEventListener('abort', () => {
            clearTimeout(timeout)
            resolve()
        }, { once: true })
    })

const streamOnce = async (options: StreamOptions): Promise<void> => {
    const socket = new WebSocket(options.url)
    let processing = Promise.resolve()
    let processingError: unknown

    await new Promise<void>((resolve) => {
        const closeSocket = (): void => socket.close(1000, 'Client stopping')

        options.signal.addEventListener('abort', closeSocket, { once: true })

        socket.on('open', () => {
            console.log('WebSocket connected (handshake complete).')
            socket.send(JSON.stringify({
                type: 'subscribe',
                bbox: [options.boundingBox],
                snapshot: true
            }))
        })

        socket.on('message', (data: RawData) => {
            processing = processing
                .then(() => options.processFrame(data.toString()))
                .catch((error: unknown) => {
                    processingError = error
                    socket.close(1011, 'Database processing failed')
                })
        })

        socket.on('error', (error) => {
            if (!options.signal.aborted) console.error(`WebSocket error: ${error.message}`)
        })

        socket.on('close', () => {
            options.signal.removeEventListener('abort', closeSocket)
            resolve()
        })
    })

    await processing
    if (processingError) throw processingError
}

export async function streamOpenWaters(options: StreamOptions): Promise<void> {
    let retryDelay = 1_000

    while (!options.signal.aborted) {
        console.log(`Connecting to ${options.url}`)
        await streamOnce(options)

        if (options.signal.aborted) break

        console.log(`Connection closed; retrying in ${retryDelay / 1_000} seconds`)
        await waitForRetry(retryDelay, options.signal)
        retryDelay = Math.min(retryDelay * 2, 30_000)
    }
}
