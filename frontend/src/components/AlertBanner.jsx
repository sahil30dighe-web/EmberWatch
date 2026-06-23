import { AlertTriangle, User, Wind } from 'lucide-react'

export default function AlertBanner({ status }) {
  if (status === 'safe') return null

  const config = {
    fire_detected: {
      bg: 'bg-red-500/20 border-red-500/50',
      text: 'text-red-300',
      icon: <AlertTriangle size={20} className="text-red-400" />,
      message: '🔥 FIRE DETECTED — Extinguisher has been triggered automatically!'
    },
    smoke_detected: {
      bg: 'bg-yellow-500/20 border-yellow-500/50',
      text: 'text-yellow-300',
      icon: <Wind size={20} className="text-yellow-400" />,
      message: '💨 SMOKE DETECTED — Monitoring situation closely.'
    },
    human_detected: {
      bg: 'bg-blue-500/20 border-blue-500/50',
      text: 'text-blue-300',
      icon: <User size={20} className="text-blue-400" />,
      message: '🧍 HUMAN DETECTED — Alert sent to control room!'
    },
  }

  const c = config[status]
  if (!c) return null

  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${c.bg} animate-pulse`}>
      {c.icon}
      <p className={`text-sm font-semibold ${c.text}`}>{c.message}</p>
    </div>
  )
}