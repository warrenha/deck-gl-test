import Map from './components/Map/Map'

import type { ReactElement } from 'react'

const App = (): ReactElement => {
    return (
        <main>
            <h1 className="page-title">MapLibre + deck.gl example</h1>
            <Map />
            <div className="map-footer-space" aria-hidden="true" />
        </main>
    )
}

export default App
