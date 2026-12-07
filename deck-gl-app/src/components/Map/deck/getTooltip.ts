import type { PickingInfo } from 'deck.gl'
import type { VesselTrip } from '../../../types/VesselTrip'

const escapeHtml = (value: string): string => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')

const getFieldHtml = (label: string, value: string): string => `
    <div class="vessel-tooltip__field">
        <span class="vessel-tooltip__label">${label}:</span>
        <span class="vessel-tooltip__value">${escapeHtml(value)}</span>
    </div>
`

const getFlagCode = (code: string | null): string => {
    if (!code || !/^[A-Za-z]{2}$/.test(code)) return ''

    return code.toLowerCase()
}

const getCurrentSpeed = (trip: VesselTrip, currentTime: number): number | null => {
    let speed: number | null = null

    for (const point of trip.waypoints) {
        if (point.timestamp > currentTime) break
        speed = Number.isFinite(point.speedOverGroundKnots) ? point.speedOverGroundKnots : null
    }

    return speed
}

const getTooltip = ({ object }: PickingInfo<VesselTrip>, currentTime: number) => {
    if (!object) return null

    const flag = getFlagCode(object.flag)
    const name = escapeHtml(object.name ?? `MMSI ${object.mmsi}`)
    const flagHtml = flag ? `
        <img
            class="vessel-tooltip__flag"
            src="https://flagcdn.com/w40/${flag}.png"
            srcset="https://flagcdn.com/w80/${flag}.png 2x"
            width="30"
            alt="${flag.toUpperCase()} flag"
        >
    ` : ''
    const fields: string[] = []

    if (object.shipTypeDescription) {
        //const code = object.shipType === null ? '' : ` (${object.shipType})`
        fields.push(getFieldHtml('Type', `${object.shipTypeDescription}`))
    } else if (object.shipType !== null) {
        fields.push(getFieldHtml('Type code', String(object.shipType)))
    }

    if (object.shipTypeGroup) fields.push(getFieldHtml('Group', object.shipTypeGroup))
    if (object.destination) fields.push(getFieldHtml('Destination', object.destination))

    const speed = getCurrentSpeed(object, currentTime)
    if (speed !== null) fields.push(getFieldHtml('Speed', `${speed.toFixed(1)} kn`))

    return {
        html: `
            <div class="vessel-tooltip">
                <div class="vessel-tooltip__heading">
                    <div>${flagHtml}</div>
                    <div>${name}</div>
                </div>
                <div class="vessel-tooltip__fields">
                    ${fields.join('')}
                </div>
            </div>
        `
    }
}

export default getTooltip
