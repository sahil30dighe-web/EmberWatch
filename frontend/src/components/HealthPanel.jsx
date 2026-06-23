import { useDrone } from '../context/DroneContext'
import { Activity, Zap, Clock, Hash } from 'lucide-react'

function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

export default function HealthPanel() {
  const { health, missionId, frameCount, connected } = useDrone()

  const metrics = [
    {
      icon:  Activity,
      label: 'FPS',
      value: connected ? `${health.fps}` : '—',
      color: health.fps >= 10 ? 'text-green-400' : health.fps > 0 ? 'text-yellow-400' : 'text-gray-500'
    },
    {
      icon:  Zap,
      label: 'Latency',
      value: connected ? `${health.latency_ms}ms` : '—',
      color: health.latency_ms < 100 ? 'text-green-400' : health.latency_ms < 300 ? 'text-yellow-400' : 'text-red-400'
    },
    {
      icon:  Zap,
      label: 'Inference',
      value: connected ? `${health.inference_ms}ms` : '—',
      color: health.inference_ms < 100 ? 'text-green-400' : health.inference_ms < 300 ? 'text-yellow-400' : 'text-red-400'
    },
    {
      icon:  Clock,
      label: 'Uptime',
      value: connected ? formatUptime(health.uptime_sec) : '—',
      color: 'text-blue-400'
    },
    {
      icon:  Hash,
      label: 'Frames',
      value: connected ? frameCount.toLocaleString() : '—',
      color: 'text-purple-400'
    },
    {
      icon:  Hash,
      label: 'Mission',
      value: missionId ? `#${missionId}` : '—',
      color: 'text-orange-400'
    },
  ]

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-4">
        <Activity size={14} className="text-gray-400" />
        <h2 className="text-sm font-semibold text-white">System Health</h2>
        <div className={`ml-auto w-2 h-2 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {metrics.map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="bg-gray-800 rounded-lg p-3">
            <div className="flex items-center gap-1 mb-1">
              <Icon size={11} className="text-gray-500" />
              <span className="text-xs text-gray-500">{label}</span>
            </div>
            <p className={`text-sm font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}