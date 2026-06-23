import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useDrone } from '../context/DroneContext'
import { useEffect, useRef, useState } from 'react'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const droneIcon = L.divIcon({
  html: `<div style="
    background:#f97316;width:34px;height:34px;
    border-radius:50%;border:3px solid white;
    display:flex;align-items:center;justify-content:center;
    font-size:18px;box-shadow:0 0 12px rgba(249,115,22,0.7)">🚁</div>`,
  iconSize: [34, 34], iconAnchor: [17, 17], className: ''
})

const userIcon = L.divIcon({
  html: `<div style="
    background:#3b82f6;width:28px;height:28px;
    border-radius:50%;border:3px solid white;
    display:flex;align-items:center;justify-content:center;
    font-size:14px;box-shadow:0 0 10px rgba(59,130,246,0.6)">📍</div>`,
  iconSize: [28, 28], iconAnchor: [14, 14], className: ''
})

// ✅ Component to smoothly move drone marker
function LiveDroneMarker({ position }) {
  const markerRef = useRef(null)
  const map       = useMap()

  useEffect(() => {
    if (markerRef.current && position) {
      markerRef.current.setLatLng([position.lat, position.lng])
    }
  }, [position])

  if (!position) return null
  return (
    <Marker ref={markerRef} position={[position.lat, position.lng]} icon={droneIcon}>
      <Popup>
        <div style={{ fontSize: 13, lineHeight: 1.6 }}>
          <strong>🚁 Drone — Live</strong><br />
          Lat: {position.lat.toFixed(6)}<br />
          Lng: {position.lng.toFixed(6)}
        </div>
      </Popup>
    </Marker>
  )
}

// ✅ Auto-center map when drone moves significantly
function MapController({ dronePos }) {
  const map = useMap()
  const lastCenter = useRef(null)

  useEffect(() => {
    if (!dronePos) return
    if (!lastCenter.current) {
      map.setView([dronePos.lat, dronePos.lng], 16)
      lastCenter.current = dronePos
      return
    }
    const dist = map.distance(
      [lastCenter.current.lat, lastCenter.current.lng],
      [dronePos.lat, dronePos.lng]
    )
    // Only recenter if drone moved more than 50 meters
    if (dist > 50) {
      map.panTo([dronePos.lat, dronePos.lng])
      lastCenter.current = dronePos
    }
  }, [dronePos, map])

  return null
}

export default function MapView() {
  const { droneGPS, detectionZones, connected } = useDrone()
  const [userPos, setUserPos]   = useState(null)
  const [mapCenter, setMapCenter] = useState([18.5204, 73.8567])
  const [filter, setFilter]     = useState('all')

  // ✅ Get accurate user location on mount
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }
          setUserPos(loc)
          setMapCenter([loc.lat, loc.lng])
        },
        err => console.log('Geolocation error:', err),
        { enableHighAccuracy: true, timeout: 10000 }
      )
    }
  }, [])

  const filteredZones = detectionZones.filter(z =>
    filter === 'all' ? true : z.type === `${filter}_detected`
  )

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Map View</h1>
        <p className="text-gray-400 text-sm mt-1">
          Live drone GPS tracking and detection zones
        </p>
      </div>

      {/* Status bar */}
      <div className="flex gap-3 flex-wrap items-center">
        <div className="flex items-center gap-2 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
          <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
          <span className="text-xs text-gray-400">
            {connected ? 'Live Tracking' : 'Drone Offline'}
          </span>
        </div>
        <div className="flex items-center gap-2 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
          <span className="text-xs text-gray-400">
            📍 {droneGPS.lat.toFixed(6)}, {droneGPS.lng.toFixed(6)}
          </span>
        </div>
        <div className="flex items-center gap-2 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
          <span className="text-xs text-gray-400">🎯 {detectionZones.length} zones</span>
        </div>
      </div>

      {/* Filter buttons */}
      <div className="flex gap-2 flex-wrap">
        {[
          { key: 'all',   label: 'All Zones',  color: 'bg-gray-700 text-white'        },
          { key: 'fire',  label: '🔥 Fire',    color: 'bg-red-500/20 text-red-400'    },
          { key: 'smoke', label: '💨 Smoke',   color: 'bg-yellow-500/20 text-yellow-400' },
          { key: 'human', label: '🧍 Human',   color: 'bg-blue-500/20 text-blue-400'  },
        ].map(({ key, label, color }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition
              ${filter === key
                ? `${color} border-current`
                : 'bg-gray-900 text-gray-400 border-gray-800 hover:border-gray-600'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Legend */}
      <div className="flex gap-4 flex-wrap">
        {[
          { color: 'bg-red-500',    label: 'Fire'        },
          { color: 'bg-yellow-500', label: 'Smoke'       },
          { color: 'bg-blue-500',   label: 'Human'       },
          { color: 'bg-orange-500', label: 'Drone'       },
          { color: 'bg-blue-400',   label: 'Your location'},
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded-full ${color}`} />
            <span className="text-xs text-gray-400">{label}</span>
          </div>
        ))}
      </div>

      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-gray-800" style={{ height: '520px' }}>
        <MapContainer
          center={mapCenter}
          zoom={16}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Auto pan controller */}
          <MapController dronePos={connected ? droneGPS : null} />

          {/* Live drone */}
          <LiveDroneMarker position={connected ? droneGPS : null} />

          {/* User location */}
          {userPos && (
            <Marker position={[userPos.lat, userPos.lng]} icon={userIcon}>
              <Popup>
                <div style={{ fontSize: 13 }}>
                  <strong>📍 Your Location</strong><br />
                  Lat: {userPos.lat.toFixed(6)}<br />
                  Lng: {userPos.lng.toFixed(6)}
                </div>
              </Popup>
            </Marker>
          )}

          {/* Detection zones */}
          {filteredZones.map(zone => (
            <Circle
              key={zone.id}
              center={[zone.position.lat, zone.position.lng]}
              radius={20}
              pathOptions={{
                color:       zone.color,
                fillColor:   zone.color,
                fillOpacity: 0.35,
                weight:      2
              }}
            >
              <Popup>
                <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                  <strong>{zone.type.replace('_detected', '').toUpperCase()} DETECTED</strong><br />
                  🕐 {zone.time}<br />
                  📍 {zone.position.lat.toFixed(6)}, {zone.position.lng.toFixed(6)}
                </div>
              </Popup>
            </Circle>
          ))}
        </MapContainer>
      </div>
    </div>
  )
}