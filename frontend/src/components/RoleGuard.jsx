import { useAuth } from '../context/AuthContext'

export default function RoleGuard({ role, children, fallback = null }) {
  const { user } = useAuth()
  if (!user) return fallback
  if (role === 'admin'    && user.role !== 'admin') return fallback
  if (role === 'operator' && !['admin','operator'].includes(user.role)) return fallback
  return children
}