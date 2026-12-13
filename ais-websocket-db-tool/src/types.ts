export type BoundingBox = [number, number, number, number]
export type AisClass = 'A' | 'B' | null
export type TargetKind = 'vessel' | 'aton' | 'base' | 'sar' | 'gear'

export type Config = {
    databaseUrl: string
    openWatersUrl: string
    locationName: string
    boundingBox: BoundingBox
}

export type CliOptions = {
    help: boolean
    minutes?: number
}

export type OpenWatersEvent = {
    type: 'event'
    id?: string
    time: string
    source?: string
    station?: string
    mmsi: number
    msg_type: string
    lat?: number
    lon?: number
    message: Record<string, unknown>
}

export type IdentifiedOpenWatersEvent = OpenWatersEvent & {
    id: string
}

export type PositionData = {
    mmsi: number
    kind: TargetKind
    aisClass: AisClass
    mid: number
    name: string | null
    observedAt: Date
    voyageDate: string
    latitude: number
    longitude: number
    speedOverGround: number | null
    courseOverGround: number | null
    trueHeading: number | null
    navigationalStatus: number | null
}

export type StaticData = {
    mmsi: number
    kind: TargetKind
    aisClass: AisClass
    mid: number
    observedAt: Date
    voyageDate: string
    imo: number | null
    name: string | null
    callSign: string | null
    shipType: number | null
    lengthMetres: number | null
    beamMetres: number | null
    draughtMetres: number | null
    dimensionToBowMetres: number | null
    dimensionToSternMetres: number | null
    dimensionToPortMetres: number | null
    dimensionToStarboardMetres: number | null
    destination: string | null
    etaRaw: string | null
    etaResolved: Date | null
}

export type IngestionStats = {
    frames: number
    controlFrames: number
    unsupportedFrames: number
    missingEventIds: number
    invalid: number
    positions: number
    duplicatePositions: number
    staticUpdates: number
}
