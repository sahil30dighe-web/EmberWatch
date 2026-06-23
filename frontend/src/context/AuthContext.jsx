// PATH: frontend/src/context/AuthContext.jsx
import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'

const AuthContext = createContext(null)
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// Bridge so DroneContext can register disconnect callback
let droneDisconnectCallback = null
export function registerDroneDisconnect(fn) {
  droneDisconnectCallback = fn
}

export function AuthProvider({ children }) {
  // ✅ sessionStorage = per tab (different tabs = different users)
  const [user,       setUser]       = useState(null)
  const [token,      setToken]      = useState(() => sessionStorage.getItem('agni_token'))
  const [loading,    setLoading]    = useState(true)
  const [needsSetup, setNeedsSetup] = useState(false)

  useEffect(() => {
    axios.get(`${API_URL}/api/auth/setup-status`)
      .then(res => setNeedsSetup(res.data.needs_setup))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
      axios.get(`${API_URL}/api/auth/me`)
        .then(res => setUser(res.data))
        .catch(() => {
          sessionStorage.removeItem('agni_token')
          delete axios.defaults.headers.common['Authorization']
          setToken(null)
          setUser(null)
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [token])

  const login = async (username, password) => {
    const formData = new FormData()
    formData.append('username', username)
    formData.append('password', password)
    const res = await axios.post(`${API_URL}/api/auth/login`, formData)
    const { access_token, user: userData } = res.data
    // ✅ sessionStorage: each tab has its own session
    sessionStorage.setItem('agni_token', access_token)
    axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`
    setToken(access_token)
    setUser(userData)
    setNeedsSetup(false)
    toast.success(`🔥 Welcome, ${userData.full_name}!`)
    return userData
  }

  const logout = useCallback(() => {
    if (droneDisconnectCallback) { try { droneDisconnectCallback() } catch {} }
    sessionStorage.removeItem('agni_token')
    delete axios.defaults.headers.common['Authorization']
    setToken(null)
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/api/auth/me`)
      setUser(res.data)
      return res.data
    } catch { logout(); return null }
  }, [logout])

  const isAdmin     = user?.role === 'admin'
  const isOperator  = user?.role === 'operator'
  const canSuppress = user?.role === 'admin' || user?.can_suppress === true

  return (
    <AuthContext.Provider value={{
      user, token, loading, needsSetup,
      login, logout, refreshUser,
      isAdmin, isOperator, canSuppress,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)