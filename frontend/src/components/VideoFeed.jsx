import { useRef } from 'react'
import { useDrone } from '../context/DroneContext'

export default function VideoFeed() {
  const { connected, currentFrame, connect, disconnect } = useDrone()
  const imgRef = useRef(null)

  if (connected && currentFrame && imgRef.current) {
    imgRef.current.src = `data:image/jpeg;base64,${currentFrame}`
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
        <h2 className="text-sm font-semibold text-white">Live Drone Feed</h2>
        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
          <span className="text-xs text-gray-400">{connected ? 'Live' : 'Offline'}</span>
          {/* Disconnect button in header */}
          {connected && (
            <button
              onClick={disconnect}
              className="px-3 py-1 bg-red-500/20 hover:bg-red-500/40 text-red-400 text-xs rounded-lg border border-red-500/30 transition"
            >
              Disconnect
            </button>
          )}
        </div>
      </div>

      <div className="relative bg-black aspect-video flex items-center justify-center">
        {connected ? (
          <img ref={imgRef} className="w-full h-full object-contain" alt="Drone feed" />
        ) : (
          <div className="text-center space-y-3">
            <p className="text-gray-600 text-sm">No drone feed</p>
            <button
              onClick={connect}
              className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm rounded-lg transition"
            >
              Connect Drone
            </button>
          </div>
        )}
      </div>

    </div>
  )
}