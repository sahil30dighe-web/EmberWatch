import { useDrone } from '../context/DroneContext'
import { useEffect, useState, useRef } from 'react'
import axios from 'axios'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'

export default function Analytics() {
  const { liveStats, events, connected, missionId } = useDrone()
  const [weeklyData,  setWeeklyData]  = useState([])
  const [dbSummary,   setDbSummary]   = useState(null)
  const [liveHistory, setLiveHistory] = useState([])
  const scrollRef = useRef(null)

  useEffect(() => {
    axios.get('http://localhost:8000/api/analytics/weekly')
      .then(res => setWeeklyData(res.data))
      .catch(console.error)

    axios.get('http://localhost:8000/api/analytics/summary')
      .then(res => setDbSummary(res.data))
      .catch(console.error)
  }, [])

  useEffect(() => {
    if (events.length === 0) return
    const latest = events[0]

    setLiveHistory(prev => {
      const newPoint = {
        time:  latest.time,
        fire:  latest.type === 'fire'  ? 1 : 0,
        smoke: latest.type === 'smoke' ? 1 : 0,
        human: latest.type === 'human' ? 1 : 0,
        safe:  latest.type === 'safe'  ? 1 : 0,
        index: prev.length
      }

      const updated = [...prev, newPoint]
      return updated.slice(-60)
    })
  }, [events])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
    }
  }, [liveHistory])

  const statCards = dbSummary ? [
    { label: 'Total Missions',    value: dbSummary.total_missions,   color: 'text-blue-400'   },
    { label: 'Fires Suppressed',  value: dbSummary.fires_suppressed, color: 'text-red-400'    },
    { label: 'Humans Detected',   value: dbSummary.humans_detected,  color: 'text-orange-400' },
    { label: 'Smoke Detected',    value: dbSummary.smoke_detected,   color: 'text-yellow-400' },
  ] : [
    { label: 'Total Frames',      value: liveStats.total, color: 'text-blue-400'   },
    { label: 'Fire Detections',   value: liveStats.fire,  color: 'text-red-400'    },
    { label: 'Human Detections',  value: liveStats.human, color: 'text-orange-400' },
    { label: 'Smoke Detections',  value: liveStats.smoke, color: 'text-yellow-400' },
  ]

  return (
    <div className="p-6 space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="text-gray-400 text-sm mt-1">
          Live detections + historical mission data from database
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, color }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs mb-2">{label}</p>
            <p className={`text-3xl font-bold ${color}`}>{value ?? 0}</p>
          </div>
        ))}
      </div>

      {/* Live Detection Feed */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">Live Detection Feed</h2>
            {connected && <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />}
            {missionId && <span className="text-xs text-orange-400">Mission #{missionId}</span>}
          </div>
          <span className="text-xs text-gray-500">{liveHistory.length} events</span>
        </div>

        {liveHistory.length > 0 ? (
          <div ref={scrollRef} className="overflow-x-auto" style={{ scrollBehavior: 'smooth' }}>
            <div style={{ width: Math.max(600, liveHistory.length * 20), minWidth: '100%' }}>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={liveHistory} margin={{ right: 20, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="time" stroke="#6b7280" tick={{ fontSize: 9 }}
                    interval={Math.floor(liveHistory.length / 8)} />
                  <YAxis stroke="#6b7280" tick={{ fontSize: 10 }} domain={[0, 1.2]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: 8 }}
                    labelStyle={{ color: '#f9fafb' }}
                  />
                  <Legend />
                  <Line type="stepAfter" dataKey="fire"  stroke="#ef4444" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="stepAfter" dataKey="smoke" stroke="#eab308" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="stepAfter" dataKey="human" stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="h-48 flex items-center justify-center">
            <p className="text-gray-600 text-sm">
              {connected ? 'Waiting for detections...' : 'Connect drone to see live data...'}
            </p>
          </div>
        )}
      </div>

      {/* ✅ Weekly Summary (FIXED TOOLTIP) */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-white">Weekly Mission Summary</h2>
          <span className="text-xs text-green-400">Live from database</span>
        </div>

        {weeklyData.length > 0 ? (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="day" stroke="#6b7280" tick={{ fontSize: 12 }} />
              <YAxis stroke="#6b7280" tick={{ fontSize: 12 }} />

              {/* ✅ FIXED HERE */}
              <Tooltip
                contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: 8 }}
                labelStyle={{ color: '#f9fafb' }}
              />

              <Legend />

              <Bar dataKey="missions"     name="Missions"        fill="#f97316" radius={[4,4,0,0]} />
              <Bar dataKey="suppressions" name="Fire Suppressed" fill="#ef4444" radius={[4,4,0,0]} />
              <Bar dataKey="human_alerts" name="Human Alerts"    fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-48 flex items-center justify-center">
            <p className="text-gray-600 text-sm">Loading from database...</p>
          </div>
        )}
      </div>

    </div>
  )
}