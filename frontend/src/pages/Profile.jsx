import { useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { useAuth } from '../context/AuthContext'
import { User, Lock, Eye, EyeOff, Shield, CheckCircle, XCircle } from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function Profile() {
  const { user, isAdmin, canSuppress } = useAuth()
  const [currentPass, setCurrentPass] = useState('')
  const [newPass,     setNewPass]     = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew,     setShowNew]     = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [saving,      setSaving]      = useState(false)

  if (!user) return null

  const initials = user.full_name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const handleChangePassword = async () => {
    if (!currentPass || !newPass || !confirmPass) {
      toast.error('All fields are required')
      return
    }
    if (newPass !== confirmPass) {
      toast.error('New passwords do not match')
      return
    }
    if (newPass.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    setSaving(true)
    try {
      await axios.post(`${API_URL}/api/auth/change-password`, {
        current_password: currentPass,
        new_password:     newPass,
      })
      toast.success('Password changed successfully!')
      setCurrentPass('')
      setNewPass('')
      setConfirmPass('')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to change password')
    } finally {
      setSaving(false)
    }
  }

  const permissions = [
    { label: 'View live feed',          allowed: true },
    { label: 'View and resolve alerts', allowed: true },
    { label: 'View map and GPS',        allowed: true },
    { label: 'View analytics',          allowed: true },
    { label: 'View mission history',    allowed: true },
    { label: 'Manual suppression',      allowed: canSuppress },
    { label: 'Change system settings',  allowed: isAdmin },
    { label: 'Manage users',            allowed: isAdmin },
    { label: 'View database viewer',    allowed: isAdmin },
    { label: 'Emergency stop',          allowed: isAdmin },
  ]

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white">My Profile</h1>
        <p className="text-gray-400 text-sm mt-1">Manage your account and view permissions</p>
      </div>

      {/* Profile card */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold shrink-0
            ${isAdmin ? 'bg-orange-500/20 text-orange-400' : 'bg-blue-500/20 text-blue-400'}`}>
            {initials}
          </div>
          <div>
            <h2 className="text-white font-semibold text-lg">{user.full_name}</h2>
            <p className="text-gray-400 text-sm">@{user.username}</p>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium
                ${isAdmin ? 'bg-orange-500/20 text-orange-400' : 'bg-blue-500/20 text-blue-400'}`}>
                {isAdmin ? '👑 Admin' : '👨‍💻 Operator'}
              </span>
              {canSuppress && !isAdmin && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
                  🔥 Can Suppress
                </span>
              )}
              <span className={`text-xs px-2.5 py-1 rounded-full
                ${user.is_active
                  ? 'bg-green-500/10 text-green-400'
                  : 'bg-gray-700 text-gray-400'}`}>
                {user.is_active ? 'Active' : 'Disabled'}
              </span>
            </div>
          </div>
        </div>

        {/* Info rows */}
        <div className="space-y-3 border-t border-gray-800 pt-5">
          {[
            { label: 'Full Name', value: user.full_name },
            { label: 'Username',  value: '@' + user.username },
            { label: 'Email',     value: user.email },
            { label: 'Role',      value: user.role.charAt(0).toUpperCase() + user.role.slice(1) },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between py-1">
              <span className="text-xs text-gray-500">{label}</span>
              <span className="text-sm text-gray-300">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Permissions card */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <Shield size={15} className="text-orange-400" />
          Your Permissions
        </h3>
        <div className="space-y-0">
          {permissions.map(({ label, allowed }) => (
            <div key={label}
              className="flex items-center justify-between py-2.5 border-b border-gray-800/60 last:border-0">
              <span className="text-sm text-gray-400">{label}</span>
              {allowed ? (
                <span className="flex items-center gap-1.5 text-xs font-medium text-green-400">
                  <CheckCircle size={13} /> Allowed
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-gray-600">
                  <XCircle size={13} /> Restricted
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Change password card */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <Lock size={15} className="text-orange-400" />
          Change Password
        </h3>
        <div className="space-y-3">
          {/* Current password */}
          <div>
            <label className="text-xs text-gray-400 mb-1.5 block">Current Password</label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPass}
                onChange={e => setCurrentPass(e.target.value)}
                placeholder="Enter current password"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 pr-10 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
              />
              <button type="button" onClick={() => setShowCurrent(!showCurrent)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* New password */}
          <div>
            <label className="text-xs text-gray-400 mb-1.5 block">New Password</label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPass}
                onChange={e => setNewPass(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 pr-10 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
              />
              <button type="button" onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Confirm password */}
          <div>
            <label className="text-xs text-gray-400 mb-1.5 block">Confirm New Password</label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPass}
                onChange={e => setConfirmPass(e.target.value)}
                placeholder="Repeat new password"
                className={`w-full bg-gray-800 border rounded-lg px-4 py-2.5 pr-10 text-sm text-white placeholder-gray-600 focus:outline-none transition
                  ${confirmPass && confirmPass !== newPass
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-gray-700 focus:border-orange-500'}`}
              />
              <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {confirmPass && confirmPass !== newPass && (
              <p className="text-xs text-red-400 mt-1">Passwords do not match</p>
            )}
          </div>

          <button
            onClick={handleChangePassword}
            disabled={saving || (confirmPass && confirmPass !== newPass)}
            className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-medium rounded-lg transition text-sm mt-1">
            {saving ? 'Saving...' : 'Update Password'}
          </button>
        </div>
      </div>
    </div>
  )
}