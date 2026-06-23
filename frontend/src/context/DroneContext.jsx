// PATH: frontend/src/context/DroneContext.jsx
import { createContext, useContext, useRef, useState, useCallback, useEffect } from 'react'
import { toast } from 'react-toastify'
import axios from 'axios'
import { registerDroneDisconnect } from './AuthContext'

const DroneContext = createContext(null)
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const WS_URL  = import.meta.env.VITE_WS_URL  || 'ws://localhost:8000'

export function DroneProvider({ children }) {
  const wsRef         = useRef(null)
  const alertCooldown = useRef({})

  const [connected,      setConnected]      = useState(false)
  const [status,         setStatus]         = useState('safe')
  const [detections,     setDetections]     = useState([])
  const [currentFrame,   setCurrentFrame]   = useState(null)
  const [events,         setEvents]         = useState([])
  const [alerts,         setAlerts]         = useState([])
  const [frameCount,     setFrameCount]     = useState(0)
  const [missionId,      setMissionId]      = useState(null)
  const [droneGPS,       setDroneGPS]       = useState({ lat: 18.5204, lng: 73.8567 })
  const [detectionZones, setDetectionZones] = useState([])
  const [fireSeverity,   setFireSeverity]   = useState({ severity: 'none', confidence: 0, area_px: 0 })
  const [battery,        setBattery]        = useState({ pct: null, voltage: null })
  const [health,         setHealth]         = useState({ fps: 0, latency_ms: 0, inference_ms: 0, uptime_sec: 0 })
  const [liveStats,      setLiveStats]      = useState({ fire: 0, smoke: 0, human: 0, safe: 0, total: 0 })
  const [mavlinkConnected, setMavlinkConnected] = useState(false)

  const [soundEnabled, setSoundEnabled] = useState(
    sessionStorage.getItem('agni_sound') !== 'false'
  )
  const toggleSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev
      sessionStorage.setItem('agni_sound', String(next))
      toast.info(next ? '🔊 Alert sound ON' : '🔇 Alert sound OFF')
      return next
    })
  }, [])

  const playAlarm = useCallback(() => {
    if (!soundEnabled) return
    try {
      const ctx  = new (window.AudioContext || window.webkitAudioContext)()
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.setValueAtTime(880, ctx.currentTime)
      osc.frequency.setValueAtTime(440, ctx.currentTime + 0.2)
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.4)
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.setValueAtTime(0,   ctx.currentTime + 0.6)
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.6)
    } catch {}
  }, [soundEnabled])

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/api/alerts`)
      setAlerts(res.data)
    } catch {}
  }, [])

  const resolveAlert = useCallback(async (alertId) => {
    try {
      await axios.patch(`${API_URL}/api/alerts/${alertId}/resolve`)
      setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, is_resolved: true } : a))
    } catch {}
  }, [])

  useEffect(() => { fetchAlerts() }, [fetchAlerts])

  const addEvent = useCallback((message, type) => {
    setEvents(prev => [{
      id: Date.now(), message, type,
      time: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })
    }, ...prev].slice(0, 100))
  }, [])

  const disconnect = useCallback(() => {
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setConnected(false); setStatus('safe'); setCurrentFrame(null)
    setFireSeverity({ severity: 'none', confidence: 0, area_px: 0 })
    setBattery({ pct: null, voltage: null })
    setHealth({ fps: 0, latency_ms: 0, inference_ms: 0, uptime_sec: 0 })
    setMavlinkConnected(false)
  }, [])

  useEffect(() => { registerDroneDisconnect(disconnect) }, [disconnect])

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    const ws = new WebSocket(`${WS_URL}/api/stream`)
    wsRef.current = ws

    ws.onopen = () => { setConnected(true); toast.success('🔥 Drone connected!') }

    ws.onmessage = (event) => {
      let data; try { data = JSON.parse(event.data) } catch { return }
      if (data.status === 'reconnecting') return

      if (data.frame)       setCurrentFrame(data.frame)
      if (data.mission_id)  setMissionId(data.mission_id)
      if (data.frame_count) setFrameCount(data.frame_count)
      if (data.health)      setHealth(data.health)
      if (data.gps)         setDroneGPS(data.gps)
      if (data.mavlink_connected !== undefined) setMavlinkConnected(data.mavlink_connected)

      if (data.battery_pct !== undefined && data.battery_pct !== null) {
        setBattery({ pct: data.battery_pct, voltage: data.battery_v ?? null })
      }
      if (data.fire_severity) {
        setFireSeverity({ severity: data.fire_severity, confidence: data.fire_confidence || 0, area_px: data.fire_area_px || 0 })
      }
      if (data.status === 'safe') setFireSeverity({ severity: 'none', confidence: 0, area_px: 0 })

      if (data.status !== 'safe' && data.gps) {
        setDetectionZones(prev => [...prev.slice(-50), {
          id: Date.now(), position: data.gps, type: data.status,
          color: data.status === 'fire_detected' ? '#ef4444' : data.status === 'human_detected' ? '#3b82f6' : '#eab308',
          time: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }),
        }])
      }

      setStatus(data.status)
      setDetections(data.detections || [])
      setLiveStats(prev => ({
        total: prev.total + 1,
        fire:  data.status === 'fire_detected'  ? prev.fire  + 1 : prev.fire,
        smoke: data.status === 'smoke_detected' ? prev.smoke + 1 : prev.smoke,
        human: data.status === 'human_detected' ? prev.human + 1 : prev.human,
        safe:  data.status === 'safe'           ? prev.safe  + 1 : prev.safe,
      }))

      const now = Date.now()
      if (data.status === 'fire_detected') {
        addEvent('🔥 Fire detected! Extinguisher triggered.', 'fire')
        if (!alertCooldown.current.fire || now - alertCooldown.current.fire > 10000) {
          alertCooldown.current.fire = now; toast.error('🔥 Fire Detected!'); playAlarm(); fetchAlerts()
        }
      } else if (data.status === 'human_detected') {
        addEvent('🧍 Human detected in hazard zone!', 'human')
        if (!alertCooldown.current.human || now - alertCooldown.current.human > 10000) {
          alertCooldown.current.human = now; toast.warning('🧍 Human Detected!'); playAlarm(); fetchAlerts()
        }
      } else if (data.status === 'smoke_detected') {
        addEvent('💨 Smoke detected — monitoring.', 'smoke')
        if (!alertCooldown.current.smoke || now - alertCooldown.current.smoke > 10000) {
          alertCooldown.current.smoke = now; toast.warning('💨 Smoke Detected!'); fetchAlerts()
        }
      }
    }

    ws.onclose = () => {
      setConnected(false); setStatus('safe')
      setBattery({ pct: null, voltage: null })
      setHealth({ fps: 0, latency_ms: 0, inference_ms: 0, uptime_sec: 0 })
      toast.error('Drone disconnected!'); fetchAlerts()
    }
    ws.onerror = () => toast.error('WebSocket error!')
  }, [addEvent, playAlarm, fetchAlerts])

  useEffect(() => { return () => { if (wsRef.current) wsRef.current.close() } }, [])

  return (
    <DroneContext.Provider value={{
      connected, status, detections, currentFrame, events, liveStats,
      alerts, missionId, frameCount, droneGPS, detectionZones,
      fireSeverity, battery, health, mavlinkConnected,
      soundEnabled, toggleSound,
      connect, disconnect, fetchAlerts, resolveAlert,
    }}>
      {children}
    </DroneContext.Provider>
  )
}

export const useDrone = () => useContext(DroneContext)