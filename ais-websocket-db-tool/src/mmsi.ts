import type { AisClass, TargetKind } from './types.js'

export type MmsiIdentity = {
    kind: TargetKind
    aisClass: AisClass
    mid: number
}

export function getMmsiIdentity(mmsi: number): MmsiIdentity {
    if (Math.floor(mmsi / 1_000_000) === 111) {
        const mid = Math.floor(mmsi / 1_000) % 1_000

        return {
            kind: 'sar',
            aisClass: null,
            mid
        }
    }

    if (Math.floor(mmsi / 10_000_000) === 99) {
        const mid = Math.floor(mmsi / 10_000) % 1_000

        return {
            kind: 'aton',
            aisClass: null,
            mid
        }
    }

    const mid = Math.floor(mmsi / 1_000_000)

    return {
        kind: 'vessel',
        aisClass: 'A',
        mid
    }
}
