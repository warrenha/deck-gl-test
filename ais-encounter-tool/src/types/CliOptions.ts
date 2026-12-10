import type { AnalysisParameters } from './AnalysisParameters.js'

export type CliOptions = {
    datasetId?: string
    help: boolean
    parameters: AnalysisParameters
}
