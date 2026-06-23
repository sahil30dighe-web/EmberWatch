import { useState, useEffect } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { UserPlus, Trash2, Edit2, Shield, User, X, Eye, EyeOff, Check, RefreshCw } from 'lucide-react'

export default function AdminUsers() {
  const [users,      setUsers]      = useState([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState('')
  const [showForm,   setShowForm]   = useState(false)
  const [editUser,   setEditUser]   = useState(null)
  const [showPass,   setShowPass]   = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    username:     '',
    email:        '',
    full_name:    '',
    password:     '',
    role:         'operator',
    can_suppress: false,
  })

  const fetchUsers = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await axios.get('http://localhost:8000/api/auth/users')
      console.log('Users fetched:', res.data)
      setUsers(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      console.error('Fetch error:', err)
      setError(err.response?.data?.detail || 'Failed to load users')
      toast.error('Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchUsers() }, [])

  const resetForm = () => {
    setForm({ username: '', email: '', full_name: '', password: '', role: 'operator', can_suppress: false })
    setEditUser(null)
    setShowForm(false)
    setShowPass(false)
  }

  const openEdit = (user) => {
    setEditUser(user)
    setForm({
      username:     user.username,
      email:        user.email     || '',
      full_name:    user.full_name || '',
      password:     '',
      role:         user.role,
      can_suppress: user.can_suppress || false,
    })
    setShowForm(true)
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      if (editUser) {
        const payload = {}
        if (form.full_name)             payload.full_name    = form.full_name
        if (form.email)                 payload.email        = form.email
        if (form.role)                  payload.role         = form.role
        if (form.password)              payload.password     = form.password
        payload.can_suppress = form.can_suppress

        await axios.patch(`http://localhost:8000/api/auth/users/${editUser.id}`, payload)
        toast.success(`User ${editUser.username} updated!`)
      } else {
        if (!form.username || !form.email || !form.full_name || !form.password) {
          toast.error('All fields are required')
          return
        }
        await axios.post('http://localhost:8000/api/auth/users', {
          username:  form.username,
          email:     form.email,
          full_name: form.full_name,
          password:  form.password,
          role:      form.role,
        })
        toast.success(`User ${form.username} created!`)
      }
      resetForm()
      await fetchUsers()
    } catch (err) {
      console.error('Submit error:', err)
      toast.error(err.response?.data?.detail || 'Operation failed')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (user) => {
    if (!window.confirm(`Delete user "${user.username}"? This cannot be undone.`)) return
    try {
      await axios.delete(`http://localhost:8000/api/auth/users/${user.id}`)
      toast.success(`User ${user.username} deleted`)
      await fetchUsers()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Delete failed')
    }
  }

  const handleToggleActive = async (user) => {
    try {
      await axios.patch(`http://localhost:8000/api/auth/users/${user.id}`, {
        is_active: !user.is_active
      })
      toast.success(`User ${user.is_active ? 'disabled' : 'enabled'}`)
      await fetchUsers()
    } catch (err) {
      toast.error('Failed to update user')
    }
  }

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">User Management</h1>
          <p className="text-gray-400 text-sm mt-1">
            {loading ? 'Loading...' : `${users.length} user${users.length !== 1 ? 's' : ''} — Admin only`}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchUsers}
            className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg border border-gray-700 transition">
            <RefreshCw size={14} />
          </button>
          <button onClick={() => { resetForm(); setShowForm(true) }}
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-xl transition">
            <UserPlus size={16} />
            Add User
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          onClick={() => resetForm()}>
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-md shadow-2xl"
            onClick={e => e.stopPropagation()}>

            <div className="flex items-center justify-between mb-5">
              <h2 className="text-white font-semibold text-lg">
                {editUser ? `Edit: ${editUser.username}` : 'Create New User'}
              </h2>
              <button onClick={resetForm} className="text-gray-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Username — only on create */}
              {!editUser && (
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">Username *</label>
                  <input type="text" value={form.username}
                    onChange={e => setForm({ ...form, username: e.target.value })}
                    placeholder="Enter username"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
                  />
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Full Name *</label>
                <input type="text" value={form.full_name}
                  onChange={e => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Enter full name"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
                />
              </div>

              {/* Email */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Email *</label>
                <input type="email" value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="Enter email"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
                />
              </div>

              {/* Password */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">
                  Password {editUser && <span className="text-gray-600">(leave blank to keep)</span>}
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                    placeholder={editUser ? 'New password (optional)' : 'Enter password'}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 pr-10 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Role */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Role</label>
                <div className="flex gap-3">
                  {['operator', 'admin'].map(role => (
                    <button key={role} type="button"
                      onClick={() => setForm({ ...form, role, can_suppress: role === 'admin' })}
                      className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition
                        ${form.role === role
                          ? role === 'admin'
                            ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                            : 'bg-blue-500/20 text-blue-400 border-blue-500/40'
                          : 'bg-gray-800 text-gray-400 border-gray-700 hover:border-gray-600'
                        }`}>
                      {role === 'admin' ? '👑 Admin' : '👨‍💻 Operator'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Suppression permission — only for operators */}
              {form.role === 'operator' && (
                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">Suppression Permission</label>
                  <button type="button"
                    onClick={() => setForm({ ...form, can_suppress: !form.can_suppress })}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg border text-sm transition
                      ${form.can_suppress
                        ? 'bg-red-500/10 text-red-400 border-red-500/30'
                        : 'bg-gray-800 text-gray-400 border-gray-700'
                      }`}>
                    <span>Allow manual fire suppression</span>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition
                      ${form.can_suppress ? 'bg-red-500 border-red-500' : 'border-gray-600'}`}>
                      {form.can_suppress && <Check size={12} className="text-white" />}
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="flex gap-3 mt-6">
              <button onClick={resetForm}
                className="flex-1 py-2.5 bg-gray-800 text-gray-300 rounded-lg text-sm hover:bg-gray-700 transition">
                Cancel
              </button>
              <button onClick={handleSubmit} disabled={submitting}
                className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition">
                {submitting ? 'Saving...' : editUser ? 'Save Changes' : 'Create User'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Users list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Loading users...</p>
          </div>
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-16 bg-gray-900 border border-gray-800 rounded-xl">
          <User size={40} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500">No users found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {users.map(u => (
            <div key={u.id}
              className="flex items-center gap-4 bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 hover:border-gray-700 transition">

              {/* Avatar */}
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0
                ${u.role === 'admin' ? 'bg-orange-500/20' : 'bg-blue-500/20'}`}>
                <User size={18} className={u.role === 'admin' ? 'text-orange-400' : 'text-blue-400'} />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-white font-medium text-sm">{u.full_name}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                    ${u.role === 'admin'
                      ? 'bg-orange-500/20 text-orange-400'
                      : 'bg-blue-500/20 text-blue-400'}`}>
                    {u.role === 'admin' ? '👑 Admin' : '👨‍💻 Operator'}
                  </span>
                  {u.can_suppress && u.role !== 'admin' && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-400">
                      🔥 Can Suppress
                    </span>
                  )}
                  {!u.is_active && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-700 text-gray-500">
                      Disabled
                    </span>
                  )}
                </div>
                <p className="text-gray-500 text-xs mt-0.5">@{u.username} · {u.email}</p>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0">
                {/* Toggle active */}
                <button onClick={() => handleToggleActive(u)} title={u.is_active ? 'Disable' : 'Enable'}
                  className={`p-2 rounded-lg border text-xs transition
                    ${u.is_active
                      ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20 hover:bg-yellow-500/20'
                      : 'bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/20'
                    }`}>
                  {u.is_active ? <X size={14} /> : <Check size={14} />}
                </button>

                {/* Edit */}
                <button onClick={() => openEdit(u)} title="Edit user"
                  className="p-2 rounded-lg border bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/20 transition">
                  <Edit2 size={14} />
                </button>

                {/* Delete */}
                <button onClick={() => handleDelete(u)} title="Delete user"
                  className="p-2 rounded-lg border bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20 transition">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}