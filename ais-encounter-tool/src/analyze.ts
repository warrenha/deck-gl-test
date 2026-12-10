import { createProjection } from './geo.js'

import type { AnalysisParameters } from './types/AnalysisParameters.js'
import type { Dataset } from './types/Dataset.js'
import type { Encounter } from './types/Encounter.js'
import type { EncounterObservation } from './types/EncounterObservation.js'
import type { PositionReport } from './types/PositionReport.js'
import type { Sample } from './types/Sample.js'

type ActiveEncounter = {
    first: EncounterObservation
    last: EncounterObservation
    closest: EncounterObservation
    minimumDistanceMetres: number
    sampleCount: number
}

const NauticalMileMetres = 1852
const KnotsToMetresPerSecond = 0.514444

const compareIds = (a: string, b: string): number => {
    const first = BigInt(a)
    const second = BigInt(b)
    return first < second ? -1 : first > second ? 1 : 0
}

const groupReports = (reports: PositionReport[]): Map<string, PositionReport[]> => {
    const voyages = new Map<string, PositionReport[]>()

    for (const report of reports) {
        const voyage = voyages.get(report.voyageId)
        if (voyage) voyage.push(report)
        else voyages.set(report.voyageId, [report])
    }

    return voyages
}

const createSamples = (
    reports: PositionReport[],
    referenceLatitude: number,
    parameters: AnalysisParameters
): Map<number, Sample[]> => {
    const projection = createProjection(referenceLatitude)
    const intervalMilliseconds = parameters.sampleIntervalSeconds * 1000
    const maximumGapMilliseconds = parameters.maximumInterpolationGapSeconds * 1000
    const buckets = new Map<number, Map<string, Sample>>()

    for (const voyage of groupReports(reports).values()) {
        for (let index = 0; index < voyage.length - 1; index += 1) {
            const first = voyage[index]!
            const second = voyage[index + 1]!
            const firstTime = first.observedAt.getTime()
            const secondTime = second.observedAt.getTime()
            const durationMilliseconds = secondTime - firstTime

            if (durationMilliseconds <= 0 || durationMilliseconds > maximumGapMilliseconds) continue

            const [firstX, firstY] = projection.project(first.longitude, first.latitude)
            const [secondX, secondY] = projection.project(second.longitude, second.latitude)
            const durationSeconds = durationMilliseconds / 1000
            const velocityX = (secondX - firstX) / durationSeconds
            const velocityY = (secondY - firstY) / durationSeconds
            const firstSampleTime = Math.ceil(firstTime / intervalMilliseconds) * intervalMilliseconds

            for (let sampledAt = firstSampleTime; sampledAt <= secondTime; sampledAt += intervalMilliseconds) {
                const ratio = (sampledAt - firstTime) / durationMilliseconds
                const x = firstX + (secondX - firstX) * ratio
                const y = firstY + (secondY - firstY) * ratio
                const [longitude, latitude] = projection.unproject(x, y)
                const sample: Sample = {
                    voyageId: first.voyageId,
                    mmsi: first.mmsi,
                    sampledAt: new Date(sampledAt),
                    longitude,
                    latitude,
                    x,
                    y,
                    velocityX,
                    velocityY
                }
                let bucket = buckets.get(sampledAt)

                if (!bucket) {
                    bucket = new Map<string, Sample>()
                    buckets.set(sampledAt, bucket)
                }

                bucket.set(sample.voyageId, sample)
            }
        }
    }

    return new Map(
        [...buckets.entries()]
            .sort(([a], [b]) => a - b)
            .map(([time, samples]) => [time, [...samples.values()]])
    )
}

const createObservation = (
    first: Sample,
    second: Sample,
    referenceLatitude: number,
    parameters: AnalysisParameters
): EncounterObservation | null => {
    const differenceX = second.x - first.x
    const differenceY = second.y - first.y
    const distanceMetres = Math.hypot(differenceX, differenceY)
    const relativeVelocityX = second.velocityX - first.velocityX
    const relativeVelocityY = second.velocityY - first.velocityY
    const relativeSpeedSquared = relativeVelocityX ** 2 + relativeVelocityY ** 2
    const firstSpeedKnots = Math.hypot(first.velocityX, first.velocityY) / KnotsToMetresPerSecond
    const secondSpeedKnots = Math.hypot(second.velocityX, second.velocityY) / KnotsToMetresPerSecond

    if (
        firstSpeedKnots < parameters.minimumVesselSpeedKnots &&
        secondSpeedKnots < parameters.minimumVesselSpeedKnots
    ) {
        return null
    }

    const horizonSeconds = parameters.predictionHorizonMinutes * 60
    const thresholdMetres = parameters.encounterDistanceNauticalMiles * NauticalMileMetres
    const rawTcpa = relativeSpeedSquared > 0.0001
        ? -(differenceX * relativeVelocityX + differenceY * relativeVelocityY) / relativeSpeedSquared
        : 0
    const predictsFutureApproach = rawTcpa >= 0 && rawTcpa <= horizonSeconds
    const predictedTcpa = predictsFutureApproach ? rawTcpa : 0
    const dcpaMetres = predictsFutureApproach
        ? Math.hypot(
            differenceX + relativeVelocityX * predictedTcpa,
            differenceY + relativeVelocityY * predictedTcpa
        )
        : distanceMetres

    if (distanceMetres > thresholdMetres && dcpaMetres > thresholdMetres) return null

    const firstClosestX = first.x + first.velocityX * predictedTcpa
    const firstClosestY = first.y + first.velocityY * predictedTcpa
    const secondClosestX = second.x + second.velocityX * predictedTcpa
    const secondClosestY = second.y + second.velocityY * predictedTcpa
    const projection = createProjection(referenceLatitude)
    const [closestLongitude, closestLatitude] = projection.unproject(
        (firstClosestX + secondClosestX) / 2,
        (firstClosestY + secondClosestY) / 2
    )
    const [voyageAId, voyageBId] = compareIds(first.voyageId, second.voyageId) < 0
        ? [first.voyageId, second.voyageId]
        : [second.voyageId, first.voyageId]

    return {
        voyageAId,
        voyageBId,
        observedAt: first.sampledAt,
        closestAt: new Date(first.sampledAt.getTime() + predictedTcpa * 1000),
        closestLongitude,
        closestLatitude,
        distanceMetres,
        dcpaMetres,
        tcpaSeconds: predictedTcpa,
        relativeSpeedKnots: Math.sqrt(relativeSpeedSquared) / KnotsToMetresPerSecond
    }
}

