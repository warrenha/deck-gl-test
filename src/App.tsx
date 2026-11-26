import Map from './components/Map/Map'

function App() {
    return (
        <main>
            <h1 className="page-title">MapLibre + deck.gl example</h1>
            <Map />
            <div className="map-footer-space" aria-hidden="true" />
        </main>
    )
}

export default App
