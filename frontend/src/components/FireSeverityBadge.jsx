// PATH: frontend/src/components/FireSeverityBadge.jsx
import { useDrone } from '../context/DroneContext'
import { Flame } from 'lucide-react'

const cfg = {
  none:     { color: 'text-gray-500',   bg: 'bg-gray-800 border-gray-700',           label: 'No Fire',  pulse: false },
  low:      { color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', label: 'Low',      pulse: false },
  medium:   { color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30', label: 'Medium',   pulse: false },
  high:     { color: 'text-red-400',    bg: 'bg-red-500/10 border-red-500/30',        label: 'High',     pulse: true  },
  critical: { color: 'text-red-300',    bg: 'bg-red-600/20 border-red-600/50',        label: 'CRITICAL', pulse: true  },
}

export default function FireSeverityBadge() {
  const { fireSeverity, connected } = useDrone()
  if (!connected) return null
  const c   = cfg[fireSeverity?.severity] || cfg.none
  const pct = fireSeverity?.confidence ? Math.round(fireSeverity.confidence * 100) : 0

  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${c.bg}`}>
      <Flame size={18} className={`shrink-0 ${c.color} ${c.pulse ? 'animate-pulse' : ''}`} />
      <div className="min-w-0">
        <p className="text-xs text-gray-400 leading-none mb-0.5">Fire Severity</p>
        <p className={`text-sm font-bold leading-none ${c.color}`}>{c.label}</p>
      </div>
      {fireSeverity?.severity !== 'none' && pct > 0 && (
        <div className="ml-auto text-right shrink-0">
          <p className="text-xs text-gray-500 leading-none mb-0.5">Confidence</p>
          <p className={`text-sm font-bold leading-none ${c.color}`}>{pct}%</p>
        </div>
      )}
      {fireSeverity?.severity === 'critical' && <span className="w-2.5 h-2.5 bg-red-400 rounded-full animate-ping shrink-0" />}
    </div>
  )
}