import { useEffect, useState } from 'react'

const Connecting = 'Connecting to live AIS…'

export const useLiveFeed = (enabled: boolean): string | undefined => {
    const [status, setStatus] = useState(Connecting)

    useEffect(() => {
        setStatus(Connecting)
        if (!enabled) return

        const url = new URL('/api/live/ws', window.location.href)
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
        const socket = new WebSocket(url)
        socket.onopen = () => setStatus('Connected to live API')
        socket.onclose = () => setStatus('Live API disconnected')

        return () => {
            socket.onopen = null
            socket.onclose = null
            socket.close()
        }
    }, [enabled])

    return enabled ? status : undefined
}
