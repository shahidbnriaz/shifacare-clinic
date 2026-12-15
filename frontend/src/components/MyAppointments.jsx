import { cx, dayNum, fmtDay, monthShort } from '../util'

function Row({ a, flash }) {
  const cancelled = a.status === 'CANCELLED'
  return (
    <li className={cx('rounded-2xl border p-3.5 flex gap-3.5 items-center transition', cancelled ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-200', flash && 'flash border-teal-400')}>
      <div className={cx('w-14 shrink-0 rounded-xl text-center py-1.5', cancelled ? 'bg-slate-200 text-slate-500' : 'bg-teal-600 text-white')}>
        <div className="text-[11px] uppercase font-semibold tracking-wide opacity-90">{monthShort(a.date)}</div>
        <div className="text-xl font-bold leading-none">{dayNum(a.date)}</div>
        <div className="text-[11px] opacity-90">{fmtDay(a.date).slice(0, 3)}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className={cx('font-semibold text-slate-900', cancelled && 'line-through')}>{a.doctor_name}</div>
        <div className="text-sm text-slate-500">{a.speciality}</div>
        <div className="text-sm mt-0.5"><b className="text-slate-800">{fmtDay(a.date)}, {a.time}</b>{a.reason && <span className="text-slate-500"> · {a.reason}</span>}</div>
      </div>
      <span className={cx('text-xs font-semibold rounded-full px-2 py-0.5', cancelled ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800')}>{cancelled ? 'Cancelled' : 'Booked'}</span>
    </li>
  )
}

export default function MyAppointments({ appointments, error, flashIds, onRefresh }) {
  const booked = appointments?.filter((a) => a.status === 'BOOKED') || []
  const cancelled = appointments?.filter((a) => a.status === 'CANCELLED') || []
  return (
    <aside className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col min-h-0">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center">
        <div>
          <h2 className="font-semibold text-slate-900">My appointments</h2>
          <p className="text-xs text-slate-500">Updates right after every confirmed change</p>
        </div>
        <button onClick={onRefresh} className="ml-auto text-sm text-teal-700 hover:underline">Refresh</button>
      </div>
      <div className="p-4 overflow-y-auto space-y-3 flex-1">
        {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
        {!appointments && !error && <p className="text-sm text-slate-500">Loading…</p>}
        {appointments && !booked.length && (
          <div className="text-center text-slate-500 py-10">
            <div className="text-3xl mb-2">🗓️</div>
            <p className="font-medium text-slate-700">No upcoming appointments</p>
            <p className="text-sm">Ask the assistant to book one.</p>
          </div>
        )}
        <ul className="space-y-3">{booked.map((a) => <Row key={a.id} a={a} flash={flashIds.includes(a.id)} />)}</ul>
        {cancelled.length > 0 && (
          <>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400 pt-2">Cancelled</div>
            <ul className="space-y-2">{cancelled.map((a) => <Row key={a.id} a={a} flash={flashIds.includes(a.id)} />)}</ul>
          </>
        )}
      </div>
    </aside>
  )
}
