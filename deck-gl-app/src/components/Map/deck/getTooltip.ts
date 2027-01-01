import type { PickingInfo } from 'deck.gl'
import type { VesselTrip } from '../../../types/VesselTrip'

type VesselDetails = Pick<
    VesselTrip, 'mmsi' | 'flag' | 'name' | 'shipType' | 'shipTypeDescription' | 'shipTypeGroup' | 'destination'
>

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

const ReportTimeFormatter = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'UTC'
})

const formatReportTime = (observedAt: string): string => {
    const reportTime = new Date(observedAt)
    const age = Math.max(0, Math.floor((Date.now() - reportTime.getTime()) / 1_000))
    const ageLabel = age < 60 ? `${age} s ago` : `${Math.floor(age / 60)} min ago`
    return `${ReportTimeFormatter.format(reportTime)} UTC (${ageLabel})`
}

const getCurrentSpeed = (trip: VesselTrip, currentTime: number): number | null => {
    let speed: number | null = null

    for (const point of trip.waypoints) {
        if (point.timestamp > currentTime) break
        speed = Number.isFinite(point.speedOverGroundKnots) ? point.speedOverGroundKnots : null
    }

    return speed
}

export const getVesselTooltip = (vessel: VesselDetails, speed: number | null, observedAt?: string) => {
    const flag = getFlagCode(vessel.flag)
    const name = escapeHtml(vessel.name ?? `MMSI ${vessel.mmsi}`)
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

    if (vessel.shipTypeDescription) {
        fields.push(getFieldHtml('Type', vessel.shipTypeDescription))
    } else if (vessel.shipType !== null) {
        fields.push(getFieldHtml('Type code', String(vessel.shipType)))
    }

    if (vessel.shipTypeGroup) fields.push(getFieldHtml('Group', vessel.shipTypeGroup))
    if (vessel.destination) fields.push(getFieldHtml('Destination', vessel.destination))
    if (speed !== null) fields.push(getFieldHtml('Speed', `${speed.toFixed(1)} kn`))
    if (observedAt) fields.push(getFieldHtml('Last report', formatReportTime(observedAt)))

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

const getTooltip = ({ object }: PickingInfo<{ trip: VesselTrip }>, currentTime: number) =>
    object ? getVesselTooltip(object.trip, getCurrentSpeed(object.trip, currentTime)) : null

export default getTooltip
