import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { useAuth } from '../context/AuthContext'
import {
  FileText, Plus, Send, CheckCircle, XCircle, Clock,
  Edit2, Trash2, Eye, X, ChevronDown, ChevronUp,
  AlertTriangle, RefreshCw, Shield
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// ─── Constants ────────────────────────────────────────────────────────────────

const INCIDENT_TYPES = [
  { value: 'fire',        label: 'Fire Incident'       },
  { value: 'smoke',       label: 'Smoke Detection'     },
  { value: 'human',       label: 'Human in Hazard Zone'},
  { value: 'multi',       label: 'Multiple Hazards'    },
  { value: 'false_alarm', label: 'False Alarm'         },
  { value: 'other',       label: 'Other'               },
]

const SEVERITY_OPTS = [
  { value: 'low',      label: 'Low',      color: 'text-yellow-400' },
  { value: 'medium',   label: 'Medium',   color: 'text-orange-400' },
  { value: 'high',     label: 'High',     color: 'text-red-400'    },
  { value: 'critical', label: 'Critical', color: 'text-red-300'    },
]

const INJURY_OPTS = ['none', 'minor', 'major']

const STATUS_CONFIG = {
  draft:     { label: 'Draft',     icon: Edit2,         color: 'text-gray-400',   bg: 'bg-gray-700/50 border-gray-600'           },
  submitted: { label: 'Submitted', icon: Clock,         color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/30'        },
  approved:  { label: 'Approved',  icon: CheckCircle,   color: 'text-green-400',  bg: 'bg-green-500/10 border-green-500/30'      },
  rejected:  { label: 'Rejected',  icon: XCircle,       color: 'text-red-400',    bg: 'bg-red-500/10 border-red-500/30'          },
}

const EMPTY_FORM = {
  title:           '',
  incident_type:   'fire',
  location_desc:   '',
  severity:        'medium',
  incident_date:   new Date().toISOString().slice(0, 16),
  description:     '',
  actions_taken:   '',
  equipment_used:  '',
  injuries:        'none',
  property_damage: '',
  outcome:         '',
  recommendations: '',
  mission_id:      '',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmt = ts => ts ? new Date(ts).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hour12: true,
}) : '—'

const fmtDate = ts => ts ? new Date(ts).toLocaleDateString('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
}) : '—'


// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.draft
  const Icon = cfg.icon
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium ${cfg.color} ${cfg.bg}`}>
      <Icon size={11} />
      {cfg.label}
    </span>
  )
}

function SeverityBadge({ severity }) {
  const opt = SEVERITY_OPTS.find(s => s.value === severity) || SEVERITY_OPTS[1]
  return (
    <span className={`text-xs font-medium ${opt.color}`}>
      {opt.label}
    </span>
  )
}

function FormField({ label, required, children, hint }) {
  return (
    <div>
      <label className="text-xs text-gray-400 mb-1.5 block">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
        {hint && <span className="text-gray-600 ml-1.5 font-normal">{hint}</span>}
      </label>
      {children}
    </div>
  )
}

const inputCls = "w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition"
const textareaCls = "w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition resize-none"
const selectCls = "w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-orange-500 transition"


// ─── Write / Edit Form Modal ──────────────────────────────────────────────────

function ReportFormModal({ editReport, onClose, onSaved }) {
  const [form, setForm]       = useState(editReport
    ? {
        ...editReport,
        incident_date:   editReport.incident_date
          ? new Date(editReport.incident_date).toISOString().slice(0, 16)
          : new Date().toISOString().slice(0, 16),
        mission_id: editReport.mission_id || '',
      }
    : { ...EMPTY_FORM }
  )
  const [saving, setSaving]   = useState(false)

  const set = (key, val) => setForm(prev => ({ ...prev, [key]: val }))

  const validate = () => {
    const required = ['title', 'location_desc', 'description', 'actions_taken', 'outcome']
    for (const f of required) {
      if (!form[f]?.trim()) {
        toast.error(`"${f.replace('_', ' ')}" is required`)
        return false
      }
    }
    return true
  }

  const handleSave = async (submitNow = false) => {
    if (!validate()) return
    setSaving(true)
    try {
      const payload = {
        ...form,
        mission_id: form.mission_id ? Number(form.mission_id) : null,
        status:     submitNow ? 'submitted' : 'draft',
      }
      let saved
      if (editReport) {
        const res = await axios.patch(`${API_URL}/api/reports/${editReport.id}`, payload)
        saved = res.data
        if (submitNow) {
          const sub = await axios.post(`${API_URL}/api/reports/${editReport.id}/submit`)
          saved = sub.data
        }
      } else {
        const res = await axios.post(`${API_URL}/api/reports`, payload)
        saved = res.data
      }
      toast.success(submitNow ? 'Report submitted for review!' : 'Report saved as draft!')
      onSaved(saved)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save report')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ background: 'rgba(0,0,0,0.75)' }}
      className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-3xl my-8 shadow-2xl">

        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-orange-400" />
            <h2 className="text-white font-semibold">
              {editReport ? 'Edit Incident Report' : 'New Incident Report'}
            </h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition">
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">

          {/* ── Section 1: Basic Info ── */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Basic Information
            </p>
            <div className="space-y-4">
              <FormField label="Report Title" required>
                <input type="text" value={form.title}
                  onChange={e => set('title', e.target.value)}
                  placeholder="e.g. Fire detected at warehouse sector B"
                  className={inputCls} />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Incident Type" required>
                  <select value={form.incident_type}
                    onChange={e => set('incident_type', e.target.value)}
                    className={selectCls}>
                    {INCIDENT_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Severity Level" required>
                  <select value={form.severity}
                    onChange={e => set('severity', e.target.value)}
                    className={selectCls}>
                    {SEVERITY_OPTS.map(s => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Incident Date & Time" required>
                  <input type="datetime-local" value={form.incident_date}
                    onChange={e => set('incident_date', e.target.value)}
                    className={inputCls} />
                </FormField>
                <FormField label="Mission ID" hint="(optional — link to drone mission)">
                  <input type="number" value={form.mission_id}
                    onChange={e => set('mission_id', e.target.value)}
                    placeholder="e.g. 12"
                    className={inputCls} />
                </FormField>
              </div>

              <FormField label="Location Description" required>
                <input type="text" value={form.location_desc}
                  onChange={e => set('location_desc', e.target.value)}
                  placeholder="e.g. North sector, near water tank, approx GPS 18.52, 73.85"
                  className={inputCls} />
              </FormField>
            </div>
          </div>

          {/* ── Section 2: Incident Details ── */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Incident Details
            </p>
            <div className="space-y-4">
              <FormField label="Description" required
                hint="What happened? When was it detected? How did it spread?">
                <textarea value={form.description}
                  onChange={e => set('description', e.target.value)}
                  placeholder="Describe the incident in detail — timeline, how fire started, spread pattern, area affected..."
                  rows={4} className={textareaCls} />
              </FormField>

              <FormField label="Actions Taken" required
                hint="What did the team do to respond?">
                <textarea value={form.actions_taken}
                  onChange={e => set('actions_taken', e.target.value)}
                  placeholder="Describe response actions — drone deployment, suppression triggered, evacuation, coordination with ground team..."
                  rows={4} className={textareaCls} />
              </FormField>

              <FormField label="Equipment Used" hint="(optional)">
                <textarea value={form.equipment_used}
                  onChange={e => set('equipment_used', e.target.value)}
                  placeholder="Drone model, extinguisher type, communication devices used..."
                  rows={2} className={textareaCls} />
              </FormField>
            </div>
          </div>

          {/* ── Section 3: Impact ── */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Impact Assessment
            </p>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Injuries">
                  <select value={form.injuries}
                    onChange={e => set('injuries', e.target.value)}
                    className={selectCls}>
                    <option value="none">No Injuries</option>
                    <option value="minor">Minor Injuries</option>
                    <option value="major">Major Injuries</option>
                  </select>
                </FormField>
                <FormField label="Property Damage" hint="(optional)">
                  <input type="text" value={form.property_damage}
                    onChange={e => set('property_damage', e.target.value)}
                    placeholder="e.g. Partial roof damage, no structural loss"
                    className={inputCls} />
                </FormField>
              </div>
            </div>
          </div>

          {/* ── Section 4: Outcome ── */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Outcome & Recommendations
            </p>
            <div className="space-y-4">
              <FormField label="Outcome / Conclusion" required
                hint="How was the incident resolved?">
                <textarea value={form.outcome}
                  onChange={e => set('outcome', e.target.value)}
                  placeholder="Final outcome — fire extinguished, area secured, handover to local fire brigade, casualties etc."
                  rows={3} className={textareaCls} />
              </FormField>

              <FormField label="Recommendations" hint="(optional — for future prevention)">
                <textarea value={form.recommendations}
                  onChange={e => set('recommendations', e.target.value)}
                  placeholder="What improvements can prevent this in future? Additional equipment, patrol frequency, system changes..."
                  rows={3} className={textareaCls} />
              </FormField>
            </div>
          </div>
        </div>

        {/* Modal footer */}
        <div className="px-6 py-4 border-t border-gray-800 flex items-center justify-between gap-3 flex-wrap">
          <button onClick={onClose}
            className="px-5 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg transition">
            Cancel
          </button>
          <div className="flex gap-3">
            <button
              onClick={() => handleSave(false)}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm rounded-lg transition">
              <Edit2 size={14} />
              Save Draft
            </button>
            <button
              onClick={() => handleSave(true)}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition">
              <Send size={14} />
              {saving ? 'Submitting...' : 'Submit for Review'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}


// ─── Report Detail View Modal ─────────────────────────────────────────────────

function ReportDetailModal({ report, onClose, onReviewed, isAdmin }) {
  const [reviewAction,  setReviewAction]  = useState('')
  const [reviewComment, setReviewComment] = useState('')
  const [reviewing,     setReviewing]     = useState(false)

  const handleReview = async () => {
    if (!reviewAction) { toast.error('Select approve or reject'); return }
    setReviewing(true)
    try {
      await axios.post(`${API_URL}/api/reports/${report.id}/review`, {
        action:  reviewAction,
        comment: reviewComment || null,
      })
      toast.success(`Report ${reviewAction === 'approve' ? 'approved' : 'rejected'}!`)
      onReviewed()
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Review failed')
    } finally {
      setReviewing(false)
    }
  }

  const Field = ({ label, value }) => value ? (
    <div className="py-2 border-b border-gray-800/60 last:border-0">
      <p className="text-xs text-gray-500 mb-0.5">{label}</p>
      <p className="text-sm text-gray-300 whitespace-pre-wrap">{value}</p>
    </div>
  ) : null

  return (
    <div style={{ background: 'rgba(0,0,0,0.75)' }}
      className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-2xl my-8 shadow-2xl">

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-800">
          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h2 className="text-white font-semibold text-base">{report.title}</h2>
              <StatusBadge status={report.status} />
            </div>
            <p className="text-xs text-gray-500">
              By {report.author_name} (@{report.author_username}) · {fmt(report.created_at)}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white shrink-0">
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">

          {/* Meta row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Type',     value: INCIDENT_TYPES.find(t => t.value === report.incident_type)?.label || report.incident_type },
              { label: 'Severity', value: report.severity?.charAt(0).toUpperCase() + report.severity?.slice(1) },
              { label: 'Date',     value: fmtDate(report.incident_date) },
              { label: 'Mission',  value: report.mission_id ? `#${report.mission_id}` : 'None' },
            ].map(({ label, value }) => (
              <div key={label} className="bg-gray-800 rounded-lg p-3">
                <p className="text-xs text-gray-500 mb-0.5">{label}</p>
                <p className="text-xs text-gray-200 font-medium">{value}</p>
              </div>
            ))}
          </div>

          {/* Report content */}
          <div className="bg-gray-800/40 rounded-xl px-4 py-2">
            <Field label="Location"          value={report.location_desc}   />
            <Field label="Description"       value={report.description}     />
            <Field label="Actions Taken"     value={report.actions_taken}   />
            <Field label="Equipment Used"    value={report.equipment_used}  />
            <Field label="Injuries"          value={report.injuries !== 'none' ? report.injuries : null} />
            <Field label="Property Damage"   value={report.property_damage} />
            <Field label="Outcome"           value={report.outcome}         />
            <Field label="Recommendations"   value={report.recommendations} />
          </div>

          {/* Submitted time */}
          {report.submitted_at && (
            <p className="text-xs text-gray-600">
              Submitted: {fmt(report.submitted_at)}
            </p>
          )}

          {/* Existing review result */}
          {(report.status === 'approved' || report.status === 'rejected') && (
            <div className={`rounded-xl border p-4
              ${report.status === 'approved'
                ? 'bg-green-500/10 border-green-500/30'
                : 'bg-red-500/10 border-red-500/30'}`}>
              <div className="flex items-center gap-2 mb-2">
                {report.status === 'approved'
                  ? <CheckCircle size={15} className="text-green-400" />
                  : <XCircle    size={15} className="text-red-400"   />}
                <p className={`text-sm font-medium ${report.status === 'approved' ? 'text-green-400' : 'text-red-400'}`}>
                  {report.status === 'approved' ? 'Approved' : 'Rejected'} by {report.reviewed_by}
                </p>
                <span className="text-xs text-gray-600 ml-auto">{fmt(report.reviewed_at)}</span>
              </div>
              {report.review_comment && (
                <p className="text-sm text-gray-300 bg-black/20 rounded-lg px-3 py-2 mt-1">
                  "{report.review_comment}"
                </p>
              )}
            </div>
          )}

          {/* Admin review panel — only shown for submitted reports */}
          {isAdmin && report.status === 'submitted' && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Shield size={15} className="text-orange-400" />
                <p className="text-sm font-semibold text-white">Admin Review</p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setReviewAction('approve')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition
                    ${reviewAction === 'approve'
                      ? 'bg-green-500/20 text-green-400 border-green-500/40'
                      : 'bg-gray-700 text-gray-400 border-gray-600 hover:border-green-500/30'}`}>
                  <CheckCircle size={14} /> Approve
                </button>
                <button
                  onClick={() => setReviewAction('reject')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition
                    ${reviewAction === 'reject'
                      ? 'bg-red-500/20 text-red-400 border-red-500/40'
                      : 'bg-gray-700 text-gray-400 border-gray-600 hover:border-red-500/30'}`}>
                  <XCircle size={14} /> Reject
                </button>
              </div>

              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">
                  Review Comment
                  {reviewAction === 'reject' && <span className="text-red-400 ml-1">*</span>}
                </label>
                <textarea
                  value={reviewComment}
                  onChange={e => setReviewComment(e.target.value)}
                  placeholder={reviewAction === 'reject'
                    ? 'Explain why this report is being rejected...'
                    : 'Optional comment for the operator...'
                  }
                  rows={3}
                  className={textareaCls}
                />
              </div>

              <button
                onClick={handleReview}
                disabled={!reviewAction || reviewing || (reviewAction === 'reject' && !reviewComment)}
                className={`w-full py-2.5 text-sm font-medium rounded-lg transition disabled:opacity-50
                  ${reviewAction === 'approve'
                    ? 'bg-green-500 hover:bg-green-600 text-white'
                    : reviewAction === 'reject'
                    ? 'bg-red-500 hover:bg-red-600 text-white'
                    : 'bg-gray-700 text-gray-400'}`}>
                {reviewing ? 'Submitting review...'
                  : reviewAction === 'approve' ? 'Confirm Approve'
                  : reviewAction === 'reject'  ? 'Confirm Reject'
                  : 'Select an action above'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}


