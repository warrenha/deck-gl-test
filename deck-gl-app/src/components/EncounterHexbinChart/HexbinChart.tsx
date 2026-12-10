import { hexbin } from 'd3-hexbin'
import { scaleLinear, scaleSqrt } from 'd3-scale'
import { useEffect, useId, useRef, useState } from 'react'

import type { EncounterAnalysis, EncounterPoint } from '../../types/EncounterAnalysis'

type Props = {
    analysis: EncounterAnalysis
    encounters: EncounterPoint[]
}

const DefaultWidth = 900
const MinimumWidth = 520
const Height = 480
const LeftMargin = 70
const RightMargin = 24
const TopMargin = 24
const BottomMargin = 62
const HexagonRadius = 18
const CountFormatter = new Intl.NumberFormat('en')

const getBinStrength = (count: number, maximum: number): number => {
    if (maximum <= 1) return 0
    return Math.log(count) / Math.log(maximum)
}

const getParameter = (analysis: EncounterAnalysis, name: string, fallback: number): number => {
    const value = analysis.run?.parameters[name]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

const getAverage = (points: EncounterPoint[], accessor: (p: EncounterPoint) => number): number =>
    points.reduce((sum, point) => sum + accessor(point), 0) / points.length

const HexbinChart = (props: Props) => {
    const { analysis, encounters } = props
    const container = useRef<HTMLDivElement>(null)
    const clipId = `encounter-hexbin-${useId().replaceAll(':', '')}`
    const [width, setWidth] = useState(DefaultWidth)
    const xMaximum = getParameter(
        analysis,
        'encounterDistanceNauticalMiles',
        Math.max(...encounters.map((e) => e.dcpaNauticalMiles), 1)
    )
    const yMaximum = getParameter(
        analysis,
        'predictionHorizonMinutes',
        Math.max(...encounters.map((e) => e.tcpaMinutes), 30)
    )
    const chartWidth = Math.max(width, MinimumWidth)
    const x = scaleLinear().domain([0, xMaximum]).nice(5).range([LeftMargin, chartWidth - RightMargin])
    const y = scaleLinear().domain([0, yMaximum]).nice(5).range([Height - BottomMargin, TopMargin])
    const generator = hexbin<EncounterPoint>()
        .x((e) => x(e.dcpaNauticalMiles))
        .y((e) => y(e.tcpaMinutes))
        .radius(HexagonRadius)
        .extent([[LeftMargin, TopMargin], [chartWidth - RightMargin, Height - BottomMargin]])
    const bins = generator(encounters)
    const maximumBinCount = Math.max(...bins.map((b) => b.length), 1)
    const radius = scaleSqrt()
        .domain(maximumBinCount > 1 ? [1, maximumBinCount] : [0, 1])
        .range(maximumBinCount > 1 ? [3, HexagonRadius] : [0, 6])

    useEffect(() => {
        const element = container.current
        if (!element) return

        const updateWidth = () => {
            if (element.clientWidth > 0) setWidth(element.clientWidth)
        }
        const observer = new ResizeObserver(updateWidth)

        updateWidth()
        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    return (
        <div className="encounter-hexbin__scroll" ref={container}>
            <svg
                className="encounter-hexbin__chart"
                width={chartWidth}
                height={Height}
                role="img"
                aria-label="Hexbin chart of potential vessel encounters by DCPA and TCPA"
            >
                <title>Potential vessel encounters by distance and time at closest approach</title>
                <defs>
                    <clipPath id={clipId}>
                        <rect
                            x={LeftMargin}
                            y={TopMargin}
                            width={chartWidth - LeftMargin - RightMargin}
                            height={Height - TopMargin - BottomMargin}
                        />
                    </clipPath>
                </defs>
                {x.ticks(5).map((tick) => (
                    <g key={`x-${tick}`}>
                        <line
                            className="encounter-hexbin__grid"
                            x1={x(tick)}
                            x2={x(tick)}
                            y1={TopMargin}
                            y2={Height - BottomMargin}
                        />
                        <text
                            className="encounter-hexbin__tick"
                            x={x(tick)}
                            y={Height - BottomMargin + 22}
                            textAnchor="middle"
                        >
                            {tick.toFixed(1)}
                        </text>
                    </g>
                ))}
                {y.ticks(5).map((tick) => (
                    <g key={`y-${tick}`}>
                        <line
                            className="encounter-hexbin__grid"
                            x1={LeftMargin}
                            x2={chartWidth - RightMargin}
                            y1={y(tick)}
                            y2={y(tick)}
                        />
                        <text
                            className="encounter-hexbin__tick"
                            x={LeftMargin - 12}
                            y={y(tick)}
                            textAnchor="end"
                            dominantBaseline="middle"
                        >
                            {tick.toFixed(0)}
                        </text>
                    </g>
                ))}
                <line
                    className="encounter-hexbin__axis"
                    x1={LeftMargin}
                    x2={chartWidth - RightMargin}
                    y1={Height - BottomMargin}
                    y2={Height - BottomMargin}
                />
                <line
                    className="encounter-hexbin__axis"
                    x1={LeftMargin}
                    x2={LeftMargin}
                    y1={TopMargin}
                    y2={Height - BottomMargin}
                />
                <g clipPath={`url(#${clipId})`}>
                    {bins.map((bin) => {
                        const averageDcpa = getAverage(bin, (e) => e.dcpaNauticalMiles)
                        const averageTcpa = getAverage(bin, (e) => e.tcpaMinutes)
                        const strength = getBinStrength(bin.length, maximumBinCount)
                        const label = `${CountFormatter.format(bin.length)} encounter${bin.length === 1 ? '' : 's'}\n` +
                            `Average DCPA: ${averageDcpa.toFixed(2)} nm\n` +
                            `Average TCPA: ${averageTcpa.toFixed(1)} minutes`

                        return (
                            <path
                                className="encounter-hexbin__hexagon"
                                key={`${bin.x}:${bin.y}`}
                                d={`M${bin.x},${bin.y}${generator.hexagon(radius(bin.length))}`}
                                fillOpacity={0.2 + strength * 0.65}
                            >
                                <title>{label}</title>
                            </path>
                        )
                    })}
                </g>
                <text
                    className="encounter-hexbin__axis-label"
                    x={(LeftMargin + chartWidth - RightMargin) / 2}
                    y={Height - 12}
                    textAnchor="middle"
                >
                    Distance at closest point of approach (DCPA, nautical miles)
                </text>
                <text
                    className="encounter-hexbin__axis-label"
                    transform={`translate(18 ${(TopMargin + Height - BottomMargin) / 2}) rotate(-90)`}
                    textAnchor="middle"
                >
                    Time to closest point of approach (TCPA, minutes)
                </text>
                <text
                    className="encounter-hexbin__direction"
                    x={LeftMargin + 8}
                    y={Height - BottomMargin - 10}
                >
                    closer and sooner
                </text>
            </svg>
        </div>
    )
}

export default HexbinChart
