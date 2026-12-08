import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

type Config = {
    databaseUrl: string | undefined
    port: number
}

const PostgresEnvironmentVariables = ['PGHOST', 'PGDATABASE', 'PGUSER', 'PGPASSWORD']

export function loadConfig(): Config {
    const envFile = fileURLToPath(new URL('../.env', import.meta.url))

    if (existsSync(envFile)) process.loadEnvFile(envFile)

    const databaseUrl = process.env.DATABASE_URL
    const port = Number(process.env.PORT ?? 3001)

    if (!databaseUrl && PostgresEnvironmentVariables.some((name) => !process.env[name])) {
        throw new Error('DATABASE_URL or the PGHOST, PGDATABASE, PGUSER and PGPASSWORD variables are required')
    }

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`PORT must be an integer between 1 and 65535, received: ${process.env.PORT}`)
    }

    return { databaseUrl, port }
}
