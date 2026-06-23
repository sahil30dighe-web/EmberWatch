import { useState, useEffect } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { Save, Camera, Shield, Bell, Sliders, Zap, AlertOctagon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import RoleGuard from '../components/RoleGuard'

export default function Settings() {
  const { isAdmin }     = useAuth()
  const [confidence,    setConfidence]    = useState(50)
  const [alerts,        setAlerts]        = useState(true)
  const [autoSuppress,  setAutoSuppress]  = useState(true)
  const [cameraUrl,     setCameraUrl]     = useState('')
  const [predictEvery,  setPredictEvery]  = useState(3)
  const [emergencyStop, setEmergencyStop] = useState(false)
  const [saving,        setSaving]        = useState(false)
  const [stopping,      setStopping]      = useState(false)
  const [loading,       setLoading]       = useState(true)

  useEffect(() => {
    axios.get('http://localhost:8000/api/settings')
      .then(res => {
        const s = res.data
        setCameraUrl(s.camera_url           ?? '')
        setConfidence(Math.round((s.confidence_threshold ?? 0.5) * 100))
        setAlerts(s.alert_notifications     ?? true)
        setAutoSuppress(s.auto_suppression  ?? true)
        setPredictEvery(s.predict_every     ?? 3)
        setEmergencyStop(s.emergency_stop   ?? false)
      })
      .catch(() => toast.error('Failed to load settings'))
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await axios.post('http://localhost:8000/api/settings', {
        camera_url:           cameraUrl,
        confidence_threshold: confidence / 100,
        alert_notifications:  alerts,
        auto_suppression:     autoSuppress,
        predict_every:        predictEvery,
      })
      toast.success('✅ Settings saved!')
    } catch (err) {
      if (err.response?.status === 403) {
        toast.error('Admin access required to change settings')
      } else {
        toast.error('Failed to save settings')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleEmergencyStop = async () => {
    if (!confirm('EMERGENCY STOP will halt all automatic suppression. Continue?')) return
    setStopping(true)
    try {
      await axios.post('http://localhost:8000/api/settings/emergency-stop')
      setEmergencyStop(true)
      setAutoSuppress(false)
      toast.error('🚨 Emergency stop activated!')
    } catch {
      toast.error('Failed to activate emergency stop')
    } finally {
      setStopping(false)
    }
  }

  const handleResume = async () => {
    try {
      await axios.post('http://localhost:8000/api/settings/emergency-resume')
      setEmergencyStop(false)
      toast.success('✅ System resumed')
    } catch {
      toast.error('Failed to resume system')
    }
  }

  if (loading) return (
    <div className="p-6 flex items-center justify-center h-64">
      <p className="text-gray-400">Loading settings...</p>
    </div>
  )

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-gray-400 text-sm mt-1">
            {isAdmin ? 'Full control — Admin' : 'View only — Contact admin to make changes'}
          </p>
        </div>
        {!isAdmin && (
          <span className="text-xs bg-gray-800 text-gray-400 border border-gray-700 px-3 py-1.5 rounded-lg">
            👨‍💻 Read Only
          </span>
        )}
      </div>

      {/* Emergency Stop Banner */}
      {emergencyStop && (
        <div className="flex items-center justify-between bg-red-500/10 border border-red-500/40 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2">
            <AlertOctagon size={18} className="text-red-400" />
            <p className="text-red-400 font-semibold text-sm">🚨 EMERGENCY STOP ACTIVE</p>
          </div>
          <RoleGuard role="admin">
            <button onClick={handleResume}
              className="px-3 py-1.5 bg-green-500/20 text-green-400 border border-green-500/30 text-xs rounded-lg hover:bg-green-500/30 transition">
              Resume System
            </button>
          </RoleGuard>
        </div>
      )}

      {/* Camera URL */}
      <div className={`bg-gray-900 border rounded-xl p-5 space-y-4 ${!isAdmin ? 'border-gray-800 opacity-75' : 'border-gray-800'}`}>
        <div className="flex items-center gap-2">
          <Camera size={16} className="text-orange-400" />
          <h2 className="text-sm font-semibold text-white">Camera Source</h2>
          {!isAdmin && <span className="text-xs text-gray-600 ml-auto">Admin only</span>}
        </div>
        <div className="space-y-2">
          <input
            type="text"
            value={cameraUrl}
            onChange={e => isAdmin && setCameraUrl(e.target.value)}
            disabled={!isAdmin}
            placeholder="http://ip:8080/video or 0"
            className={`w-full bg-gray-800 border rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none transition
              ${isAdmin ? 'border-gray-700 focus:border-orange-500 cursor-text' : 'border-gray-800 cursor-not-allowed opacity-60'}`}
          />
          <p className="text-xs text-gray-600">
            <span className="text-gray-400">0</span> = laptop,
            <span className="text-gray-400"> 1</span> = USB,
            <span className="text-gray-400"> http://ip:8080/video</span> = IP Webcam
          </p>
        </div>
        {isAdmin && (
          <div className="flex gap-2 flex-wrap">
            {[
              { label: 'Laptop', value: '0' },
              { label: 'USB',    value: '1' },
              { label: 'IP Webcam', value: 'http://192.0.0.4:8080/video' },
            ].map(({ label, value }) => (
              <button key={label} onClick={() => setCameraUrl(value)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition
                  ${cameraUrl === value
                    ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                    : 'bg-gray-800 text-gray-400 border-gray-700 hover:border-gray-600'
                  }`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Confidence */}
      <div className={`bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-3 ${!isAdmin ? 'opacity-75' : ''}`}>
        <div className="flex items-center gap-2">
          <Sliders size={16} className="text-orange-400" />
          <h2 className="text-sm font-semibold text-white">ML Confidence Threshold</h2>
          {!isAdmin && <span className="text-xs text-gray-600 ml-auto">Admin only</span>}
        </div>
        <div className="flex items-center gap-4">
          <input type="range" min="10" max="95" value={confidence}
            onChange={e => isAdmin && setConfidence(Number(e.target.value))}
            disabled={!isAdmin}
            className="flex-1 accent-orange-500 disabled:opacity-50"
          />
          <span className="text-orange-400 font-bold text-sm w-12">{confidence}%</span>
        </div>
      </div>

      {/* Frame Processing */}
      <div className={`bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-3 ${!isAdmin ? 'opacity-75' : ''}`}>
        <div className="flex items-center gap-2">
          <Zap size={16} className="text-orange-400" />
          <h2 className="text-sm font-semibold text-white">Frame Processing Speed</h2>
          {!isAdmin && <span className="text-xs text-gray-600 ml-auto">Admin only</span>}
        </div>
        <div className="flex items-center gap-4">
          <input type="range" min="1" max="10" value={predictEvery}
            onChange={e => isAdmin && setPredictEvery(Number(e.target.value))}
            disabled={!isAdmin}
            className="flex-1 accent-orange-500 disabled:opacity-50"
          />
          <span className="text-orange-400 font-bold text-sm w-28">
            Every {predictEvery} {predictEvery === 1 ? 'frame' : 'frames'}
          </span>
        </div>
      </div>

      {/* System Controls */}
      <div className={`bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4 ${!isAdmin ? 'opacity-75' : ''}`}>
        <div className="flex items-center gap-2">
          <Shield size={16} className="text-orange-400" />
          <h2 className="text-sm font-semibold text-white">System Controls</h2>
          {!isAdmin && <span className="text-xs text-gray-600 ml-auto">Admin only</span>}
        </div>
        {[
          { label: 'Alert Notifications',   desc: 'Send alerts on human detection',  value: alerts,       set: setAlerts,       icon: Bell  },
          { label: 'Auto Fire Suppression', desc: 'Auto-trigger extinguisher on fire', value: autoSuppress, set: setAutoSuppress, icon: Shield },
        ].map(({ label, desc, value, set, icon: Icon }) => (
          <div key={label} className="flex items-center justify-between">
            <div className="flex items-start gap-3">
              <Icon size={16} className="text-gray-500 mt-0.5" />
              <div>
                <p className="text-sm text-white">{label}</p>
                <p className="text-xs text-gray-400">{desc}</p>
              </div>
            </div>
            <button
              onClick={() => isAdmin && set(!value)}
              disabled={!isAdmin}
              className={`relative w-12 h-6 rounded-full transition-all duration-300 shrink-0
                ${value ? 'bg-orange-500' : 'bg-gray-700'}
                ${!isAdmin ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
            >
              <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-300 ${value ? 'left-6' : 'left-0.5'}`} />
            </button>
          </div>
        ))}
      </div>

      {/* Save + Emergency Stop */}
      <div className="flex items-center gap-4">
        <RoleGuard role="admin">
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition">
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </RoleGuard>

        {/* Emergency Stop — Admin only */}
        <RoleGuard role="admin">
          {!emergencyStop ? (
            <button onClick={handleEmergencyStop} disabled={stopping}
              className="flex items-center gap-2 px-6 py-2.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 text-sm font-medium rounded-lg transition">
              <AlertOctagon size={16} />
              Emergency Stop
            </button>
          ) : (
            <button onClick={handleResume}
              className="flex items-center gap-2 px-6 py-2.5 bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 text-sm font-medium rounded-lg transition">
              Resume System
            </button>
          )}
        </RoleGuard>
      </div>

      {/* Operator message */}
      {!isAdmin && (
        <p className="text-xs text-gray-600 text-center">
          Contact your administrator to change system settings
        </p>
      )}
    </div>
  )
}