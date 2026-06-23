export default function EventLog({ events }) {
  const typeColors = {
    fire:  'text-red-400',
    smoke: 'text-yellow-400',
    human: 'text-blue-400',
    safe:  'text-green-400',
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 h-full">
      <h2 className="text-sm font-semibold text-white mb-4">Event Log</h2>
      <div className="space-y-2 overflow-y-auto max-h-96">
        {events.length === 0 && (
          <p className="text-gray-600 text-xs text-center py-8">No events yet...</p>
        )}
        {events.map(event => (
          <div key={event.id} className="flex gap-3 text-xs border-b border-gray-800 pb-2">
            <span className="text-gray-600 shrink-0">{event.time}</span>
            <span className={typeColors[event.type] || 'text-gray-400'}>{event.message}</span>
          </div>
        ))}
      </div>
    </div>
  )
}