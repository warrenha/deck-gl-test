import type {
    IdentifiedOpenWatersEvent,
    OpenWatersEvent,
    PositionData,
    StaticData
} from './types.js'
import { getMmsiIdentity } from './mmsi.js'

const AcceptedMessageTypes = new Set([
    'AidsToNavigationReport',
    'PositionReport',
    'ShipStaticData',
    'StandardSearchAndRescueAircraftReport'
])

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const asFiniteNumber = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value) ? value : null

const asInteger = (value: unknown): number | null => {
    const number = asFiniteNumber(value)
    return number !== null && Number.isInteger(number) ? number : null
}

const asTrimmedString = (value: unknown): string | null => {
    if (typeof value !== 'string') return null

    const text = value.trim()
    return text.length > 0 ? text : null
}

const asPositiveNumber = (value: unknown): number | null => {
    const number = asFiniteNumber(value)
    return number !== null && number > 0 ? number : null
}

const normalizeMmsi = (value: number): number | null =>
    Number.isInteger(value) && value >= 100000000 && value <= 999999999 ? value : null

const parseTime = (value: string): Date | null => {
    const time = new Date(value)
    return Number.isNaN(time.getTime()) ? null : time
}

const getVoyageDate = (time: Date): string => time.toISOString().slice(0, 10)

const normalizeCourse = (value: unknown): number | null => {
    const course = asFiniteNumber(value)
    return course !== null && course >= 0 && course < 360 ? course : null
}

const normalizeHeading = (value: unknown): number | null => {
    const heading = asInteger(value)
    return heading !== null && heading >= 0 && heading <= 359 ? heading : null
}

const normalizeSpeed = (value: unknown): number | null => {
    const speed = asFiniteNumber(value)
    return speed !== null && speed >= 0 && speed < 102.3 ? speed : null
}

const normalizeEta = (value: unknown, observedAt: Date): { raw: string | null, resolved: Date | null } => {
    if (!isRecord(value)) return { raw: null, resolved: null }

    const month = asInteger(value.Month)
    const day = asInteger(value.Day)
    const hour = asInteger(value.Hour)
    const minute = asInteger(value.Minute)

    if (
        month === null || month < 1 || month > 12 ||
        day === null || day < 1 || day > 31 ||
        hour === null || hour < 0 || hour > 23 ||
        minute === null || minute < 0 || minute > 59
    ) {
        return { raw: null, resolved: null }
    }

    const raw = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ` +
        `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    let year = observedAt.getUTCFullYear()
    let resolved = new Date(Date.UTC(year, month - 1, day, hour, minute))

    if (
        resolved.getUTCMonth() !== month - 1 ||
        resolved.getUTCDate() !== day ||
        resolved.getUTCHours() !== hour ||
        resolved.getUTCMinutes() !== minute
    ) {
        return { raw, resolved: null }
    }

    if (resolved < observedAt) {
        year += 1
        resolved = new Date(Date.UTC(year, month - 1, day, hour, minute))
    }

    return { raw, resolved }
}

export function parseOpenWatersEvent(frame: string): OpenWatersEvent | null {
    let value: unknown

    try {
        value = JSON.parse(frame)
    } catch {
        return null
    }

    if (!isRecord(value) || value.type !== 'event') return null
    if (value.id !== undefined && typeof value.id !== 'string') return null
    if (typeof value.time !== 'string') return null
    if (typeof value.mmsi !== 'number' || !Number.isInteger(value.mmsi)) return null
    if (typeof value.msg_type !== 'string' || !isRecord(value.message)) return null

    return value as OpenWatersEvent
}

export function hasEventId(event: OpenWatersEvent): event is IdentifiedOpenWatersEvent {
    return typeof event.id === 'string' && event.id.length > 0
}

export function parseOpenWatersControlFrame(frame: string): Record<string, unknown> | null {
    try {
        const value: unknown = JSON.parse(frame)
        return isRecord(value) && typeof value.type === 'string' && value.type !== 'event' ? value : null
    } catch {
        return null
    }
}

export function isAcceptedMessageType(messageType: string): boolean {
    return AcceptedMessageTypes.has(messageType)
}

export function getPositionData(event: OpenWatersEvent): PositionData | null {
    const isAton = event.msg_type === 'AidsToNavigationReport'
    const isSarReport = event.msg_type === 'StandardSearchAndRescueAircraftReport'

    if (event.msg_type !== 'PositionReport' && !isAton && !isSarReport) return null

    const mmsi = normalizeMmsi(event.mmsi)
    const observedAt = parseTime(event.time)
    const latitude = asFiniteNumber(event.lat ?? event.message.Latitude)
    const longitude = asFiniteNumber(event.lon ?? event.message.Longitude)

    if (!mmsi || !observedAt || latitude === null || longitude === null) return null
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null

    const identity = getMmsiIdentity(mmsi)
    const name = isAton
        ? [event.message.Name, event.message.NameExtension]
            .map(asTrimmedString)
            .filter((part): part is string => part !== null)
            .join(' ') || null
        : null

    return {
        mmsi,
        kind: isAton ? 'aton' : isSarReport ? 'sar' : identity.kind,
        aisClass: isAton || isSarReport ? null : identity.aisClass,
        mid: identity.mid,
        name,
        observedAt,
        voyageDate: getVoyageDate(observedAt),
        latitude,
        longitude,
        speedOverGround: isAton ? null : normalizeSpeed(event.message.Sog),
        courseOverGround: isAton ? null : normalizeCourse(event.message.Cog),
        trueHeading: isAton ? null : normalizeHeading(event.message.TrueHeading),
        navigationalStatus: isAton ? null : asInteger(event.message.NavigationalStatus)
    }
}

export function getStaticData(event: OpenWatersEvent): StaticData | null {
    if (event.msg_type !== 'ShipStaticData') return null

    const mmsi = normalizeMmsi(event.mmsi)
    const observedAt = parseTime(event.time)

    if (!mmsi || !observedAt) return null

    const identity = getMmsiIdentity(mmsi)

    const dimensions = isRecord(event.message.Dimension) ? event.message.Dimension : {}
    const bow = asPositiveNumber(dimensions.A)
    const stern = asPositiveNumber(dimensions.B)
    const port = asPositiveNumber(dimensions.C)
    const starboard = asPositiveNumber(dimensions.D)
    const imoNumber = asInteger(event.message.ImoNumber)

    if (imoNumber === null || imoNumber < 0 || imoNumber > 9999999) return null

    const shipType = asInteger(event.message.Type)
    const eta = normalizeEta(event.message.Eta, observedAt)

    return {
        mmsi,
        kind: identity.kind,
        aisClass: identity.aisClass,
        mid: identity.mid,
        observedAt,
        voyageDate: getVoyageDate(observedAt),
        imo: imoNumber > 0 ? imoNumber : null,
        name: asTrimmedString(event.message.Name),
        callSign: asTrimmedString(event.message.CallSign),
        shipType: shipType !== null && shipType >= 0 && shipType <= 99 ? shipType : null,
        lengthMetres: bow !== null && stern !== null ? bow + stern : null,
        beamMetres: port !== null && starboard !== null ? port + starboard : null,
        draughtMetres: asPositiveNumber(event.message.MaximumStaticDraught),
        dimensionToBowMetres: bow,
        dimensionToSternMetres: stern,
        dimensionToPortMetres: port,
        dimensionToStarboardMetres: starboard,
        destination: asTrimmedString(event.message.Destination),
        etaRaw: eta.raw,
        etaResolved: eta.resolved
    }
}
