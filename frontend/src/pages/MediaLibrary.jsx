import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  Video, Image, Play, X, Download, Trash2,
  RefreshCw, Filter, ChevronLeft, ChevronRight,
  AlertTriangle, Wind, User, HardDrive, Film
} from 'lucide-react'
import RoleGuard from '../components/RoleGuard'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// ─── Constants ────────────────────────────────────────────────────────────────

const EVENT_CONFIG = {
  fire_detected:  { label: 'Fire',  color: 'text-red-400',    bg: 'bg-red-500/10 border-red-500/30',       Icon: AlertTriangle },
  smoke_detected: { label: 'Smoke', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', Icon: Wind          },
  human_detected: { label: 'Human', color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/30',     Icon: User          },
}

const SEVERITY_COLORS = {
  low:      'text-yellow-400',
  medium:   'text-orange-400',
  high:     'text-red-400',
  critical: 'text-red-300',
}

const fmt = ts => ts ? new Date(ts).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
}) : '—'

const fmtSize = bytes => {
  if (!bytes) return '—'
  if (bytes < 1024)        return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const fmtDuration = sec => {
  if (!sec) return '—'
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}


// ─── Video Player Modal ───────────────────────────────────────────────────────

function VideoModal({ item, onClose }) {
  const videoRef = useRef(null)
  const cfg      = EVENT_CONFIG[item.event_type] || EVENT_CONFIG.fire_detected
  const Icon     = cfg.Icon

  const handleDownload = () => {
    const link = document.createElement('a')
    link.href     = `${API_URL}${item.media_url}`
    link.download = item.filename
    link.click()
  }

  return (
    <div
      style={{ background: 'rgba(0,0,0,0.9)' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-3xl shadow-2xl"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${cfg.bg}`}>
              <Icon size={15} className={cfg.color} />
            </div>
            <div>
              <p className="text-white font-medium text-sm">{item.filename}</p>
              <p className="text-gray-500 text-xs">{fmt(item.recorded_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs rounded-lg border border-gray-700 transition">
              <Download size={12} /> Download
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-white p-1">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Video player */}
        <div className="p-4">
          <video
            ref={videoRef}
            src={`${API_URL}${item.media_url}`}
            controls
            autoPlay
            className="w-full rounded-xl bg-black"
            style={{ maxHeight: '60vh' }}
          >
            Your browser does not support video.
          </video>
        </div>

        {/* Details */}
        <div className="px-5 pb-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Event',     value: cfg.label },
            { label: 'Mission',   value: item.mission_id ? `#${item.mission_id}` : '—' },
            { label: 'Duration',  value: fmtDuration(item.duration_sec) },
            { label: 'File size', value: fmtSize(item.size_bytes) },
            { label: 'Confidence', value: item.confidence ? `${item.confidence}%` : '—' },
            { label: 'Severity',  value: item.fire_severity
                ? <span className={SEVERITY_COLORS[item.fire_severity]}>{item.fire_severity}</span>
                : '—'
            },
            { label: 'Latitude',  value: item.latitude  ? item.latitude.toFixed(6)  : '—' },
            { label: 'Longitude', value: item.longitude ? item.longitude.toFixed(6) : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-800 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-0.5">{label}</p>
              <p className="text-xs text-gray-200 font-medium">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


// ─── Image Lightbox Modal ─────────────────────────────────────────────────────

function ImageModal({ item, onClose }) {
  const cfg  = EVENT_CONFIG[item.event_type] || EVENT_CONFIG.fire_detected
  const Icon = cfg.Icon

  const handleDownload = () => {
    const link = document.createElement('a')
    link.href     = `${API_URL}${item.media_url}`
    link.download = item.filename
    link.click()
  }

  return (
    <div
      style={{ background: 'rgba(0,0,0,0.9)' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-2xl shadow-2xl"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${cfg.bg}`}>
              <Icon size={15} className={cfg.color} />
            </div>
            <div>
              <p className="text-white font-medium text-sm">{item.filename}</p>
              <p className="text-gray-500 text-xs">{fmt(item.recorded_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs rounded-lg border border-gray-700 transition">
              <Download size={12} /> Download
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-white p-1">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Image */}
        <div className="p-4">
          <img
            src={`${API_URL}${item.media_url}`}
            alt={item.filename}
            className="w-full rounded-xl object-contain"
            style={{ maxHeight: '60vh' }}
          />
        </div>

        {/* Details */}
        <div className="px-5 pb-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Event',       value: cfg.label },
            { label: 'Mission',     value: item.mission_id ? `#${item.mission_id}` : '—' },
            { label: 'Detection',   value: item.detection_label || '—' },
            { label: 'File size',   value: fmtSize(item.size_bytes) },
            { label: 'Confidence',  value: item.confidence ? `${item.confidence}%` : '—' },
            { label: 'Severity',    value: item.fire_severity || '—' },
            { label: 'Latitude',    value: item.latitude  ? item.latitude.toFixed(6)  : '—' },
            { label: 'Longitude',   value: item.longitude ? item.longitude.toFixed(6) : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-800 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-0.5">{label}</p>
              <p className="text-xs text-gray-200 font-medium">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


// ─── Media Card ───────────────────────────────────────────────────────────────

function MediaCard({ item, onPlay, onDelete }) {
  const cfg      = EVENT_CONFIG[item.event_type] || EVENT_CONFIG.fire_detected
  const Icon     = cfg.Icon
  const isVideo  = item.file_type === 'video'

  return (
    <div className="bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-xl overflow-hidden transition group">

      {/* Thumbnail area */}
      <div
        className="relative cursor-pointer bg-gray-800 overflow-hidden"
        style={{ aspectRatio: '16/9' }}
        onClick={() => onPlay(item)}>

        {isVideo ? (
          /* Video thumbnail — dark with play button */
          <div className="w-full h-full flex items-center justify-center bg-gray-800">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-14 h-14 bg-black/60 rounded-full flex items-center justify-center
                group-hover:bg-orange-500/80 transition-all duration-200">
                <Play size={22} className="text-white ml-1" />
              </div>
            </div>
            <Film size={48} className="text-gray-700" />
            {/* Duration badge */}
            {item.duration_sec && (
              <span className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-0.5 rounded">
                {fmtDuration(item.duration_sec)}
              </span>
            )}
          </div>
        ) : (
          /* Image thumbnail */
          <img
            src={`${API_URL}${item.media_url}`}
            alt={item.filename}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        )}

        {/* Event type badge */}
        <div className={`absolute top-2 left-2 flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color} font-medium`}>
          <Icon size={10} />
          {cfg.label}
        </div>

        {/* File type badge */}
        <div className="absolute top-2 right-2 flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-black/60 text-gray-300">
          {isVideo ? <Video size={10} /> : <Image size={10} />}
          {isVideo ? 'Video' : 'Image'}
        </div>
      </div>

      {/* Info panel */}
      <div className="p-3">
        <p className="text-white text-xs font-medium truncate mb-1" title={item.filename}>
          {item.filename}
        </p>
        <p className="text-gray-500 text-xs mb-2">{fmt(item.recorded_at)}</p>

        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-3">
            {item.mission_id && (
              <span className="text-orange-400">Mission #{item.mission_id}</span>
            )}
            {item.confidence && (
              <span>{item.confidence}% conf</span>
            )}
            {item.fire_severity && (
              <span className={SEVERITY_COLORS[item.fire_severity]}>
                {item.fire_severity}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span>{fmtSize(item.size_bytes)}</span>
          </div>
        </div>

        {/* Location */}
        {item.latitude && item.longitude && (
          <p className="text-gray-600 text-xs mt-1">
            {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
          </p>
        )}

        {/* Delete button */}
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(item) }}
          className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs rounded-lg border border-red-500/20 transition">
          <Trash2 size={11} /> Delete
        </button>
      </div>
    </div>
  )
}


// ─── Main Media Library Page ──────────────────────────────────────────────────

const PAGE_SIZE = 24

export default function MediaLibrary() {
  const [items,     setItems]     = useState([])
  const [stats,     setStats]     = useState(null)
  const [loading,   setLoading]   = useState(true)
  const [total,     setTotal]     = useState(0)
  const [page,      setPage]      = useState(0)
  const [playing,   setPlaying]   = useState(null)
  const [viewing,   setViewing]   = useState(null)

  // Filters
  const [fileType,  setFileType]  = useState('all')
  const [eventType, setEventType] = useState('all')
  const [missionId, setMissionId] = useState('')

  const fetchMedia = useCallback(async (pg = 0) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit:  PAGE_SIZE,
        offset: pg * PAGE_SIZE,
      })
      if (fileType  !== 'all') params.set('file_type',  fileType)
      if (eventType !== 'all') params.set('event_type', eventType)
      if (missionId.trim())    params.set('mission_id', missionId.trim())

      const [mediaRes, statsRes] = await Promise.all([
        axios.get(`${API_URL}/api/media/library?${params}`),
        axios.get(`${API_URL}/api/media/stats`),
      ])
      setItems(mediaRes.data.items)
      setTotal(mediaRes.data.total)
      setStats(statsRes.data)
    } catch (err) {
      console.error('Media fetch error:', err)
      toast.error('Failed to load media library')
    } finally {
      setLoading(false)
    }
  }, [fileType, eventType, missionId])

  useEffect(() => {
    setPage(0)
    fetchMedia(0)
  }, [fileType, eventType])

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.filename}"? This cannot be undone.`)) return
    try {
      await axios.delete(`${API_URL}/api/media/${item.id}`)
      toast.success('File deleted')
      fetchMedia(page)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Delete failed')
    }
  }

  const handlePageChange = (newPage) => {
    setPage(newPage)
    fetchMedia(newPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const totalPages = Math.ceil(total / PAGE_SIZE)

  return (
    <RoleGuard role="admin" fallback={
      <div className="p-6 flex items-center justify-center h-64">
        <div className="text-center">
          <Video size={40} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500">Admin access required</p>
        </div>
      </div>
    }>
      <div className="p-6 space-y-6">

        {/* Modals */}
        {playing && (
          <VideoModal item={playing} onClose={() => setPlaying(null)} />
        )}
        {viewing && (
          <ImageModal item={viewing} onClose={() => setViewing(null)} />
        )}

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Media Library</h1>
            <p className="text-gray-400 text-sm mt-0.5">
              All recorded videos and evidence images — Admin only
            </p>
          </div>
          <button
            onClick={() => fetchMedia(page)}
            className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-sm text-white rounded-lg border border-gray-700 transition">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Stats cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Files',  value: stats.total,         color: 'text-white'       },
              { label: 'Videos',       value: stats.total_videos,  color: 'text-purple-400'  },
              { label: 'Images',       value: stats.total_images,  color: 'text-blue-400'    },
              { label: 'Fire',         value: stats.by_event?.fire_detected  || 0, color: 'text-red-400'    },
              { label: 'Smoke',        value: stats.by_event?.smoke_detected || 0, color: 'text-yellow-400' },
              { label: 'Storage',      value: `${stats.total_size_mb} MB`,        color: 'text-green-400'  },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <p className="text-gray-400 text-xs mb-1">{label}</p>
                <p className={`text-2xl font-bold ${color}`}>{value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-gray-500" />
            <span className="text-xs text-gray-500">Filter:</span>
          </div>

          {/* File type */}
          <div className="flex gap-1">
            {[
              { key: 'all',   label: 'All'    },
              { key: 'video', label: 'Videos' },
              { key: 'image', label: 'Images' },
            ].map(({ key, label }) => (
              <button key={key} onClick={() => setFileType(key)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition
                  ${fileType === key
                    ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                    : 'bg-gray-900 text-gray-400 border-gray-800 hover:border-gray-600'}`}>
                {label}
              </button>
            ))}
          </div>

          {/* Event type */}
          <div className="flex gap-1">
            {[
              { key: 'all',            label: 'All Events' },
              { key: 'fire_detected',  label: '🔥 Fire'   },
              { key: 'smoke_detected', label: '💨 Smoke'  },
              { key: 'human_detected', label: '🧍 Human'  },
            ].map(({ key, label }) => (
              <button key={key} onClick={() => setEventType(key)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition
                  ${eventType === key
                    ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                    : 'bg-gray-900 text-gray-400 border-gray-800 hover:border-gray-600'}`}>
                {label}
              </button>
            ))}
          </div>

          {/* Mission filter */}
          <input
            type="number"
            placeholder="Mission #"
            value={missionId}
            onChange={e => setMissionId(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && fetchMedia(0)}
            className="w-28 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
          />
          {missionId && (
            <button onClick={() => { setMissionId(''); fetchMedia(0) }}
              className="text-gray-500 hover:text-white">
              <X size={14} />
            </button>
          )}

          <span className="text-xs text-gray-600 ml-auto">
            {total} file{total !== 1 ? 's' : ''}
            {total > 0 && ` · page ${page + 1} of ${totalPages}`}
          </span>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="w-10 h-10 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-gray-400 text-sm">Loading media...</p>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20 bg-gray-900 border border-gray-800 rounded-xl">
            <HardDrive size={48} className="text-gray-700 mx-auto mb-4" />
            <p className="text-gray-500 text-sm mb-2">No media files found</p>
            <p className="text-gray-700 text-xs">
              Videos and images are automatically saved when detections occur during a drone mission.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {items.map(item => (
                <MediaCard
                  key={item.id}
                  item={item}
                  onPlay={item.file_type === 'video'
                    ? (i) => setPlaying(i)
                    : (i) => setViewing(i)
                  }
                  onDelete={handleDelete}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  disabled={page === 0}
                  onClick={() => handlePageChange(page - 1)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-sm text-white rounded-lg border border-gray-700 transition">
                  <ChevronLeft size={16} /> Previous
                </button>
                <span className="text-sm text-gray-400">
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  disabled={page >= totalPages - 1}
                  onClick={() => handlePageChange(page + 1)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-sm text-white rounded-lg border border-gray-700 transition">
                  Next <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </RoleGuard>
  )
}