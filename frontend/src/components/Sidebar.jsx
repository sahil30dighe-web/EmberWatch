import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Map, BarChart2, Bell, Settings,
  Flame, LogOut, User, ShieldAlert, Users, Database,
  Activity, FileText, Video
} from 'lucide-react'
import { useAuth }  from '../context/AuthContext'
import { useDrone } from '../context/DroneContext'
import { useState, useEffect } from 'react'
import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function Sidebar() {
  const { user, logout, isAdmin }           = useAuth()
  const { alerts }                          = useDrone()
  const navigate                            = useNavigate()
  const [pendingReports, setPendingReports] = useState(0)

  const unreadAlerts = alerts.filter(a => !a.is_resolved).length

  // Poll for pending reports every 30 seconds (admin only)
  useEffect(() => {
    if (!isAdmin) return
    const fetch = async () => {
      try {
        const res = await axios.get(`${API_URL}/api/reports/stats/summary`)
        setPendingReports(res.data.submitted || 0)
      } catch {}
    }
    fetch()
    const id = setInterval(fetch, 30000)
    return () => clearInterval(id)
  }, [isAdmin])

  const navItems = [
    { to: '/',             icon: LayoutDashboard, label: 'Dashboard',   role: null,    badge: 0              },
    { to: '/map',          icon: Map,             label: 'Map View',    role: null,    badge: 0              },
    { to: '/analytics',    icon: BarChart2,       label: 'Analytics',   role: null,    badge: 0              },
    { to: '/alerts',       icon: Bell,            label: 'Alerts',      role: null,    badge: unreadAlerts   },
    { to: '/missions',     icon: Activity,        label: 'Missions',    role: null,    badge: 0              },
    { to: '/suppression',  icon: ShieldAlert,     label: 'Suppression', role: null,    badge: 0              },
    { to: '/reports',      icon: FileText,        label: 'Reports',     role: null,    badge: isAdmin ? pendingReports : 0 },
    { to: '/admin/media',  icon: Video,           label: 'Media',       role: 'admin', badge: 0              },
    { to: '/admin/users',  icon: Users,           label: 'Users',       role: 'admin', badge: 0              },
    { to: '/admin/db',     icon: Database,        label: 'Database',    role: 'admin', badge: 0              },
    { to: '/settings',     icon: Settings,        label: 'Settings',    role: null,    badge: 0              },
  ]

  const visibleItems = navItems.filter(item =>
    !item.role || (item.role === 'admin' && isAdmin)
  )

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="w-20 lg:w-56 bg-gray-900 border-r border-gray-800 flex flex-col shrink-0">

      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-gray-800">
        <div className="w-9 h-9 bg-orange-500 rounded-lg flex items-center justify-center shrink-0">
          <Flame size={20} className="text-white" />
        </div>
        <span className="hidden lg:block font-bold text-white text-sm leading-tight">
          Fire Guard<br/>
          <span className="text-orange-400 font-normal text-xs">UAV System</span>
        </span>
      </div>

      {/* Nav links */}
      <nav className="flex-1 py-4 flex flex-col gap-1 px-2 overflow-y-auto">
        {visibleItems.map(({ to, icon: Icon, label, badge }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200
              ${isActive
                ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              }`
            }>
            {/* Icon + badge dot */}
            <div className="relative shrink-0">
              <Icon size={20} />
              {badge > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold leading-none px-0.5">
                  {badge > 9 ? '9+' : badge}
                </span>
              )}
            </div>
            {/* Label text */}
            <span className="hidden lg:block text-sm font-medium flex-1">{label}</span>
            {/* Expanded badge pill */}
            {badge > 0 && (
              <span className="hidden lg:flex ml-auto items-center justify-center min-w-5 h-5 bg-red-500 text-white text-xs rounded-full px-1 font-bold">
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom: profile + logout */}
      <div className="px-3 py-4 border-t border-gray-800 space-y-2">

        {/* Profile link */}
        {user && (
          <NavLink to="/profile"
            className={({ isActive }) =>
              `hidden lg:flex items-center gap-2 rounded-lg px-3 py-2 transition cursor-pointer
              ${isActive
                ? 'bg-orange-500/10 border border-orange-500/20'
                : 'bg-gray-800 hover:bg-gray-700'}`
            }>
            <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold
              ${isAdmin ? 'bg-orange-500/30 text-orange-400' : 'bg-blue-500/20 text-blue-400'}`}>
              {user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">{user.full_name}</p>
              <p className={`text-xs ${isAdmin ? 'text-orange-400' : 'text-blue-400'}`}>
                {isAdmin ? '👑 Admin' : '👨‍💻 Operator'}
              </p>
            </div>
          </NavLink>
        )}

        {/* System online */}
        <div className="hidden lg:flex items-center gap-2 px-1">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse shrink-0" />
          <span className="text-xs text-gray-400">System Online</span>
        </div>

        {/* Logout */}
        <button onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition text-sm">
          <LogOut size={16} className="shrink-0" />
          <span className="hidden lg:block">Logout</span>
        </button>
      </div>
    </aside>
  )
}