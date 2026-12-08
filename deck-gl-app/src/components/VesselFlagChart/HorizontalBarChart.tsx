import { format } from 'd3-format'
import { scaleLinear } from 'd3-scale'

import type { VesselFlagBreakdown } from '../../types/VesselFlagBreakdown'

type Props = {
    breakdown: VesselFlagBreakdown
}

const Width = 960
const LeftMargin = 240
const RightMargin = 54
const TopMargin = 52
const BottomMargin = 16
const RowHeight = 29
const BarHeight = 18
const BarColor = '#4f86a6'
const TickFormatter = format('.2~s')
const CountFormatter = new Intl.NumberFormat('en')
const CountryNames = new Intl.DisplayNames(['en'], { type: 'region' })

const getCountryName = (code: string): string => CountryNames.of(code) ?? code

const shortenName = (name: string): string => name.length > 27 ? `${name.slice(0, 26)}…` : name

const HorizontalBarChart = (props: Props) => {
    const { breakdown } = props
    const max = Math.max(...breakdown.countries.map((c) => c.vesselCount), 1)
    const height = TopMargin + breakdown.countries.length * RowHeight + BottomMargin
    const x = scaleLinear()
        .domain([0, max])
        .nice(5)
        .range([LeftMargin, Width - RightMargin])
    const ticks = x.ticks(5)
    const chartBottom = height - BottomMargin

    return (
        <div className="vessel-flag-chart__scroll">
            <svg
                className="vessel-flag-chart__chart"
                viewBox={`0 0 ${Width} ${height}`}
                role="img"
                aria-label="Horizontal bar chart of vessels by flag country"
            >
                <title>Top 20 vessel flag countries</title>
                <line
                    className="vessel-flag-chart__axis-line"
                    x1={LeftMargin}
                    x2={Width - RightMargin}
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
                    const name = getCountryName(country.countryCode)
                    const y = TopMargin + index * RowHeight
                    const percentage = breakdown.totalVessels > 0
                        ? country.vesselCount / breakdown.totalVessels * 100
                        : 0
                    const tooltip = `${name}\n${CountFormatter.format(country.vesselCount)} vessels ` +
                        `(${percentage.toFixed(1)}%)`

                    return (
                        <g key={country.countryCode}>
                            <title>{tooltip}</title>
                            <image
                                href={`https://flagcdn.com/w40/${country.countryCode.toLowerCase()}.png`}
                                x="8"
                                y={y + 2}
                                width="24"
                                height="16"
                                preserveAspectRatio="xMidYMid slice"
                            />
                            <text className="vessel-flag-chart__country" x="42" y={y + BarHeight / 2}>
                                <title>{name}</title>
                                {shortenName(name)}
                            </text>
                            <rect
                                className="vessel-flag-chart__bar"
                                x={LeftMargin}
                                y={y}
                                width={Math.max(0, x(country.vesselCount) - LeftMargin)}
                                height={BarHeight}
                                fill={BarColor}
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
        </div>
    )
}

export default HorizontalBarChart
