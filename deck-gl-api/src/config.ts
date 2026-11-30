import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

type Config = {
    databaseUrl: string
    port: number
}

export function loadConfig(): Config {
    const envFile = fileURLToPath(new URL('../.env', import.meta.url))

    if (existsSync(envFile)) process.loadEnvFile(envFile)

    const databaseUrl = process.env.DATABASE_URL
    const port = Number(process.env.PORT ?? 3001)

    if (!databaseUrl) {
        throw new Error('DATABASE_URL is required; copy deck-gl-api/.env.example to deck-gl-api/.env and configure it')
    }

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`PORT must be an integer between 1 and 65535, received: ${process.env.PORT}`)
    }

    return { databaseUrl, port }
}
