import {
    getPositionData,
    getStaticData,
    hasEventId,
    isAcceptedMessageType,
    parseOpenWatersControlFrame,
    parseOpenWatersEvent
} from './ais.js'
import { Database } from './database.js'

import type { IngestionStats } from './types.js'

const ControlLogLimit = 5
const ControlLogLength = 500
const CredentialKey = /password|token|authorization|secret|api[_-]?key|credential/i

const summarizeControlFrame = (frame: Record<string, unknown>): string => {
    const summary = JSON.stringify(frame, (key, value: unknown) =>
        CredentialKey.test(key) ? '[redacted]' : value
    )
    return summary.length > ControlLogLength ? summary.slice(0, ControlLogLength) + '…' : summary
}

export class EventProcessor {
    constructor(
        private readonly database: Database,
        private readonly datasetId: string,
        private readonly stats: IngestionStats,
        private readonly onProgress: () => void,
        private readonly onDiagnostic: (message: string) => void
    ) {}

    async process(frame: string): Promise<void> {
        this.stats.frames += 1

        if (this.stats.frames % 100 === 0) this.onProgress()

        const event = parseOpenWatersEvent(frame)

        if (!event) {
            const control = parseOpenWatersControlFrame(frame)
            if (control) {
                this.stats.controlFrames += 1
                if (this.stats.controlFrames <= ControlLogLimit) {
                    this.onDiagnostic(`OpenWaters control frame: ${summarizeControlFrame(control)}`)
                }
            } else {
                this.stats.invalid += 1
            }
            return
        }

        if (!isAcceptedMessageType(event.msg_type)) {
            this.stats.unsupportedFrames += 1
            if (this.stats.unsupportedFrames === 1) {
                this.onDiagnostic(`Ignoring unsupported AIS message type: ${JSON.stringify(event.msg_type.slice(0, 100))}`)
            }
            return
        }

        const position = getPositionData(event)

        if (position) {
            if (!hasEventId(event)) {
                this.stats.missingEventIds += 1
                if (this.stats.missingEventIds === 1) {
                    this.onDiagnostic(`Ignoring ${event.msg_type}: missing event ID`)
                }
                return
            }

            const inserted = await this.database.savePosition(this.datasetId, event, position)

            if (inserted) this.stats.positions += 1
            else this.stats.duplicatePositions += 1
            return
        }

        const staticData = getStaticData(event)

        if (staticData) {
            await this.database.saveStaticData(this.datasetId, staticData)
            this.stats.staticUpdates += 1
            return
        }

        this.stats.invalid += 1
    }
}
