import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Flame } from 'lucide-react'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-red-600 rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-orange-500/30">
          <Flame size={24} className="text-white animate-pulse" />
        </div>
        <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-gray-400 text-sm">Authenticating...</p>
        <p className="text-gray-700 text-xs mt-1">AGNI RAKSHAK AI</p>
      </div>
    </div>
  )

  if (!user) return <Navigate to="/login" replace />
  return children
}