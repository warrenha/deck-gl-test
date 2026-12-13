import { hierarchy, partition } from 'd3-hierarchy'
import { interpolateRgb } from 'd3-interpolate'
import { arc } from 'd3-shape'
import { useEffect, useMemo, useRef, useState } from 'react'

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

type Position = {
    x0: number
    x1: number
    y0: number
    y1: number
}

type TypeGroup = VesselTypeBreakdown['hierarchy']['children'][number]

const ChartSize = 540
const InnerRadius = 68
const RingWidth = 96
const LabelInset = 8
const LabelFontSize = 11
const LabelFontFamily = 'sans-serif'
const LabelWidth = RingWidth - 2 * LabelInset - 1
const AnimationDurationMilliseconds = 750
const MinimumGroupAngle = 0.13
const MinimumTypeAngle = 0.3
const DefaultColor = '#808080'
const OtherColor = '#888888'
const CountFormatter = new Intl.NumberFormat('en')

const Arc = arc<HierarchyRectangularNode<ChartNode>>()
    .startAngle((d) => d.x0)
    .endAngle((d) => d.x1)
    .padAngle((d) => Math.min((d.x1 - d.x0) / 2, 0.008))
    .padRadius(InnerRadius + RingWidth * 2)
    .innerRadius((d) => Math.max(0, InnerRadius + (d.y0 - 1) * RingWidth))
    .outerRadius((d) => Math.max(0, InnerRadius + (d.y1 - 1) * RingWidth - 1))
    .cornerRadius(2)

const easeInOutCubic = (value: number): number => value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2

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
    const radius = InnerRadius + (d.y0 - 1) * RingWidth + LabelInset

    return `rotate(${angle - 90}) translate(${radius},0) rotate(${angle < 180 ? 0 : 180})`
}

const getLabelAnchor = (d: HierarchyRectangularNode<ChartNode>): 'start' | 'end' =>
    (d.x0 + d.x1) / 2 < Math.PI ? 'start' : 'end'

const fitLabel = (label: string, context: CanvasRenderingContext2D | null): string => {
    if (!context) return ''
    if (context.measureText(label).width <= LabelWidth) return label

    const characters = Array.from(label)
    while (characters.length > 0) {
        characters.pop()
        const shortened = characters.join('').trimEnd() + '…'
        if (context.measureText(shortened).width <= LabelWidth) return shortened
    }

    return ''
}

const getPath = (d: HierarchyRectangularNode<ChartNode>): string =>
    d.ancestors().reverse().slice(1).map((a) => a.data.name).join(' → ')

const getTooltip = (d: HierarchyRectangularNode<ChartNode>, total: number): string => {
    const value = d.value ?? 0
    const percentage = total > 0 ? value / total * 100 : 0
    const path = d.ancestors().reverse().slice(1).map((a) => a.data.name).join('\n')

    return `${path}\n${CountFormatter.format(value)} vessels (${percentage.toFixed(1)}%)`
}

const getGroupValue = (g: TypeGroup): number => g.children.reduce((sum, t) => sum + t.value, 0)

const getChartGroup = (g: TypeGroup): ChartNode => ({
    name: g.name,
    color: g.color,
    children: g.children.map((t) => ({ name: t.name, value: t.value }))
})

const getOtherGroup = (groups: TypeGroup[]): ChartNode => {
    const types = new Map<string, number>()

    for (const group of groups) {
        for (const type of group.children) {
            types.set(type.name, (types.get(type.name) ?? 0) + type.value)
        }
    }

    return {
        name: 'Other',
        color: OtherColor,
        children: [...types].map(([name, value]) => ({ name, value }))
    }
}

const getChartData = (breakdown: VesselTypeBreakdown): ChartNode => {
    const smallGroups = breakdown.hierarchy.children.filter((g) =>
        getGroupValue(g) / breakdown.totalVessels * 2 * Math.PI <= MinimumGroupAngle
    )
    const groups = smallGroups.length > 1
        ? breakdown.hierarchy.children.filter((g) => !smallGroups.includes(g)).map(getChartGroup)
            .concat(getOtherGroup(smallGroups))
        : breakdown.hierarchy.children.map(getChartGroup)

    return {
        name: breakdown.hierarchy.name,
        children: groups
    }
}

const copyPosition = (d: HierarchyRectangularNode<ChartNode>): Position => ({
    x0: d.x0,
    x1: d.x1,
    y0: d.y0,
    y1: d.y1
})

const getTargetPosition = (
    d: HierarchyRectangularNode<ChartNode>,
    focused: HierarchyRectangularNode<ChartNode>,
    base: Map<HierarchyRectangularNode<ChartNode>, Position>
): Position => {
    const position = base.get(d)!
    const focus = base.get(focused)!
    const angle = focus.x1 - focus.x0
    const normalizeAngle = (value: number): number => Math.max(0, Math.min(1, (value - focus.x0) / angle)) *
        2 * Math.PI

    return {
        x0: normalizeAngle(position.x0),
        x1: normalizeAngle(position.x1),
        y0: Math.max(0, position.y0 - focused.depth),
        y1: Math.max(0, position.y1 - focused.depth)
    }
}

