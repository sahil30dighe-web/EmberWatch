import { useDrone } from '../context/DroneContext'
import { useAuth }  from '../context/AuthContext'
import VideoFeed       from '../components/VideoFeed'
import AlertBanner     from '../components/AlertBanner'
import StatusCards     from '../components/StatusCards'
import EventLog        from '../components/EventLog'
import HealthPanel     from '../components/HealthPanel'
import BatteryWidget   from '../components/BatteryWidget'
import FireSeverityBadge from '../components/FireSeverityBadge'
import { Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react'

export default function Dashboard() {
  const {
    connected, status, detections,
    currentFrame, events, liveStats,
    missionId, frameCount, health,
    soundEnabled, toggleSound,
    connect, disconnect,
  } = useDrone()

  const { user } = useAuth()

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Live Dashboard</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            {user?.full_name
              ? `Welcome, ${user.full_name}`
              : 'Fire Detection & Suppression System'}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Sound toggle */}
          <button
            onClick={toggleSound}
            className={`flex items-center gap-2 px-3 py-2 text-xs rounded-lg border transition
              ${soundEnabled
                ? 'bg-orange-500/10 text-orange-400 border-orange-500/20 hover:bg-orange-500/20'
                : 'bg-gray-800 text-gray-500 border-gray-700 hover:border-gray-600'}`}>
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {soundEnabled ? 'Sound On' : 'Sound Off'}
          </button>

          {/* Connection status badge */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs
            ${connected
              ? 'bg-green-500/10 border-green-500/20 text-green-400'
              : 'bg-gray-800 border-gray-700 text-gray-500'}`}>
            {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
            {connected
              ? missionId ? `Mission #${missionId}` : 'Connected'
              : 'Offline'}
          </div>
        </div>
      </div>

      {/* Alert banner — only shows when threat detected */}
      <AlertBanner status={status} />

      {/* Status cards */}
      <StatusCards status={status} liveStats={liveStats} />

      {/* Battery + Fire severity row */}
      {connected && (
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <BatteryWidget />
          </div>
          <div className="flex-1 min-w-0">
            <FireSeverityBadge />
          </div>
        </div>
      )}

      {/* Main content grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Video feed — takes up 2/3 on large screens */}
        <div className="xl:col-span-2">
          <VideoFeed
            connected={connected}
            currentFrame={currentFrame}
            detections={detections}
            status={status}
            onConnect={connect}
            onDisconnect={disconnect}
          />
        </div>

        {/* Right panel: health + event log */}
        <div className="space-y-4">
          <HealthPanel
            health={health}
            connected={connected}
            missionId={missionId}
            frameCount={frameCount}
          />
          <EventLog events={events} />
        </div>
      </div>

      {/* Live detection confidence display */}
      {connected && detections.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white mb-3">
            Live Detections
            <span className="text-gray-500 font-normal ml-2 text-xs">
              {detections.length} object{detections.length !== 1 ? 's' : ''} in frame
            </span>
          </h3>
          <div className="flex gap-3 flex-wrap">
            {detections.map((det, idx) => {
              const confPct = Math.round((det.confidence || 0) * 100)
              const color =
                det.label === 'fire(danger)' ? 'border-red-500/40 bg-red-500/10 text-red-400' :
                det.label === 'fire(safe)'   ? 'border-green-500/40 bg-green-500/10 text-green-400' :
                det.label === 'smoke'        ? 'border-yellow-500/40 bg-yellow-500/10 text-yellow-400' :
                det.label === 'human'        ? 'border-blue-500/40 bg-blue-500/10 text-blue-400' :
                                               'border-gray-700 bg-gray-800 text-gray-300'
              return (
                <div key={idx}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs ${color}`}>
                  <span className="font-medium capitalize">{det.label}</span>
                  <span className="opacity-70">—</span>
                  <span className="font-bold">{confPct}%</span>
                  {/* Mini confidence bar */}
                  <div className="w-12 bg-black/20 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full bg-current opacity-70 transition-all"
                      style={{ width: `${confPct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}