import { NavigationControl as MapLibreNavigationControl } from 'maplibre-gl'
import { useEffect } from 'react'

import type { Map as MapLibreMap } from 'maplibre-gl'

type Props = {
    map: MapLibreMap
}

function NavigationControl(props: Props) {
    const { map } = props

    useEffect(() => {
        const control = new MapLibreNavigationControl({ visualizePitch: true })

        map.addControl(control, 'top-right')

        return () => {
            if (map.hasControl(control)) map.removeControl(control)
        }
    }, [map])

    return null
}

export default NavigationControl
