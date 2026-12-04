import { FullscreenControl as MapLibreFullscreenControl } from 'maplibre-gl'
import { useEffect } from 'react'

import type { Map as MapLibreMap } from 'maplibre-gl'

type FullscreenControlProps = {
    map: MapLibreMap
}

const FullscreenControl = (props: FullscreenControlProps) => {
    const { map } = props

    useEffect(() => {
        const control = new MapLibreFullscreenControl()

        map.addControl(control, 'top-right')

        return () => {
            if (map.hasControl(control)) map.removeControl(control)
        }
    }, [map])

    return null
}

export default FullscreenControl
