import './VoyageControls.css'

type Props = {
    date: string
    loading: boolean
    error: string | null
    voyageCount: number
    onDateChange: (date: string) => void
}

function VoyageControls(props: Props) {
    const { date, loading, error, voyageCount } = props
    const status = loading
        ? 'Loading voyages…'
        : error ?? `${voyageCount} ${voyageCount === 1 ? 'voyage' : 'voyages'}`

    return (
        <div className="voyage-controls">
            <label htmlFor="voyage-date">Voyage date</label>
            <input
                id="voyage-date"
                type="date"
                value={date}
                onChange={(event) => props.onDateChange(event.target.value)}
            />
            <span className={error ? 'voyage-status voyage-status-error' : 'voyage-status'}>{status}</span>
        </div>
    )
}

export default VoyageControls