const shouldShowLabel = (d: HierarchyRectangularNode<ChartNode>): boolean => {
    const minimumAngle = d.depth === 1 ? MinimumGroupAngle : MinimumTypeAngle

    return d.y0 >= 0.95 && d.y1 <= 3.05 && d.x1 - d.x0 > minimumAngle
}

const SunburstChart = (props: Props) => {
    const { breakdown } = props
    const [focusedGroup, setFocusedGroup] = useState<string | null>(null)
    const [, setFrame] = useState(0)
    const animationFrame = useRef<number | null>(null)
    const root = useMemo(() => {
        const tree = hierarchy(getChartData(breakdown))
            .sum((d) => d.value ?? 0)
            .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))

        return partition<ChartNode>().size([2 * Math.PI, tree.height + 1])(tree)
    }, [breakdown])
    const nodes = useMemo(() => root.descendants().filter((d) => d.depth > 0), [root])
    const labels = useMemo(() => {
        const context = document.createElement('canvas').getContext('2d')
        if (context) context.font = `${LabelFontSize}px ${LabelFontFamily}`

        // Zoom changes the angle and placement, but the ring width stays fixed.
        return new Map(nodes.map((d) => [
            d, fitLabel(d.depth === 1 ? d.data.name.toLowerCase() : d.data.name, context)
        ]))
    }, [nodes])
    const basePositions = useMemo(() => {
        const positions = new Map<HierarchyRectangularNode<ChartNode>, Position>()
        root.each((d) => positions.set(d, copyPosition(d)))
        return positions
    }, [root])
    const focusedNode = focusedGroup ? nodes.find((d) => d.depth === 1 && d.data.name === focusedGroup) : root
    const total = focusedNode?.value ?? root.value ?? 0
    const centreLabel = focusedGroup ?? 'All vessels'

    useEffect(() => () => {
        if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current)
    }, [])

    const animateTo = (groupName: string | null): void => {
        const focused = groupName ? nodes.find((d) => d.depth === 1 && d.data.name === groupName) : root

        if (!focused) return
        if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current)

        const starts = new Map<HierarchyRectangularNode<ChartNode>, Position>()
        const targets = new Map<HierarchyRectangularNode<ChartNode>, Position>()
        root.each((d) => {
            starts.set(d, copyPosition(d))
            targets.set(d, getTargetPosition(d, focused, basePositions))
        })
        const startTime = performance.now()
        setFocusedGroup(groupName)

        const animate = (time: number): void => {
            const progress = Math.min(1, (time - startTime) / AnimationDurationMilliseconds)
            const eased = easeInOutCubic(progress)

            root.each((d) => {
                const start = starts.get(d)!
                const target = targets.get(d)!
                d.x0 = start.x0 + (target.x0 - start.x0) * eased
                d.x1 = start.x1 + (target.x1 - start.x1) * eased
                d.y0 = start.y0 + (target.y0 - start.y0) * eased
                d.y1 = start.y1 + (target.y1 - start.y1) * eased
            })
            setFrame((f) => f + 1)

            if (progress < 1) {
                animationFrame.current = requestAnimationFrame(animate)
            } else {
                animationFrame.current = null
            }
        }

        animationFrame.current = requestAnimationFrame(animate)
    }

    const selectGroup = (d: HierarchyRectangularNode<ChartNode>): void => {
        if (d.depth !== 1 || focusedGroup) return
        animateTo(d.data.name)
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
                    const interactive = d.depth === 1 && !focusedGroup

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
                            <text
                                className="vessel-type-sunburst__label"
                                fontFamily={LabelFontFamily}
                                fontSize={LabelFontSize}
                                transform={getLabelTransform(d)}
                                textAnchor={getLabelAnchor(d)}
                                opacity={shouldShowLabel(d) ? 1 : 0}
                            >
                                {labels.get(d)}
                            </text>
                        </g>
                    )
                })}
                <circle
                    className={focusedGroup ? 'vessel-type-sunburst__centre is-interactive' :
                        'vessel-type-sunburst__centre'}
                    r={InnerRadius}
                    role={focusedGroup ? 'button' : undefined}
                    tabIndex={focusedGroup ? 0 : undefined}
                    aria-label={focusedGroup ? 'Show all vessel groups' : undefined}
                    onClick={() => {
                        if (focusedGroup) animateTo(null)
                    }}
                    onKeyDown={(e) => {
                        if (focusedGroup && (e.key === 'Enter' || e.key === ' ')) animateTo(null)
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
