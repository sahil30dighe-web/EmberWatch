// PATH: frontend/src/components/BatteryWidget.jsx
import { useDrone } from '../context/DroneContext'

export default function BatteryWidget() {
  const { battery, connected } = useDrone()
  if (!connected || battery.pct === null || battery.pct === undefined) return null

  const pct      = Math.max(0, Math.min(100, Math.round(battery.pct)))
  const color    = pct > 50 ? 'text-green-400'  : pct > 25 ? 'text-yellow-400' : 'text-red-400'
  const bg       = pct > 50 ? 'bg-green-500/10 border-green-500/20' : pct > 25 ? 'bg-yellow-500/10 border-yellow-500/20' : 'bg-red-500/10 border-red-500/30'
  const barColor = pct > 50 ? 'bg-green-400'    : pct > 25 ? 'bg-yellow-400'   : 'bg-red-400'

  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${bg} ${pct <= 20 ? 'animate-pulse' : ''}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={color}>
        <rect x="1" y="6" width="18" height="12" rx="2" ry="2"/>
        <line x1="23" y1="13" x2="23" y2="11"/>
        <rect x="3" y="8" width={Math.max(1, Math.round(pct * 0.14))} height="8" rx="1" fill="currentColor" stroke="none"/>
      </svg>
      <div className="min-w-0">
        <p className="text-xs text-gray-400 leading-none mb-0.5">Battery</p>
        <div className="flex items-baseline gap-1.5">
          <p className={`text-sm font-bold leading-none ${color}`}>{pct}%</p>
          {battery.voltage != null && <span className="text-xs text-gray-500">{Number(battery.voltage).toFixed(1)}V</span>}
        </div>
      </div>
      <div className="w-14 bg-gray-700 rounded-full h-1.5 shrink-0">
        <div className={`h-1.5 rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
      {pct <= 20 && <span className="text-xs text-red-400 font-bold shrink-0">LOW!</span>}
    </div>
  )
}