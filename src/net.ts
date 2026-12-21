import { useState, useEffect, useRef } from 'react'
import type { Send, State } from './types'

// Adapted from Party Station's reconnect loop, with a separate identity per tab.
export function useTable() {
  const [state, set] = useState<State>()
  const [error, show] = useState('')
  const socket = useRef<WebSocket | null>(null)
  useEffect(() => {
    let delay = 300,
      closed = false,
      retry: number
    const open = () => {
      const ws = (socket.current = new WebSocket('ws://' + location.host + '/ws'))
      ws.onopen = () => {
        delay = 300
        ws.send(JSON.stringify({ t: 'hello', token: sessionStorage.getItem('seat') }))
      }
      ws.onmessage = (evt) => {
        const m = JSON.parse(evt.data)
        if (m.t === 'welcome') sessionStorage.setItem('seat', m.token)
        if (m.t === 'sync') set(m)
        if (m.t === 'error') show(m.text)
      }
      ws.onclose = () => {
        if (closed) return
        set(undefined)
        retry = window.setTimeout(open, delay)
        delay = Math.min(3000, delay * 1.7)
      }
    }
    open()
    return () => {
      closed = true
      window.clearTimeout(retry)
      socket.current?.close()
    }
  }, [])
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => show(''), 3800)
      return () => clearTimeout(t)
    }
  }, [error])
  const send: Send = (m) => {
    if (socket.current?.readyState === 1) socket.current.send(JSON.stringify(m))
    else show('Waiting for the table to reconnect.')
  }
  return { state, send, error }
}

let audio: AudioContext | undefined
export function sound(on: boolean, high = false) {
  if (!on || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    start = audio.currentTime
  osc.frequency.value = high ? 660 : 365
  osc.frequency.exponentialRampToValueAtTime(high ? 880 : 220, start + 0.09)
  gain.gain.value = 0.06
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(start + 0.18)
}
