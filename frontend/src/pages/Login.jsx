import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { Flame, Eye, EyeOff, Shield, UserPlus } from 'lucide-react'
import axios from 'axios'
import { toast } from 'react-toastify'

export default function Login() {
  const { login, needsSetup } = useAuth()
  const navigate  = useNavigate()
  const [mode,     setMode]     = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email,    setEmail]    = useState('')
  const [fullName, setFullName] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')

  useEffect(() => {
    if (needsSetup) setMode('register')
  }, [needsSetup])

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(username, password)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await axios.post('http://localhost:8000/api/auth/register', {
        username, email, full_name: fullName, password, role: 'admin'
      })
      toast.success('Admin account created! Please sign in.')
      setMode('login')
      setPassword('')
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-orange-500/30">
            <Flame size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Fire Guard</h1>
          <p className="text-gray-400 text-sm mt-1">UAV Fire Detection System</p>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-xl">

          {/* Mode tabs — only show if not forced to setup */}
          {!needsSetup && (
            <div className="flex gap-1 bg-gray-800 rounded-xl p-1 mb-6">
              <button onClick={() => { setMode('login'); setError('') }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition
                  ${mode === 'login' ? 'bg-gray-900 text-white shadow' : 'text-gray-400 hover:text-gray-300'}`}>
                <Shield size={15} />Sign In
              </button>
              <button onClick={() => { setMode('register'); setError('') }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition
                  ${mode === 'register' ? 'bg-gray-900 text-white shadow' : 'text-gray-400 hover:text-gray-300'}`}>
                <UserPlus size={15} />First Setup
              </button>
            </div>
          )}

          {/* Role cards — Login mode only */}
          {mode === 'login' && (
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl p-3">
                <p className="text-orange-400 font-semibold text-sm mb-2">👑 Admin</p>
                <p className="text-orange-300/70 text-xs font-medium">Full System Control</p>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3">
                <p className="text-blue-400 font-semibold text-sm mb-2">👨‍💻 Operator</p>
                <p className="text-blue-300/70 text-xs font-medium">Monitoring Access</p>
              </div>
            </div>
          )}

          {/* First setup banner */}
          {mode === 'register' && (
            <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl px-4 py-3 mb-5">
              <p className="text-orange-400 text-xs font-semibold">🔧 First Time Setup</p>
              <p className="text-gray-500 text-xs mt-1">
                Create the admin account. After this, only admins can add new users.
              </p>
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-4 py-3 mb-4">
              {error}
            </div>
          )}

          {/* Login Form */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Username</label>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="Enter username" required
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Password</label>
                <div className="relative">
                  <input type={showPass ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} placeholder="Enter password" required
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 pr-10 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition" />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-medium rounded-lg transition text-sm">
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {/* Register Form */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Full Name</label>
                <input type="text" value={fullName} onChange={e => setFullName(e.target.value)}
                  placeholder="Your full name" required
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Username</label>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="Choose username" required
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Email</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com" required
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Password</label>
                <div className="relative">
                  <input type={showPass ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} placeholder="Choose strong password" required
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 pr-10 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition" />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-medium rounded-lg transition text-sm">
                {loading ? 'Creating...' : 'Create Admin Account'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-gray-700 mt-4">
          Fire Detection System v4.0 — Sudarshan Jundre
        </p>
      </div>
    </div>
  )
}