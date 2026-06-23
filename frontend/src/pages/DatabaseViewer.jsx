import { useState, useEffect } from 'react'
import axios from 'axios'
import { Database, RefreshCw, ChevronLeft, ChevronRight, Activity } from 'lucide-react'
import RoleGuard from '../components/RoleGuard'

const TABLE_COLORS = {
  users:             'text-orange-400 bg-orange-500/10 border-orange-500/20',
  missions:          'text-blue-400 bg-blue-500/10 border-blue-500/20',
  detections:        'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
  alerts:            'text-red-400 bg-red-500/10 border-red-500/20',
  suppression_events:'text-purple-400 bg-purple-500/10 border-purple-500/20',
  action_logs:       'text-green-400 bg-green-500/10 border-green-500/20',
}

const ACTION_COLORS = {
  login:                    'text-green-400',
  logout:                   'text-gray-400',
  manual_suppression:       'text-red-400',
  resolve_alert:            'text-blue-400',
  create_user:              'text-orange-400',
  update_user:              'text-yellow-400',
  delete_user:              'text-red-400',
  first_admin_created:      'text-orange-400',
  update_suppression_outcome: 'text-purple-400',
}

export default function DatabaseViewer() {
  const [tables,      setTables]      = useState({})
  const [activeTable, setActiveTable] = useState('action_logs')
  const [tableData,   setTableData]   = useState(null)
  const [loading,     setLoading]     = useState(false)
  const [logs,        setLogs]        = useState([])
  const [page,        setPage]        = useState(0)
  const PAGE_SIZE = 20

  const fetchTables = async () => {
    try {
      const res = await axios.get('http://localhost:8000/api/db/tables')
      setTables(res.data)
    } catch (e) { console.error(e) }
  }

  const fetchTableData = async (tableName, pageNum = 0) => {
    setLoading(true)
    try {
      if (tableName === 'action_logs') {
        const res = await axios.get(`http://localhost:8000/api/db/logs?limit=100`)
        setLogs(res.data)
        setTableData(null)
      } else {
        const res = await axios.get(
          `http://localhost:8000/api/db/table/${tableName}?limit=${PAGE_SIZE}&offset=${pageNum * PAGE_SIZE}`
        )
        setTableData(res.data)
        setLogs([])
      }
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => {
    fetchTables()
    fetchTableData('action_logs')
  }, [])

  const handleTableClick = (name) => {
    setActiveTable(name)
    setPage(0)
    fetchTableData(name, 0)
  }

  const handleRefresh = () => {
    fetchTables()
    fetchTableData(activeTable, page)
  }

  return (
    <RoleGuard role="admin" fallback={
      <div className="p-6 flex items-center justify-center h-64">
        <div className="text-center">
          <Database size={40} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500">Admin access required</p>
        </div>
      </div>
    }>
      <div className="p-6 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Database Viewer</h1>
            <p className="text-gray-400 text-sm mt-1">Read-only — Admin access</p>
          </div>
          <button onClick={handleRefresh}
            className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-sm text-white rounded-lg border border-gray-700 transition">
            <RefreshCw size={14} />Refresh
          </button>
        </div>

        <div className="flex gap-6">

          {/* Table list */}
          <div className="w-48 shrink-0 space-y-2">
            <p className="text-xs text-gray-500 px-1 mb-3">TABLES</p>
            {Object.entries(tables).map(([name, count]) => (
              <button key={name} onClick={() => handleTableClick(name)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-medium transition
                  ${activeTable === name
                    ? TABLE_COLORS[name] || 'text-white bg-gray-700 border-gray-600'
                    : 'text-gray-400 bg-gray-900 border-gray-800 hover:border-gray-600'
                  }`}>
                <span>{name}</span>
                <span className="text-gray-500">{count}</span>
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">

            {/* Action Logs view */}
            {activeTable === 'action_logs' && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800">
                  <Activity size={14} className="text-green-400" />
                  <h2 className="text-sm font-semibold text-white">Action Logs</h2>
                  <span className="text-xs text-gray-500 ml-auto">{logs.length} entries</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-gray-800">
                        {['Time', 'User', 'Role', 'Action', 'Details', 'IP'].map(h => (
                          <th key={h} className="text-left px-3 py-2 text-gray-500 font-medium whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr><td colSpan={6} className="text-center py-8 text-gray-500">Loading...</td></tr>
                      ) : logs.map((log, i) => (
                        <tr key={log.id} className={`border-b border-gray-800/50 ${i % 2 === 0 ? '' : 'bg-gray-800/20'}`}>
                          <td className="px-3 py-2 text-gray-400 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString('en-IN', {
                              timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
                              hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
                            })}
                          </td>
                          <td className="px-3 py-2 text-white font-medium">{log.username}</td>
                          <td className="px-3 py-2">
                            <span className={`px-1.5 py-0.5 rounded text-xs ${log.role === 'admin' ? 'text-orange-400' : 'text-blue-400'}`}>
                              {log.role}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <span className={`font-medium ${ACTION_COLORS[log.action] || 'text-gray-300'}`}>
                              {log.action.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-400 max-w-xs truncate">
                            {log.details ? JSON.stringify(log.details) : '—'}
                          </td>
                          <td className="px-3 py-2 text-gray-500">{log.ip_address || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Generic table view */}
            {activeTable !== 'action_logs' && tableData && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-800">
                  <Database size={14} className={TABLE_COLORS[activeTable]?.split(' ')[0] || 'text-gray-400'} />
                  <h2 className="text-sm font-semibold text-white capitalize">{activeTable}</h2>
                  <span className="text-xs text-gray-500 ml-auto">
                    {tableData.total} total rows
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-gray-800">
                        {tableData.columns.map(col => (
                          <th key={col.name}
                            className="text-left px-3 py-2 text-gray-500 font-medium whitespace-nowrap">
                            {col.name}
                            <span className="text-gray-700 ml-1 font-normal">{col.type}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr><td colSpan={tableData.columns.length} className="text-center py-8 text-gray-500">Loading...</td></tr>
                      ) : tableData.rows.map((row, i) => (
                        <tr key={i} className={`border-b border-gray-800/50 ${i % 2 === 0 ? '' : 'bg-gray-800/20'}`}>
                          {tableData.columns.map(col => (
                            <td key={col.name} className="px-3 py-2 text-gray-300 max-w-xs">
                              <span className={`block truncate ${
                                col.name === 'hashed_password' ? 'text-gray-600 italic' :
                                col.name === 'role' && row[col.name] === 'admin' ? 'text-orange-400' :
                                col.name === 'role' ? 'text-blue-400' :
                                col.name === 'is_active' || col.name === 'success' ?
                                  row[col.name] === 'True' ? 'text-green-400' : 'text-red-400' :
                                col.name === 'priority' && row[col.name] === 'critical' ? 'text-red-400' :
                                col.name === 'priority' && row[col.name] === 'warning' ? 'text-yellow-400' :
                                'text-gray-300'
                              }`}>
                                {col.name === 'hashed_password' ? '••••••••' : (row[col.name] ?? '—')}
                              </span>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {tableData.total > PAGE_SIZE && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800">
                    <span className="text-xs text-gray-500">
                      Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, tableData.total)} of {tableData.total}
                    </span>
                    <div className="flex gap-2">
                      <button disabled={page === 0}
                        onClick={() => { setPage(page - 1); fetchTableData(activeTable, page - 1) }}
                        className="p-1.5 rounded-lg bg-gray-800 text-gray-400 hover:text-white disabled:opacity-30 transition">
                        <ChevronLeft size={14} />
                      </button>
                      <button disabled={(page + 1) * PAGE_SIZE >= tableData.total}
                        onClick={() => { setPage(page + 1); fetchTableData(activeTable, page + 1) }}
                        className="p-1.5 rounded-lg bg-gray-800 text-gray-400 hover:text-white disabled:opacity-30 transition">
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </RoleGuard>
  )
}