const findObservations = (
    samples: Sample[],
    referenceLatitude: number,
    parameters: AnalysisParameters
): EncounterObservation[] => {
    const candidateDistanceMetres = parameters.candidateDistanceNauticalMiles * NauticalMileMetres
    const grid = new Map<string, Sample[]>()
    const observations: EncounterObservation[] = []

    for (const sample of samples) {
        const column = Math.floor(sample.x / candidateDistanceMetres)
        const row = Math.floor(sample.y / candidateDistanceMetres)

        for (let xOffset = -1; xOffset <= 1; xOffset += 1) {
            for (let yOffset = -1; yOffset <= 1; yOffset += 1) {
                const neighbours = grid.get(`${column + xOffset}:${row + yOffset}`) ?? []

                for (const neighbour of neighbours) {
                    if (Math.hypot(sample.x - neighbour.x, sample.y - neighbour.y) > candidateDistanceMetres) {
                        continue
                    }

                    const observation = createObservation(neighbour, sample, referenceLatitude, parameters)
                    if (observation) observations.push(observation)
                }
            }
        }

        const key = `${column}:${row}`
        const cell = grid.get(key)
        if (cell) cell.push(sample)
        else grid.set(key, [sample])
    }

    return observations
}

const summarizeEpisode = (episode: ActiveEncounter): Encounter => {
    return {
        voyageAId: episode.first.voyageAId,
        voyageBId: episode.first.voyageBId,
        startedAt: episode.first.observedAt,
        closestAt: episode.closest.closestAt,
        endedAt: episode.last.observedAt,
        closestLongitude: episode.closest.closestLongitude,
        closestLatitude: episode.closest.closestLatitude,
        minimumDistanceMetres: episode.minimumDistanceMetres,
        dcpaMetres: episode.closest.dcpaMetres,
        tcpaSeconds: episode.closest.tcpaSeconds,
        relativeSpeedKnots: episode.closest.relativeSpeedKnots,
        sampleCount: episode.sampleCount
    }
}

const analyzeSamples = (
    samples: Map<number, Sample[]>,
    referenceLatitude: number,
    parameters: AnalysisParameters
): Encounter[] => {
    const active = new Map<string, ActiveEncounter>()
    const encounters: Encounter[] = []
    const maximumGapMilliseconds = parameters.episodeGapSeconds * 1000

    for (const [time, bucket] of samples) {
        for (const [key, episode] of active) {
            if (time - episode.last.observedAt.getTime() > maximumGapMilliseconds) {
                encounters.push(summarizeEpisode(episode))
                active.delete(key)
            }
        }

        for (const observation of findObservations(bucket, referenceLatitude, parameters)) {
            const key = `${observation.voyageAId}:${observation.voyageBId}`
            const episode = active.get(key)

            if (!episode) {
                active.set(key, {
                    first: observation,
                    last: observation,
                    closest: observation,
                    minimumDistanceMetres: observation.distanceMetres,
                    sampleCount: 1
                })
                continue
            }

            episode.last = observation
            episode.minimumDistanceMetres = Math.min(
                episode.minimumDistanceMetres,
                observation.distanceMetres
            )
            episode.sampleCount += 1
            if (observation.dcpaMetres < episode.closest.dcpaMetres) episode.closest = observation
        }
    }

    for (const episode of active.values()) encounters.push(summarizeEpisode(episode))

    return encounters.sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
}

export const analyzeEncounters = (
    dataset: Dataset,
    reports: PositionReport[],
    parameters: AnalysisParameters
): Encounter[] => {
    const referenceLatitude = (dataset.bounds[1] + dataset.bounds[3]) / 2
    const samples = createSamples(reports, referenceLatitude, parameters)
    return analyzeSamples(samples, referenceLatitude, parameters)
}
