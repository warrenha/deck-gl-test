import { format } from 'd3-format'
import { quantize } from 'd3-interpolate'
import { scaleLinear } from 'd3-scale'
import { useEffect, useRef, useState } from 'react'

import type { Continent, VesselFlagBreakdown } from '../../types/VesselFlagBreakdown'

type Props = {
    breakdown: VesselFlagBreakdown
}

const Width = 960
const LeftMargin = 180
const RightMargin = 54
const MinPlotWidth = 80
const TopMargin = 52
const BottomMargin = 16
const RowHeight = 29
const BarHeight = 18
const FlagWidth = 24
const FlagHeight = 16
const LabelGap = 8
const BarGap = 12
const FlagX = LeftMargin - BarGap - FlagWidth
const CountryX = FlagX - LabelGap
const TickFormatter = format('.2~s')
const CountFormatter = new Intl.NumberFormat('en')

const ContinentOrder: Continent[] = [
    'Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America', 'Unknown'
]
const ContinentColors: Record<Continent, string> = {
    Africa: '#caa452',
    Asia: '#f73f3f',
    Europe: '#56cc56',
    'North America': '#3e98da',
    Oceania: '#d546d5',
    'South America': '#58d2d2',
    Unknown: '#cecece'
}

const shortenName = (name: string): string => name.length > 27 ? `${name.slice(0, 26)}…` : name

const HorizontalBarChart = (props: Props) => {
    const { breakdown } = props
    const container = useRef<HTMLDivElement>(null)
    const [width, setWidth] = useState(Width)
    const max = Math.max(...breakdown.countries.map((c) => c.vesselCount), 1)
    const height = TopMargin + breakdown.countries.length * RowHeight + BottomMargin
    const chartWidth = Math.max(width, LeftMargin + RightMargin + MinPlotWidth)
    const x = scaleLinear()
        .domain([0, max])
        .nice(5)
        .range([LeftMargin, chartWidth - RightMargin])
    const ticks = x.ticks(5)
    const chartBottom = height - BottomMargin
    const continents = ContinentOrder.filter((c) => breakdown.countries.some((country) => country.continent === c))

    useEffect(() => {
        const element = container.current

        if (!element) {
            return
        }

        const updateWidth = () => {
            if (element.clientWidth > 0) {
                setWidth(element.clientWidth)
            }
        }
        const observer = new ResizeObserver(updateWidth)

        updateWidth()
        observer.observe(element)

        return () => observer.disconnect()
    }, [])

    return (
        <div className="vessel-flag-chart__scroll" ref={container}>
            <svg
                className="vessel-flag-chart__chart"
                width={chartWidth}
                height={height}
                role="img"
                aria-label="Horizontal bar chart of vessels by flag country"
            >
                <title>Top 20 vessel flag countries</title>
                <line
                    className="vessel-flag-chart__axis-line"
                    x1={LeftMargin}
                    x2={chartWidth - RightMargin}
                    y1={TopMargin - 12}
                    y2={TopMargin - 12}
                />
                {ticks.map((tick) => {
                    const position = x(tick)

                    return (
                        <g key={tick}>
                            <line
                                className="vessel-flag-chart__grid-line"
                                x1={position}
                                x2={position}
                                y1={TopMargin - 12}
                                y2={chartBottom}
                            />
                            <text
                                className="vessel-flag-chart__tick"
                                x={position}
                                y={TopMargin - 20}
                                textAnchor="middle"
                            >
                                {TickFormatter(tick)}
                            </text>
                        </g>
                    )
                })}
                {breakdown.countries.map((country, index) => {
                    const name = country.countryName
                    const y = TopMargin + index * RowHeight
                    const percentage = breakdown.totalVessels > 0
                        ? country.vesselCount / breakdown.totalVessels * 100
                        : 0
                    const tooltip = `${name} · ${country.continent}\n${CountFormatter.format(country.vesselCount)} vessels ` +
                        `(${percentage.toFixed(1)}%)`

                    return (
                        <g key={country.countryCode}>
                            <title>{tooltip}</title>
                            <rect
                                className="vessel-flag-chart__flag-frame"
                                x={FlagX}
                                y={y + 2}
                                width={FlagWidth}
                                height={FlagHeight}
                            />
                            <image
                                href={`https://flagcdn.com/w40/${country.countryCode.toLowerCase()}.png`}
                                x={FlagX}
                                y={y + 2}
                                width={FlagWidth}
                                height={FlagHeight}
                                preserveAspectRatio="xMidYMid slice"
                            />
                            <text
                                className="vessel-flag-chart__country"
                                x={CountryX}
                                y={y + BarHeight / 2}
                                textAnchor="end"
                            >
                                <title>{name}</title>
                                {shortenName(name)}
                            </text>
                            <rect
                                className="vessel-flag-chart__bar"
                                x={LeftMargin}
                                y={y}
                                width={Math.max(0, x(country.vesselCount) - LeftMargin)}
                                height={BarHeight}
                                fill={ContinentColors[country.continent]}
                            >
                                <title>{tooltip}</title>
                            </rect>
                            <text
                                className="vessel-flag-chart__value"
                                x={x(country.vesselCount) + 7}
                                y={y + BarHeight / 2}
                            >
                                {CountFormatter.format(country.vesselCount)}
                            </text>
                        </g>
                    )
                })}
            </svg>
            <ul className="vessel-flag-chart__legend" aria-label="Continent colours">
                {continents.map((continent) => (
                    <li key={continent}>
                        <svg aria-hidden="true" width="11" height="11">
                            <rect width="11" height="11" rx="2" fill={ContinentColors[continent]} />
                        </svg>
                        {continent}
                    </li>
                ))}
            </ul>
        </div>
    )
}

export default HorizontalBarChart
