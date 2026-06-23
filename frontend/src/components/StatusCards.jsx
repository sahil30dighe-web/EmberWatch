import { Flame, Wind, User, ShieldCheck } from 'lucide-react'

const cards = [
  {
    key: 'fire_detected',
    label: 'Fire',
    icon: Flame,
    activeColor: 'border-red-500/50 bg-red-500/10',
    activeText: 'text-red-400',
    activeDot: 'bg-red-400',
    inactiveColor: 'border-gray-800 bg-gray-900',
    inactiveText: 'text-gray-500',
  },
  {
    key: 'smoke_detected',
    label: 'Smoke',
    icon: Wind,
    activeColor: 'border-yellow-500/50 bg-yellow-500/10',
    activeText: 'text-yellow-400',
    activeDot: 'bg-yellow-400',
    inactiveColor: 'border-gray-800 bg-gray-900',
    inactiveText: 'text-gray-500',
  },
  {
    key: 'human_detected',
    label: 'Human',
    icon: User,
    activeColor: 'border-blue-500/50 bg-blue-500/10',
    activeText: 'text-blue-400',
    activeDot: 'bg-blue-400',
    inactiveColor: 'border-gray-800 bg-gray-900',
    inactiveText: 'text-gray-500',
  },
  {
    key: 'safe',
    label: 'Safe',
    icon: ShieldCheck,
    activeColor: 'border-green-500/50 bg-green-500/10',
    activeText: 'text-green-400',
    activeDot: 'bg-green-400',
    inactiveColor: 'border-gray-800 bg-gray-900',
    inactiveText: 'text-gray-500',
  },
]

export default function StatusCards({ status }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ key, label, icon: Icon, activeColor, activeText, activeDot, inactiveColor, inactiveText }) => {
        const isActive = status === key
        return (
          <div
            key={key}
            className={`rounded-xl border p-4 transition-all duration-300 ${isActive ? activeColor : inactiveColor}`}
          >
            <div className="flex items-center justify-between mb-3">
              <Icon size={20} className={isActive ? activeText : inactiveText} />
              <div className={`w-2 h-2 rounded-full ${isActive ? `${activeDot} animate-pulse` : 'bg-gray-700'}`} />
            </div>
            <p className={`text-sm font-medium ${isActive ? activeText : inactiveText}`}>{label}</p>
            <p className={`text-xs mt-1 ${isActive ? activeText : 'text-gray-600'}`}>
              {isActive ? 'DETECTED' : 'Clear'}
            </p>
          </div>
        )
      })}
    </div>
  )
}