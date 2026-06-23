import { useState, useMemo, useEffect } from 'react'
import { useDrone } from '../context/DroneContext'
import axios from 'axios'
import {
  AlertTriangle, User, Wind, ShieldCheck,
  CheckCircle, RefreshCw, Image, X, Search
} from 'lucide-react'

const config = {
  fire_detected: {
    icon: AlertTriangle, color: 'text-red-400',
    bg: 'bg-red-500/10 border-red-500/30', label: 'Fire',
    priority: 'CRITICAL', priorityColor: 'bg-red-500/20 text-red-400 border-red-500/30'
  },
  smoke_detected: {
    icon: Wind, color: 'text-yellow-400',
    bg: 'bg-yellow-500/10 border-yellow-500/30', label: 'Smoke',
    priority: 'WARNING', priorityColor: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
  },
  human_detected: {
    icon: User, color: 'text-blue-400',
    bg: 'bg-blue-500/10 border-blue-500/30', label: 'Human',
    priority: 'INFO', priorityColor: 'bg-blue-500/20 text-blue-400 border-blue-500/30'
  },
}

const formatTime = (timestamp) => new Date(timestamp).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
  year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
})

export default function Alerts() {
  const { alerts, resolveAlert, fetchAlerts, missionId } = useDrone()
  const [evidenceUrl,    setEvidenceUrl]    = useState(null)
  const [filter,         setFilter]         = useState('all')
  const [search,         setSearch]         = useState('')
  const [missionStats,   setMissionStats]   = useState({ fire: 0, smoke: 0, human: 0 })

  // ✅ Fetch mission-specific alert counts from DB
  useEffect(() => {
    if (!missionId) return
    axios.get(`http://localhost:8000/api/alerts/mission/${missionId}/stats`)
      .then(res => setMissionStats(res.data))
      .catch(console.error)
  }, [missionId, alerts])

  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      const matchFilter =
        filter === 'all'      ? true :
        filter === 'active'   ? !alert.is_resolved :
        filter === 'resolved' ? alert.is_resolved :
        alert.type === `${filter}_detected`
      const matchSearch =
        search === '' ? true :
        alert.message.toLowerCase().includes(search.toLowerCase()) ||
        alert.type.toLowerCase().includes(search.toLowerCase()) ||
        (alert.mission_id && String(alert.mission_id).includes(search))
      return matchFilter && matchSearch
    })
  }, [alerts, filter, search])

  const unresolved = alerts.filter(a => !a.is_resolved).length

  return (
    <div className="p-6 space-y-6">

      {/* Evidence Modal */}
      {evidenceUrl && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-6"
          onClick={() => setEvidenceUrl(null)}>
          <div className="bg-gray-900 rounded-xl border border-gray-700 p-4 max-w-2xl w-full"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white font-semibold">Evidence Frame</h3>
              <button onClick={() => setEvidenceUrl(null)} className="text-gray-400 hover:text-white">
                <X size={20} />
              </button>
            </div>
            <img src={evidenceUrl} alt="Evidence" className="w-full rounded-lg border border-gray-700" />
            <a href={evidenceUrl} download
              className="mt-3 flex items-center justify-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm rounded-lg transition">
              Download Evidence
            </a>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Alerts</h1>
          <p className="text-gray-400 text-sm mt-1">
            {unresolved > 0 ? `${unresolved} active` : 'All clear'} — {alerts.length} total
            {missionId && <span className="ml-2 text-orange-400">| Mission #{missionId}</span>}
          </p>
        </div>
        <button onClick={fetchAlerts}
          className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-sm text-white rounded-lg border border-gray-700 transition">
          <RefreshCw size={14} />Refresh
        </button>
      </div>

      {/* ✅ Mission-specific stats (resets per mission) */}
      <div className="space-y-1">
        <p className="text-xs text-gray-500">
          {missionId ? `Current Mission #${missionId} stats` : 'Connect drone to see mission stats'}
        </p>
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Critical', count: missionStats.fire,  color: 'text-red-400',    bg: 'bg-red-500/10 border-red-500/20'       },
            { label: 'Warning',  count: missionStats.smoke, color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' },
            { label: 'Info',     count: missionStats.human, color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/20'     },
          ].map(({ label, count, color, bg }) => (
            <div key={label} className={`rounded-xl border p-4 ${bg}`}>
              <p className="text-gray-400 text-xs mb-1">{label}</p>
              <p className={`text-2xl font-bold ${color}`}>{count}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input type="text" placeholder="Search alerts..." value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {[
          { key: 'all', label: 'All' }, { key: 'active', label: '🔴 Active' },
          { key: 'resolved', label: '✅ Resolved' }, { key: 'fire', label: '🔥 Fire' },
          { key: 'smoke', label: '💨 Smoke' }, { key: 'human', label: '🧍 Human' },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition
              ${filter === key ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
              : 'bg-gray-900 text-gray-400 border-gray-800 hover:border-gray-600'}`}>
            {label}
          </button>
        ))}
      </div>

      {(filter !== 'all' || search) && (
        <p className="text-xs text-gray-500">
          Showing {filteredAlerts.length} of {alerts.length} alerts
        </p>
      )}

      {/* Alert list */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 && (
          <div className="text-center py-16">
            <ShieldCheck size={40} className="text-gray-700 mx-auto mb-3" />
            <p className="text-gray-600">
              {search ? `No alerts matching "${search}"` : 'No alerts in this category'}
            </p>
          </div>
        )}
        {filteredAlerts.map(alert => {
          const c = config[alert.type] || config['human_detected']
          const Icon = c.icon
          return (
            <div key={alert.id}
              className={`flex items-start gap-4 p-4 rounded-xl border transition
                ${alert.is_resolved ? 'opacity-40 bg-gray-900 border-gray-800' : c.bg}`}>
              <div className={`mt-0.5 shrink-0 ${c.color}`}><Icon size={18} /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className={`text-xs font-semibold ${c.color}`}>{c.label}</span>
                  <span className={`text-xs px-2 py-0.5 rounded border font-medium ${c.priorityColor}`}>{c.priority}</span>
                  {alert.is_resolved
                    ? <span className="text-xs px-2 py-0.5 rounded border bg-green-500/10 text-green-400 border-green-500/20">RESOLVED</span>
                    : <span className="w-2 h-2 bg-orange-400 rounded-full animate-pulse" />}
                </div>
                <p className="text-sm text-gray-300">{alert.message}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {formatTime(alert.timestamp)}
                  {alert.mission_id && <span className="ml-2 text-gray-600">Mission #{alert.mission_id}</span>}
                </p>
              </div>
              <div className="shrink-0 flex flex-col gap-2">
                {alert.evidence_path && (
                  <button onClick={() => setEvidenceUrl(alert.evidence_path)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 text-xs rounded-lg border border-orange-500/20 transition">
                    <Image size={13} />Evidence
                  </button>
                )}
                {!alert.is_resolved && (
                  <button onClick={() => resolveAlert(alert.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/10 hover:bg-green-500/20 text-green-400 text-xs rounded-lg border border-green-500/20 transition">
                    <CheckCircle size={13} />Resolve
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}