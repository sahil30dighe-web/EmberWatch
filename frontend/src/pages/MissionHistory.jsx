import { useState, useEffect } from 'react'
import axios from 'axios'
import { Activity, CheckCircle, Flame, Wind, User, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const formatDuration = (start, end) => {
  if (!start) return '—'
  const s    = new Date(start)
  const e    = end ? new Date(end) : new Date()
  const diff = Math.floor((e - s) / 1000)
  const h    = Math.floor(diff / 3600)
  const m    = Math.floor((diff % 3600) / 60)
  const sec  = diff % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${sec}s`
  return `${sec}s`
}

const formatTime = ts => new Date(ts).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata',
  day:    '2-digit', month:  'short', year: 'numeric',
  hour:   '2-digit', minute: '2-digit', hour12: true,
})

export default function MissionHistory() {
  const [missions, setMissions] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [selected, setSelected] = useState(null)
  const [notes,    setNotes]    = useState({})

  const fetchMissions = async () => {
    setLoading(true)
    try {
      const res = await axios.get(`${API_URL}/api/analytics/missions?limit=100`)
      setMissions(res.data)
    } catch (e) {
      console.error('Failed to fetch missions:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchMissions() }, [])

  const totalFire  = missions.reduce((s, m) => s + (m.fire_count  || 0), 0)
  const totalSmoke = missions.reduce((s, m) => s + (m.smoke_count || 0), 0)
  const totalHuman = missions.reduce((s, m) => s + (m.human_count || 0), 0)

  const toggleSelect = (id) => setSelected(prev => prev === id ? null : id)

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Mission History</h1>
          <p className="text-gray-400 text-sm mt-1">
            {loading ? 'Loading...' : `${missions.length} missions recorded`}
          </p>
        </div>
        <button
          onClick={fetchMissions}
          className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-sm text-white rounded-lg border border-gray-700 transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Missions',   value: missions.length, color: 'text-blue-400'   },
          { label: 'Fire Alerts',      value: totalFire,       color: 'text-red-400'    },
          { label: 'Smoke Alerts',     value: totalSmoke,      color: 'text-yellow-400' },
          { label: 'Human Detections', value: totalHuman,      color: 'text-blue-300'   },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs mb-1">{label}</p>
            <p className={`text-3xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Mission list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Loading missions...</p>
          </div>
        </div>
      ) : missions.length === 0 ? (
        <div className="text-center py-16 bg-gray-900 border border-gray-800 rounded-xl">
          <Activity size={40} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">No missions yet — connect drone to start</p>
        </div>
      ) : (
        <div className="space-y-2">
          {missions.map(m => (
            <div
              key={m.id}
              className={`bg-gray-900 border rounded-xl transition
                ${selected === m.id
                  ? 'border-orange-500/40 bg-gray-900'
                  : 'border-gray-800 hover:border-gray-700'}`}>

              {/* Mission row header */}
              <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none"
                onClick={() => toggleSelect(m.id)}>

                {/* Status icon */}
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                  ${m.is_active ? 'bg-green-500/20' : 'bg-gray-800'}`}>
                  <Activity
                    size={15}
                    className={m.is_active ? 'text-green-400' : 'text-gray-500'}
                  />
                </div>

                {/* Mission ID + time */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-white font-medium text-sm">Mission #{m.id}</span>
                    {m.is_active && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse inline-block" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{formatTime(m.started_at)}</p>
                </div>

                {/* Duration — hidden on small screens */}
                <div className="text-right hidden sm:block shrink-0">
                  <p className="text-xs text-gray-500">Duration</p>
                  <p className="text-sm text-gray-300">{formatDuration(m.started_at, m.ended_at)}</p>
                </div>

                {/* Frames */}
                <div className="text-right hidden lg:block shrink-0">
                  <p className="text-xs text-gray-500">Frames</p>
                  <p className="text-sm text-gray-300">{(m.total_frames || 0).toLocaleString()}</p>
                </div>

                {/* Detection badges */}
                <div className="flex items-center gap-2 shrink-0">
                  {m.fire_count > 0 && (
                    <span className="flex items-center gap-1 text-xs text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full">
                      <Flame size={11} /> {m.fire_count}
                    </span>
                  )}
                  {m.smoke_count > 0 && (
                    <span className="flex items-center gap-1 text-xs text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded-full">
                      <Wind size={11} /> {m.smoke_count}
                    </span>
                  )}
                  {m.human_count > 0 && (
                    <span className="flex items-center gap-1 text-xs text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                      <User size={11} /> {m.human_count}
                    </span>
                  )}
                  {m.fire_count === 0 && m.smoke_count === 0 && m.human_count === 0 && (
                    <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full">
                      <CheckCircle size={11} /> Clear
                    </span>
                  )}
                </div>

                {/* Expand chevron */}
                <div className="text-gray-600 shrink-0">
                  {selected === m.id
                    ? <ChevronUp size={16} />
                    : <ChevronDown size={16} />}
                </div>
              </div>

              {/* Expanded detail panel */}
              {selected === m.id && (
                <div className="border-t border-gray-800 px-4 py-4 space-y-4">

                  {/* Detail grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { label: 'Started',    value: formatTime(m.started_at) },
                      { label: 'Ended',      value: m.ended_at ? formatTime(m.ended_at) : 'Still running' },
                      { label: 'Duration',   value: formatDuration(m.started_at, m.ended_at) },
                      { label: 'Total Frames', value: (m.total_frames || 0).toLocaleString() },
                    ].map(({ label, value }) => (
                      <div key={label} className="bg-gray-800 rounded-lg p-3">
                        <p className="text-xs text-gray-500 mb-1">{label}</p>
                        <p className="text-xs text-gray-200 font-medium">{value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Detection detail */}
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Fire alerts',     value: m.fire_count  || 0, color: 'text-red-400',    bg: 'bg-red-500/10'    },
                      { label: 'Smoke alerts',    value: m.smoke_count || 0, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
                      { label: 'Human detected',  value: m.human_count || 0, color: 'text-blue-400',   bg: 'bg-blue-500/10'   },
                    ].map(({ label, value, color, bg }) => (
                      <div key={label} className={`${bg} rounded-lg p-3 text-center`}>
                        <p className="text-xs text-gray-400 mb-1">{label}</p>
                        <p className={`text-2xl font-bold ${color}`}>{value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Operator notes */}
                  <div>
                    <label className="text-xs text-gray-400 mb-1.5 block">
                      Mission Notes
                      <span className="text-gray-600 ml-1">(operator documentation)</span>
                    </label>
                    <textarea
                      value={notes[m.id] || ''}
                      onChange={e => setNotes(prev => ({ ...prev, [m.id]: e.target.value }))}
                      placeholder="Describe what happened during this mission — weather, area covered, issues encountered..."
                      rows={3}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition resize-none"
                    />
                    <p className="text-xs text-gray-600 mt-1">Notes are stored locally in your browser session</p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}