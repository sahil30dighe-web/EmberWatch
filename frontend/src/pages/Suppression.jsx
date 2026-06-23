import { useState, useEffect } from 'react'
import axios from 'axios'
import { useDrone } from '../context/DroneContext'
import { useAuth } from '../context/AuthContext'
import { Flame, CheckCircle, XCircle, Clock, Zap, User, Shield } from 'lucide-react'

const severityColors = {
  none:     'text-gray-400',
  low:      'text-yellow-400',
  medium:   'text-orange-400',
  high:     'text-red-400',
  critical: 'text-red-300',
}

const severityBg = {
  none:     'bg-gray-800 border-gray-700',
  low:      'bg-yellow-500/10 border-yellow-500/30',
  medium:   'bg-orange-500/10 border-orange-500/30',
  high:     'bg-red-500/10 border-red-500/30',
  critical: 'bg-red-600/20 border-red-600/50',
}

const formatTime = (ts) => new Date(ts).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true
})

export default function Suppression() {
  const { missionId, connected, fireSeverity } = useDrone()

  // ✅ FINAL RBAC
  const { user, canSuppress, isAdmin } = useAuth()
  console.log('User object:', user)
  console.log('canSuppress:', canSuppress)
  console.log('user.can_suppress:', user?.can_suppress)

  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [triggering, setTriggering] = useState(false)
  const [filter, setFilter] = useState('all')

  const fetchData = async () => {
    try {
      const res = await axios.get('http://localhost:8000/api/suppression')
      setEvents(res.data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const handleManualTrigger = async () => {
    if (!missionId) return
    setTriggering(true)
    try {
      await axios.post('http://localhost:8000/api/suppression/manual', {
        mission_id: missionId,
        triggered_by: user?.username || 'operator',
        notes: 'Manual trigger from control room dashboard'
      })
      await fetchData()
    } catch (e) {
      console.error(e)
    } finally {
      setTriggering(false)
    }
  }

  const handleUpdateOutcome = async (eventId, success) => {
    try {
      await axios.patch(`http://localhost:8000/api/suppression/${eventId}/outcome`, {
        success,
        notes: success
          ? 'Fire suppressed successfully'
          : 'Suppression unsuccessful'
      })
      await fetchData()
    } catch (e) {
      console.error(e)
    }
  }

  const filteredEvents = events.filter(e => {
    if (filter === 'all') return true
    if (filter === 'auto') return e.trigger_type === 'auto'
    if (filter === 'manual') return e.trigger_type === 'manual'
    if (filter === 'success') return e.success === true
    if (filter === 'failed') return e.success === false
    if (filter === 'unknown') return e.success === null
    return true
  })

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Suppression Events</h1>
          <p className="text-gray-400 text-sm mt-1">
            Fire extinguisher trigger history and outcomes
          </p>
        </div>

        {canSuppress ? (
          <button
            onClick={handleManualTrigger}
            disabled={!connected || !missionId || triggering}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm
              ${connected && missionId
                ? 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30'
                : 'bg-gray-800 text-gray-600 cursor-not-allowed border border-gray-700'}`}>
            <Flame size={16} />
            {triggering ? 'Triggering...' : 'Manual Override'}
          </button>
        ) : (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-800 border border-gray-700 rounded-xl">
            <Shield size={14} className="text-gray-500" />
            <span className="text-xs text-gray-500">
              Ask admin for suppression access
            </span>
          </div>
        )}
      </div>

      {/* Events List */}
      <div className="space-y-3">
        {loading && (
          <div className="text-center py-8">
            <p className="text-gray-500 text-sm">Loading events...</p>
          </div>
        )}

        {!loading && filteredEvents.length === 0 && (
          <div className="text-center py-16 bg-gray-900 border border-gray-800 rounded-xl">
            <Flame size={40} className="text-gray-700 mx-auto mb-3" />
            <p className="text-gray-600">
              No suppression events in this category
            </p>
          </div>
        )}

        {filteredEvents.map(event => (
          <div key={event.id}
            className="p-4 rounded-xl border bg-gray-900 border-gray-700">

            <div className="flex items-start justify-between gap-4">

              <div className="flex items-start gap-3 flex-1">
                <Flame size={18}
                  className={`mt-0.5 ${severityColors[event.fire_severity] || 'text-gray-400'}`} />

                <div className="flex-1">

                  {/* Badges */}
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded border
                      ${severityBg[event.fire_severity] || 'bg-gray-800 border-gray-700'}
                      ${severityColors[event.fire_severity] || 'text-gray-400'}`}>
                      {(event.fire_severity || 'unknown').toUpperCase()}
                    </span>

                    <span className={`text-xs px-2 py-0.5 rounded border flex items-center gap-1
                      ${event.trigger_type === 'auto'
                        ? 'bg-orange-500/10 text-orange-400 border-orange-500/20'
                        : 'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
                      {event.trigger_type === 'auto' ? <Zap size={10} /> : <User size={10} />}
                      {event.trigger_type === 'auto' ? 'Auto' : 'Manual'}
                    </span>

                    {event.success === true && (
                      <span className="text-xs px-2 py-0.5 rounded border bg-green-500/10 text-green-400 border-green-500/20 flex items-center gap-1">
                        <CheckCircle size={10} />Success
                      </span>
                    )}

                    {event.success === false && (
                      <span className="text-xs px-2 py-0.5 rounded border bg-red-500/10 text-red-400 border-red-500/20 flex items-center gap-1">
                        <XCircle size={10} />Failed
                      </span>
                    )}

                    {event.success === null && (
                      <span className="text-xs px-2 py-0.5 rounded border bg-gray-700 text-gray-400 border-gray-600 flex items-center gap-1">
                        <Clock size={10} />Unknown
                      </span>
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex gap-4 text-xs flex-wrap">
                    <span className="text-gray-400">
                      By: <span className="text-white font-medium">{event.triggered_by}</span>
                    </span>

                    <span className="text-gray-400">
                      Confidence: <span className="text-white font-medium">
                        {(event.fire_confidence * 100).toFixed(0)}%
                      </span>
                    </span>

                    {event.fire_area_px > 0 && (
                      <span className="text-gray-400">
                        Area: <span className="text-white font-medium">
                          {event.fire_area_px?.toLocaleString()} px²
                        </span>
                      </span>
                    )}

                    <span className="text-gray-400">
                      Mission: <span className="text-orange-400 font-medium">
                        #{event.mission_id}
                      </span>
                    </span>
                  </div>

                  {/* Notes */}
                  {event.notes && (
                    <p className="text-xs text-gray-300 mt-1.5 bg-gray-800 rounded px-2 py-1">
                      {event.notes}
                    </p>
                  )}

                  {/* Time */}
                  <p className="text-xs text-gray-500 mt-1.5">
                    {formatTime(event.timestamp)}
                  </p>
                </div>
              </div>

              {/* Admin Actions */}
              {event.success === null && isAdmin && (
                <div className="flex flex-col gap-1.5">
                  <button
                    onClick={() => handleUpdateOutcome(event.id, true)}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-green-500/10 hover:bg-green-500/20 text-green-400 text-xs rounded-lg border border-green-500/20">
                    <CheckCircle size={12} />Success
                  </button>

                  <button
                    onClick={() => handleUpdateOutcome(event.id, false)}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs rounded-lg border border-red-500/20">
                    <XCircle size={12} />Failed
                  </button>
                </div>
              )}

            </div>
          </div>
        ))}
      </div>
    </div>
  )
}