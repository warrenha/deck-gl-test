import type { AisClass, TargetKind } from './types.js'

export type MmsiIdentity = {
    kind: TargetKind
    aisClass: AisClass
    mid: number
}

export function getMmsiIdentity(mmsi: number): MmsiIdentity {
    if (Math.floor(mmsi / 1_000_000) === 111) {
        return {
            kind: 'sar',
            aisClass: null,
            mid: Math.floor(mmsi / 1_000) % 1_000
        }
    }

    if (Math.floor(mmsi / 10_000_000) === 99) {
        return {
            kind: 'aton',
            aisClass: null,
            mid: Math.floor(mmsi / 10_000) % 1_000
        }
    }

    return {
        kind: 'vessel',
        aisClass: 'A',
        mid: Math.floor(mmsi / 1_000_000)
    }
}
