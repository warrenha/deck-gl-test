import { useEffect } from 'react'

import './CoordinateControl.css'

import type { IControl, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'

type CoordinateControlProps = {
    map: MapLibreMap
}

const formatCoordinate = (value: number, positive: string, negative: string) =>
    `${Math.abs(value).toFixed(5)}° ${value < 0 ? negative : positive}`

class CoordinateDisplay implements IControl {
    private map?: MapLibreMap
    private container!: HTMLDivElement
    private update!: (e: MapMouseEvent) => void
    private clear!: () => void

    onAdd(map: MapLibreMap): HTMLElement {
        this.map = map
        this.container = document.createElement('div')
        this.container.className = 'maplibregl-ctrl maplibregl-ctrl-group coordinate-control'
        this.container.textContent = 'WGS84 —'

        this.update = (e: MapMouseEvent) => {
            const { lat, lng } = e.lngLat.wrap()

            this.container.textContent =
                `WGS84 ${formatCoordinate(lat, 'N', 'S')} · ${formatCoordinate(lng, 'E', 'W')}`
        }
        this.clear = () => {
            this.container.textContent = 'WGS84 —'
        }

        map.on('mousemove', this.update)
        map.on('mouseout', this.clear)

        return this.container
    }

    onRemove(): void {
        if (!this.map) return

        this.map.off('mousemove', this.update)
        this.map.off('mouseout', this.clear)
        this.container.remove()
        this.map = undefined
    }
}

const CoordinateControl = (props: CoordinateControlProps) => {
    const { map } = props

    useEffect(() => {
        const control = new CoordinateDisplay()

        map.addControl(control, 'bottom-left')

        return () => {
            if (map.hasControl(control)) map.removeControl(control)
        }
    }, [map])

    return null
}

export default CoordinateControl
