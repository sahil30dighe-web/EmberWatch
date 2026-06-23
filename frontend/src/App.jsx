import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

import { AuthProvider }  from './context/AuthContext'
import { DroneProvider } from './context/DroneContext'
import ProtectedRoute    from './components/ProtectedRoute'
import Sidebar           from './components/Sidebar'

import Login          from './pages/Login'
import Dashboard      from './pages/Dashboard'
import MapView        from './pages/MapView'
import Analytics      from './pages/Analytics'
import Alerts         from './pages/Alerts'
import MissionHistory from './pages/MissionHistory'
import Suppression    from './pages/Suppression'
import Reports        from './pages/Reports'
import MediaLibrary   from './pages/MediaLibrary'
import Profile        from './pages/Profile'
import AdminUsers     from './pages/AdminUsers'
import DatabaseViewer from './pages/DatabaseViewer'
import Settings       from './pages/Settings'

function AppLayout({ children }) {
  return (
    <div className="flex h-screen bg-gray-950 text-white overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}

function Protected({ children }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <DroneProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />

            {/* All authenticated users */}
            <Route path="/"            element={<Protected><Dashboard /></Protected>} />
            <Route path="/map"         element={<Protected><MapView /></Protected>} />
            <Route path="/analytics"   element={<Protected><Analytics /></Protected>} />
            <Route path="/alerts"      element={<Protected><Alerts /></Protected>} />
            <Route path="/missions"    element={<Protected><MissionHistory /></Protected>} />
            <Route path="/suppression" element={<Protected><Suppression /></Protected>} />
            <Route path="/reports"     element={<Protected><Reports /></Protected>} />
            <Route path="/profile"     element={<Protected><Profile /></Protected>} />
            <Route path="/settings"    element={<Protected><Settings /></Protected>} />

            {/* Admin only */}
            <Route path="/admin/users"  element={<Protected><AdminUsers /></Protected>} />
            <Route path="/admin/db"     element={<Protected><DatabaseViewer /></Protected>} />
            <Route path="/admin/media"  element={<Protected><MediaLibrary /></Protected>} />
          </Routes>

          <ToastContainer
            theme="dark"
            position="top-right"
            autoClose={4000}
            hideProgressBar={false}
            pauseOnHover
          />
        </BrowserRouter>
      </DroneProvider>
    </AuthProvider>
  )
}