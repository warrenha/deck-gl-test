import './MapLegendOverlay.css'

import type { DatasetLegendItem } from '../../../types/DatasetLegendItem'

type Props = {
    items: DatasetLegendItem[]
}

const CountFormatter = new Intl.NumberFormat('en', {
    maximumFractionDigits: 1,
    notation: 'compact'
})

const MapLegendOverlay = (props: Props) => {
    const { items } = props

    if (items.length === 0) return null

    return (
        <section className="map-legend-overlay" aria-label="Vessel type colour legend">
            <ol>
                {items.map((item) => (
                    <li key={item.groupName}>
                        <span className="map-legend-overlay__label">
                            <span
                                className="map-legend-overlay__swatch"
                                style={{ backgroundColor: item.color }}
                                aria-hidden="true"
                            />
                            <span>{item.groupName}</span>
                        </span>
                        <span className="map-legend-overlay__count">{CountFormatter.format(item.vesselCount)}</span>
                    </li>
                ))}
            </ol>
        </section>
    )
}

export default MapLegendOverlay