// ─── Main Reports Page ────────────────────────────────────────────────────────

export default function Reports() {
  const { isAdmin, user }           = useAuth()
  const [reports,    setReports]    = useState([])
  const [stats,      setStats]      = useState({ total: 0, draft: 0, submitted: 0, approved: 0, rejected: 0 })
  const [loading,    setLoading]    = useState(true)
  const [showForm,   setShowForm]   = useState(false)
  const [editReport, setEditReport] = useState(null)
  const [viewReport, setViewReport] = useState(null)
  const [filter,     setFilter]     = useState('all')

  const fetchReports = useCallback(async () => {
    setLoading(true)
    try {
      const [rRes, sRes] = await Promise.all([
        axios.get(`${API_URL}/api/reports`),
        axios.get(`${API_URL}/api/reports/stats/summary`),
      ])
      setReports(rRes.data)
      setStats(sRes.data)
    } catch (err) {
      console.error('Failed to fetch reports:', err)
      toast.error('Failed to load reports')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchReports() }, [fetchReports])

  const handleDelete = async (report) => {
    if (!window.confirm(`Delete report "${report.title}"?`)) return
    try {
      await axios.delete(`${API_URL}/api/reports/${report.id}`)
      toast.success('Report deleted')
      fetchReports()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Delete failed')
    }
  }

  const handleSubmitDraft = async (report) => {
    try {
      await axios.post(`${API_URL}/api/reports/${report.id}/submit`)
      toast.success('Report submitted for admin review!')
      fetchReports()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Submit failed')
    }
  }

  const filteredReports = reports.filter(r => {
    if (filter === 'all')       return true
    if (filter === 'pending')   return r.status === 'submitted'
    return r.status === filter
  })

  const filterBtns = [
    { key: 'all',       label: 'All',       count: stats.total     },
    { key: 'draft',     label: 'Draft',     count: stats.draft     },
    { key: 'pending',   label: 'Pending',   count: stats.submitted },
    { key: 'approved',  label: 'Approved',  count: stats.approved  },
    { key: 'rejected',  label: 'Rejected',  count: stats.rejected  },
  ]

  return (
    <div className="p-6 space-y-6">

      {/* Modals */}
      {(showForm || editReport) && (
        <ReportFormModal
          editReport = {editReport}
          onClose    = {() => { setShowForm(false); setEditReport(null) }}
          onSaved    = {() => fetchReports()}
        />
      )}
      {viewReport && (
        <ReportDetailModal
          report     = {viewReport}
          isAdmin    = {isAdmin}
          onClose    = {() => setViewReport(null)}
          onReviewed = {fetchReports}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Incident Reports</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            {isAdmin
              ? 'Review and manage all submitted reports'
              : 'Write and submit incident reports for admin review'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchReports}
            className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-sm text-white rounded-lg border border-gray-700 transition">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={() => { setEditReport(null); setShowForm(true) }}
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-xl transition">
            <Plus size={16} /> New Report
          </button>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total',     value: stats.total,     color: 'text-white'       },
          { label: 'Draft',     value: stats.draft,     color: 'text-gray-400'    },
          { label: 'Submitted', value: stats.submitted, color: 'text-blue-400'    },
          { label: 'Approved',  value: stats.approved,  color: 'text-green-400'   },
          { label: 'Rejected',  value: stats.rejected,  color: 'text-red-400'     },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs mb-1">{label}</p>
            <p className={`text-3xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Admin pending alert */}
      {isAdmin && stats.submitted > 0 && (
        <div className="flex items-center gap-3 bg-blue-500/10 border border-blue-500/30 rounded-xl px-4 py-3">
          <AlertTriangle size={16} className="text-blue-400 shrink-0" />
          <p className="text-sm text-blue-300">
            <span className="font-semibold">{stats.submitted} report{stats.submitted !== 1 ? 's' : ''}</span>
            {' '}awaiting your review
          </p>
          <button onClick={() => setFilter('pending')}
            className="ml-auto text-xs text-blue-400 hover:text-blue-300 underline">
            View pending
          </button>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {filterBtns.map(({ key, label, count }) => (
          <button key={key} onClick={() => setFilter(key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition
              ${filter === key
                ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                : 'bg-gray-900 text-gray-400 border-gray-800 hover:border-gray-600'}`}>
            {label}
            <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold
              ${filter === key ? 'bg-orange-500/30' : 'bg-gray-700'}`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* Reports list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Loading reports...</p>
          </div>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="text-center py-16 bg-gray-900 border border-gray-800 rounded-xl">
          <FileText size={40} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500 text-sm mb-3">
            {filter === 'all'
              ? 'No reports yet'
              : `No ${filter} reports`}
          </p>
          {filter === 'all' && !isAdmin && (
            <button
              onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm rounded-lg transition">
              Write your first report
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredReports.map(report => (
            <div key={report.id}
              className="bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-xl transition">

              <div className="flex items-start gap-3 px-4 py-3">
                {/* Left: icon */}
                <div className="w-9 h-9 bg-gray-800 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                  <FileText size={16} className="text-gray-400" />
                </div>

                {/* Middle: info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2 flex-wrap mb-1">
                    <p className="text-white font-medium text-sm">{report.title}</p>
                    <StatusBadge status={report.status} />
                  </div>
                  <div className="flex items-center gap-3 flex-wrap text-xs text-gray-500">
                    <span>{INCIDENT_TYPES.find(t => t.value === report.incident_type)?.label || report.incident_type}</span>
                    <span>·</span>
                    <SeverityBadge severity={report.severity} />
                    <span>·</span>
                    <span>{fmtDate(report.incident_date)}</span>
                    {isAdmin && (
                      <>
                        <span>·</span>
                        <span className="text-gray-400">By {report.author_name}</span>
                      </>
                    )}
                    {report.mission_id && (
                      <>
                        <span>·</span>
                        <span className="text-orange-400">Mission #{report.mission_id}</span>
                      </>
                    )}
                  </div>
                  {report.review_comment && (report.status === 'approved' || report.status === 'rejected') && (
                    <p className="text-xs text-gray-500 mt-1 italic">
                      Admin: "{report.review_comment.slice(0, 80)}{report.review_comment.length > 80 ? '...' : ''}"
                    </p>
                  )}
                </div>

                {/* Right: actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* View */}
                  <button
                    onClick={() => setViewReport(report)}
                    className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition"
                    title="View report">
                    <Eye size={14} />
                  </button>

                  {/* Edit — only for own draft reports */}
                  {report.status === 'draft' && report.author_id === (isAdmin ? report.author_id : undefined || true) && !isAdmin && (
                    <button
                      onClick={() => { setEditReport(report); setShowForm(false) }}
                      className="p-2 rounded-lg bg-gray-700 text-gray-300 border border-gray-600 hover:bg-gray-600 transition"
                      title="Edit report">
                      <Edit2 size={14} />
                    </button>
                  )}

                  {/* Submit draft */}
                  {report.status === 'draft' && !isAdmin && (
                    <button
                      onClick={() => handleSubmitDraft(report)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/10 text-orange-400 border border-orange-500/20 hover:bg-orange-500/20 text-xs rounded-lg transition"
                      title="Submit for review">
                      <Send size={12} /> Submit
                    </button>
                  )}

                  {/* Admin review button */}
                  {isAdmin && report.status === 'submitted' && (
                    <button
                      onClick={() => setViewReport(report)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 text-xs rounded-lg transition">
                      <Shield size={12} /> Review
                    </button>
                  )}

                  {/* Delete — own drafts or admin */}
                  {(report.status === 'draft' && !isAdmin) || isAdmin ? (
                    <button
                      onClick={() => handleDelete(report)}
                      className="p-2 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition"
                      title="Delete report">
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}