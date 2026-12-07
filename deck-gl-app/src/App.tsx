import Map from './components/Map/Map'

import type { ReactElement } from 'react'

const App = (): ReactElement => {
    return (
        <main>
            <Map />
            <div className="map-footer-space" aria-hidden="true" />
        </main>
    )
}

export default App
