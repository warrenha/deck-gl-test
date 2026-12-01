import {
    getPositionData,
    getStaticData,
    hasEventId,
    isAcceptedMessageType,
    isOpenWatersControlFrame,
    parseOpenWatersEvent
} from './ais.js'
import { Database } from './database.js'

import type { IngestionStats } from './types.js'

export class EventProcessor {
    private readonly voyageDates = new Set<string>()

    constructor(
        private readonly database: Database,
        private readonly stats: IngestionStats,
        private readonly onProgress: () => void = () => undefined
    ) {}

    async process(frame: string): Promise<void> {
        this.stats.frames += 1

        if (this.stats.frames % 100 === 0) this.onProgress()

        const event = parseOpenWatersEvent(frame)

        if (!event) {
            if (isOpenWatersControlFrame(frame)) this.stats.ignored += 1
            else this.stats.invalid += 1
            return
        }

        if (!isAcceptedMessageType(event.msg_type)) {
            this.stats.ignored += 1
            return
        }

        const position = getPositionData(event)

        if (position) {
            if (!hasEventId(event)) {
                this.stats.ignored += 1
                return
            }

            const inserted = await this.database.savePosition(event, position)
            this.voyageDates.add(position.voyageDate)

            if (inserted) this.stats.positions += 1
            else this.stats.duplicatePositions += 1
            return
        }

        const staticData = getStaticData(event)

        if (staticData) {
            await this.database.saveStaticData(staticData)
            this.stats.staticUpdates += 1
            return
        }

        this.stats.invalid += 1
    }

    getVoyageDates(): string[] {
        return [...this.voyageDates].sort()
    }
}
