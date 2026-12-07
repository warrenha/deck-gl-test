import { hierarchy, partition } from 'd3-hierarchy'
import { interpolateRgb } from 'd3-interpolate'
import { arc } from 'd3-shape'
import { useMemo, useState } from 'react'

import type { HierarchyRectangularNode } from 'd3-hierarchy'
import type { VesselTypeBreakdown } from '../../types/VesselTypeBreakdown'

type Props = {
    breakdown: VesselTypeBreakdown
}

type ChartNode = {
    name: string
    color?: string
    value?: number
    children?: ChartNode[]
}

const ChartSize = 540
const InnerRadius = 68
const RingWidth = 96
const DefaultColor = '#808080'
const CountFormatter = new Intl.NumberFormat('en')

const Arc = arc<HierarchyRectangularNode<ChartNode>>()
    .startAngle((d) => d.x0)
    .endAngle((d) => d.x1)
    .padAngle((d) => Math.min((d.x1 - d.x0) / 2, 0.008))
    .padRadius(InnerRadius + RingWidth * 2)
    .innerRadius((d) => InnerRadius + (d.y0 - 1) * RingWidth)
    .outerRadius((d) => InnerRadius + (d.y1 - 1) * RingWidth - 1)
    .cornerRadius(2)

const getGroup = (d: HierarchyRectangularNode<ChartNode>): HierarchyRectangularNode<ChartNode> | undefined =>
    d.depth === 1 ? d : d.ancestors().find((a) => a.depth === 1)

const getColor = (d: HierarchyRectangularNode<ChartNode>): string => {
    const group = getGroup(d)
    const color = group?.data.color ?? DefaultColor

    if (d.depth === 1) return color

    const siblings = d.parent?.children ?? []
    const index = siblings.indexOf(d)
    return interpolateRgb(color, '#ffffff')(0.12 + (index % 5) * 0.07)
}

const getLabelTransform = (d: HierarchyRectangularNode<ChartNode>): string => {
    const angle = (d.x0 + d.x1) / 2 * 180 / Math.PI
    const radius = InnerRadius + (d.y0 - 1) * RingWidth + 8

    return `rotate(${angle - 90}) translate(${radius},0) rotate(${angle < 180 ? 0 : 180})`
}

const getLabelAnchor = (d: HierarchyRectangularNode<ChartNode>): 'start' | 'end' =>
    (d.x0 + d.x1) / 2 < Math.PI ? 'start' : 'end'

const getPath = (d: HierarchyRectangularNode<ChartNode>): string =>
    d.ancestors().reverse().slice(1).map((a) => a.data.name).join(' → ')

const getTooltip = (d: HierarchyRectangularNode<ChartNode>, total: number): string => {
    const value = d.value ?? 0
    const percentage = total > 0 ? value / total * 100 : 0

    return `${getPath(d)}\n${CountFormatter.format(value)} vessels (${percentage.toFixed(1)}%)`
}

const getChartData = (breakdown: VesselTypeBreakdown, focusedGroup: string | null): ChartNode => ({
    name: breakdown.hierarchy.name,
    children: breakdown.hierarchy.children
        .filter((g) => !focusedGroup || g.name === focusedGroup)
        .map((g) => ({
            name: g.name,
            color: g.color,
            children: g.children.map((t) => ({ name: t.name, value: t.value }))
        }))
})

const SunburstChart = (props: Props) => {
    const { breakdown } = props
    const [focusedGroup, setFocusedGroup] = useState<string | null>(null)
    const root = useMemo(() => {
        const data = getChartData(breakdown, focusedGroup)
        const tree = hierarchy(data)
            .sum((d) => d.value ?? 0)
            .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))

        return partition<ChartNode>().size([2 * Math.PI, tree.height + 1])(tree)
    }, [breakdown, focusedGroup])
    const nodes = root.descendants().filter((d) => d.depth > 0)
    const total = root.value ?? 0
    const centreLabel = focusedGroup ?? 'All vessels'

    const selectGroup = (d: HierarchyRectangularNode<ChartNode>): void => {
        if (d.depth !== 1) return
        setFocusedGroup((current) => current === d.data.name ? null : d.data.name)
    }

    return (
        <svg
            className="vessel-type-sunburst__chart"
            viewBox={`${-ChartSize / 2} ${-ChartSize / 2} ${ChartSize} ${ChartSize}`}
            role="img"
            aria-label="Sunburst chart of vessels grouped by AIS vessel type"
        >
            <title>Vessels by AIS type group and vessel type</title>
            <g>
                {nodes.map((d) => {
                    const angle = d.x1 - d.x0
                    const interactive = d.depth === 1

                    return (
                        <g key={getPath(d)}>
                            <path
                                className={interactive ? 'vessel-type-sunburst__arc is-interactive' :
                                    'vessel-type-sunburst__arc'}
                                d={Arc(d) ?? undefined}
                                fill={getColor(d)}
                                role={interactive ? 'button' : undefined}
                                tabIndex={interactive ? 0 : undefined}
                                aria-label={getTooltip(d, total)}
                                onClick={() => selectGroup(d)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') selectGroup(d)
                                }}
                            >
                                <title>{getTooltip(d, total)}</title>
                            </path>
                            {angle > (d.depth === 1 ? 0.13 : 0.3) && (
                                <text
                                    className="vessel-type-sunburst__label"
                                    transform={getLabelTransform(d)}
                                    textAnchor={getLabelAnchor(d)}
                                >
                                    {d.depth === 1 ? d.data.name.toLowerCase() : d.data.name}
                                </text>
                            )}
                        </g>
                    )
                })}
                <circle
                    className={focusedGroup ? 'vessel-type-sunburst__centre is-interactive' :
                        'vessel-type-sunburst__centre'}
                    r={InnerRadius - 2}
                    role={focusedGroup ? 'button' : undefined}
                    tabIndex={focusedGroup ? 0 : undefined}
                    aria-label={focusedGroup ? 'Show all vessel groups' : undefined}
                    onClick={() => setFocusedGroup(null)}
                    onKeyDown={(e) => {
                        if (focusedGroup && (e.key === 'Enter' || e.key === ' ')) setFocusedGroup(null)
                    }}
                />
                <text className="vessel-type-sunburst__centre-label" textAnchor="middle" y="-4">
                    {centreLabel}
                </text>
                <text className="vessel-type-sunburst__centre-count" textAnchor="middle" y="18">
                    {CountFormatter.format(total)}
                </text>
            </g>
        </svg>
    )
}

export default SunburstChart
