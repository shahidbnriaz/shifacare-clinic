import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { addDays, cx, doctorTheme, fmtDate, fmtStamp } from '../util'

const ACTION_STYLE = { BOOKED: 'bg-emerald-100 text-emerald-800', RESCHEDULED: 'bg-sky-100 text-sky-800', CANCELLED: 'bg-rose-100 text-rose-800' }

function Stat({ label, value, tone, icon, bg }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center gap-3 shadow-sm">
      <span className={cx('w-11 h-11 rounded-xl grid place-items-center text-xl', bg)}>{icon}</span>
      <div>
        <div className={cx('text-2xl font-bold leading-none', tone)}>{value}</div>
        <div className="text-xs text-slate-500 mt-1">{label}</div>
      </div>
    </div>
  )
}

function AppointmentsTable({ rows }) {
  const [open, setOpen] = useState(null)
  if (!rows.length) return <p className="p-8 text-center text-slate-500">No appointments match these filters.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-500 text-left">
          <tr>{['Patient', 'Doctor', 'Date', 'Time', 'Status', 'Last change'].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((a) => {
            const last = a.history.at(-1)
            return (
              <tr key={a.id} className={cx('align-top hover:bg-slate-50/70', a.status === 'CANCELLED' && 'text-slate-400')}>
                <td className="px-4 py-3"><div className="flex items-center gap-2.5"><span className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 grid place-items-center text-[11px] font-bold shrink-0">{a.patient_name.split(' ').map((p) => p[0]).join('')}</span><div><div className="font-medium text-slate-900">{a.patient_name}</div>{a.reason && <div className="text-xs text-slate-500">{a.reason}</div>}</div></div></td>
                <td className="px-4 py-3"><div className="flex items-center gap-2"><span className={cx('w-2.5 h-2.5 rounded-full shrink-0', doctorTheme(a.doctor_id).dot)} /><span className="font-medium text-slate-800">{a.doctor_name}</span></div><div className="text-xs text-slate-500 pl-[18px]">{a.speciality}</div></td>
                <td className="px-4 py-3 whitespace-nowrap font-medium">{fmtDate(a.date)}</td>
                <td className="px-4 py-3 font-semibold">{a.time}</td>
                <td className="px-4 py-3"><span className={cx('text-xs font-semibold rounded-full px-2 py-0.5', a.status === 'BOOKED' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600')}>{a.status}</span></td>
                <td className="px-4 py-3 min-w-[260px]">
                  {last && <div className="text-slate-700">{last.text}</div>}
                  {a.history.length > 1 && (
                    <button onClick={() => setOpen(open === a.id ? null : a.id)} className="text-xs text-teal-700 hover:underline mt-0.5">
                      {open === a.id ? 'Hide' : `Show full history (${a.history.length})`}
                    </button>
                  )}
                  {open === a.id && (
                    <ol className="mt-2 space-y-1 border-l-2 border-teal-200 pl-3">
                      {a.history.map((h) => <li key={h.id} className="text-xs text-slate-600"><span className="text-slate-400">{fmtStamp(h.at)} · </span>{h.text}</li>)}
                    </ol>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Schedule({ date, setDate, today }) {
  const [data, setData] = useState(null)
  useEffect(() => {
    let alive = true
    const load = () => api(`/schedule?date=${date}`).then((d) => alive && setData(d)).catch(() => {})
    load(); const t = setInterval(load, 5000)
    return () => { alive = false; clearInterval(t) }
  }, [date])
  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => setDate(addDays(date, -1))} className="rounded-lg border border-slate-300 px-2.5 py-1 hover:bg-slate-50">‹</button>
        <div className="font-semibold text-slate-900 min-w-[220px] text-center">{data?.label || fmtDate(date)}</div>
        <button onClick={() => setDate(addDays(date, 1))} className="rounded-lg border border-slate-300 px-2.5 py-1 hover:bg-slate-50">›</button>
        <button onClick={() => setDate(today)} className="text-sm text-teal-700 hover:underline ml-2">Today</button>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="ml-auto rounded-lg border border-slate-300 px-2 py-1 text-sm" />
      </div>
      {data?.closed ? (
        <div className="text-center py-12 text-slate-500"><div className="text-3xl mb-2">🚪</div>Clinic closed on weekends.</div>
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          {data?.doctors.map((d) => (
            <div key={d.id} className="rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <div className="font-semibold text-slate-900 flex items-center gap-2"><span className={cx('w-2.5 h-2.5 rounded-full', doctorTheme(d.id).dot)} />{d.name}</div>
                <div className="text-xs text-slate-500">{d.speciality}</div>
              </div>
              {!d.working ? <p className="p-4 text-sm text-slate-500">Not working this day.<br /><span className="text-xs">{d.hours}</span></p> : (
                <ul className="p-2 space-y-1">
                  {d.slots.map((s) => (
                    <li key={s.time} className={cx('flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm', s.patient ? doctorTheme(d.id).solid : s.past ? 'bg-slate-50 text-slate-400' : 'bg-emerald-50 text-emerald-800')}>
                      <span className="font-mono font-semibold w-12">{s.time}</span>
                      <span className="truncate">{s.patient || (s.past ? 'Past' : 'Free')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Activity({ changes }) {
  if (!changes.length) return <p className="p-8 text-center text-slate-500">No changes yet.</p>
  return (
    <ul className="divide-y divide-slate-100">
      {changes.map((c) => (
        <li key={c.id} className="px-4 py-3 flex items-start gap-3">
          <span className={cx('text-[11px] font-semibold rounded-full px-2 py-0.5 mt-0.5', ACTION_STYLE[c.action])}>{c.action}</span>
          <div className="flex-1 text-sm"><b className="text-slate-900">{c.patient}</b> with {c.doctor}: <span className="text-slate-700">{c.text}</span></div>
          <span className="text-xs text-slate-400 whitespace-nowrap">{fmtStamp(c.at)}</span>
        </li>
      ))}
    </ul>
  )
}

export default function ReceptionView({ user, config }) {
  const isReception = user.role === 'reception'
  const [tab, setTab] = useState('appointments')
  const [rows, setRows] = useState([])
  const [changes, setChanges] = useState([])
  const [doctors, setDoctors] = useState([])
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [schedDate, setSchedDate] = useState(config?.today || '2026-12-15')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resetting, setResetting] = useState(false)

  const load = useCallback(async () => {
    const q = new URLSearchParams()
    if (doctorId) q.set('doctor_id', doctorId)
    if (date) q.set('date', date)
    if (status) q.set('status', status)
    try {
      const [a, c] = await Promise.all([api(`/appointments?${q}`), api('/changes')])
      setRows(a); setChanges(c); setError('')
    } catch (e) { setError(e.message) }
  }, [doctorId, date, status])

  useEffect(() => { api('/doctors').then(setDoctors).catch(() => {}) }, [])
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t) }, [load])

  const reset = async () => {
    if (!window.confirm('Reset demo data?\n\nThis deletes ALL appointments, chats and history and restores the 3 seed appointments.')) return
    setResetting(true); setNotice(''); setError('')
    try {
      const r = await api('/admin/reset', { method: 'POST' })
      setNotice(r.message); setDoctorId(''); setDate(''); setStatus('')
      await load()
    } catch (e) { setError(e.message) } finally { setResetting(false) }
  }

  const booked = rows.filter((r) => r.status === 'BOOKED')
  const todayCount = booked.filter((r) => r.date === config?.today).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{isReception ? 'Reception dashboard' : `${user.name} — my schedule`}</h1>
          <p className="text-sm text-slate-500">{isReception ? 'Every appointment and every change, updated live.' : 'Your appointments, updated live.'}</p>
        </div>
        {isReception && (
          <button onClick={reset} disabled={resetting} className="ml-auto rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold px-4 py-2 flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
            {resetting ? 'Resetting…' : 'Reset demo data'}
          </button>
        )}
      </div>
      {notice && <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">✅ {notice}</div>}
      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat icon="📅" bg="bg-teal-50" label="Booked appointments" value={booked.length} tone="text-teal-700" />
        <Stat icon="✖️" bg="bg-slate-100" label="Cancelled" value={rows.length - booked.length} tone="text-slate-600" />
        <Stat icon="⏰" bg="bg-amber-50" label={`Today · ${config?.todayLabel || ''}`} value={todayCount} tone="text-slate-900" />
        <Stat icon="📝" bg="bg-sky-50" label="Changes logged" value={changes.length} tone="text-sky-700" />
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-4 pt-3 border-b border-slate-100">
          {[['appointments', 'All appointments'], ['schedule', 'Day schedule'], ['activity', 'Change history']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={cx('px-3 py-2 text-sm font-medium border-b-2 -mb-px', tab === k ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500 hover:text-slate-800')}>{l}</button>
          ))}
        </div>
        {tab === 'appointments' && (
          <>
            <div className="flex flex-wrap gap-2 p-4 bg-slate-50/50 border-b border-slate-100">
              {isReception && (
                <div className="flex flex-wrap gap-1.5 mr-2">
                  <button onClick={() => setDoctorId('')} className={cx('rounded-full border px-3 py-1.5 text-sm font-medium', !doctorId ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50')}>All doctors</button>
                  {doctors.map((d) => (
                    <button key={d.id} onClick={() => setDoctorId(String(d.id))}
                      className={cx('rounded-full border px-3 py-1.5 text-sm font-medium flex items-center gap-1.5', String(d.id) === doctorId ? doctorTheme(d.id).solid + ' border-transparent' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50')}>
                      <span className={cx('w-2 h-2 rounded-full', String(d.id) === doctorId ? 'bg-white' : doctorTheme(d.id).dot)} />{d.name}
                    </button>
                  ))}
                </div>
              )}
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="">Any status</option><option value="BOOKED">Booked</option><option value="CANCELLED">Cancelled</option>
              </select>
              {(doctorId || date || status) && <button onClick={() => { setDoctorId(''); setDate(''); setStatus('') }} className="text-sm text-teal-700 hover:underline px-2">Clear filters</button>}
            </div>
            <AppointmentsTable rows={rows} />
          </>
        )}
        {tab === 'schedule' && <Schedule date={schedDate} setDate={setSchedDate} today={config?.today} />}
        {tab === 'activity' && <Activity changes={changes} />}
      </div>
    </div>
  )
}
