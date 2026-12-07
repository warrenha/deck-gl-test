import { useEffect, useRef } from 'react'

import './PlaybackControl.css'

import type { IControl, Map as MapLibreMap } from 'maplibre-gl'

type Props = {
    map: MapLibreMap
    playing: boolean
    onPlayingChange: (playing: boolean) => void
}

const PauseIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M7 5h4v14H7zm6 0h4v14h-4z" />
    </svg>
`
const PlayIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M8 5v14l11-7z" />
    </svg>
`

class PlaybackToggle implements IControl {
    private readonly onPlayingChange: (playing: boolean) => void
    private playing: boolean
    private container!: HTMLDivElement
    private button!: HTMLButtonElement
    private icon!: HTMLSpanElement

    constructor(playing: boolean, onPlayingChange: (playing: boolean) => void) {
        this.playing = playing
        this.onPlayingChange = onPlayingChange
    }

    onAdd(): HTMLElement {
        this.container = document.createElement('div')
        this.container.className = 'maplibregl-ctrl maplibregl-ctrl-group'
        this.button = document.createElement('button')
        this.button.type = 'button'
        this.icon = document.createElement('span')
        this.icon.className = 'playback-control__icon'
        this.button.append(this.icon)
        this.button.addEventListener('click', this.toggle)
        this.container.append(this.button)
        this.render()

        return this.container
    }

    onRemove(): void {
        this.button.removeEventListener('click', this.toggle)
        this.container.remove()
    }

    setPlaying(playing: boolean): void {
        this.playing = playing
        this.render()
    }

    private readonly toggle = (): void => {
        this.onPlayingChange(!this.playing)
    }

    private render(): void {
        const label = this.playing ? 'Pause vessel animation' : 'Play vessel animation'

        this.button.title = label
        this.button.setAttribute('aria-label', label)
        this.icon.innerHTML = this.playing ? PauseIcon : PlayIcon
    }
}

const PlaybackControl = (props: Props) => {
    const { map, playing } = props
    const control = useRef<PlaybackToggle | null>(null)
    const onPlayingChange = useRef(props.onPlayingChange)
    onPlayingChange.current = props.onPlayingChange

    useEffect(() => {
        const instance = new PlaybackToggle(playing, (value) => onPlayingChange.current(value))
        control.current = instance
        map.addControl(instance, 'top-right')

        return () => {
            control.current = null
            if (map.hasControl(instance)) map.removeControl(instance)
        }
    }, [map])

    useEffect(() => {
        control.current?.setPlaying(playing)
    }, [playing])

    return null
}

export default PlaybackControl
