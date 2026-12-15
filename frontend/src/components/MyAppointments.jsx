import { cx, dayNum, doctorTheme, fmtDay, monthShort } from '../util'

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function NextCard({ a, flash, onAsk }) {
  const th = doctorTheme(a.doctor_id)
  return (
    <div className={cx('rounded-2xl bg-gradient-to-br from-teal-600 to-teal-800 text-white p-4 shadow-md shadow-teal-900/10', flash && 'flash')}>
      <div className="text-xs uppercase tracking-wider text-teal-100 font-semibold">Your next appointment</div>
      <div className="mt-2 flex items-center gap-3">
        <div className="w-16 shrink-0 rounded-xl bg-white text-teal-800 text-center py-1.5">
          <div className="text-[11px] uppercase font-bold">{monthShort(a.date)}</div>
          <div className="text-2xl font-extrabold leading-none">{dayNum(a.date)}</div>
          <div className="text-[11px] font-semibold">{fmtDay(a.date).slice(0, 3)}</div>
        </div>
        <div className="min-w-0">
          <div className="text-2xl font-bold leading-tight">{a.time}</div>
          <div className="font-semibold truncate">{th.icon} {a.doctor_name}</div>
          <div className="text-sm text-teal-100 truncate">{a.speciality}{a.reason ? ` · ${a.reason}` : ''}</div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button onClick={() => onAsk(`I want to move my appointment with ${a.doctor_name} on ${fmtDay(a.date)} ${a.time}`)} className="flex-1 rounded-lg bg-white/15 hover:bg-white/25 text-sm font-medium py-1.5">Reschedule</button>
        <button onClick={() => onAsk(`Please cancel my appointment with ${a.doctor_name} on ${fmtDay(a.date)} ${a.time}`)} className="flex-1 rounded-lg bg-white/15 hover:bg-white/25 text-sm font-medium py-1.5">Cancel</button>
      </div>
    </div>
  )
}

function Row({ a, flash }) {
  const cancelled = a.status === 'CANCELLED'
  const th = doctorTheme(a.doctor_id)
  return (
    <li className={cx('rounded-xl border p-3 flex gap-3 items-center transition', cancelled ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-200', flash && 'flash border-teal-400')}>
      <div className={cx('w-12 shrink-0 rounded-lg text-center py-1 border', cancelled ? 'bg-slate-100 text-slate-500 border-slate-200' : th.soft)}>
        <div className="text-[10px] uppercase font-bold">{monthShort(a.date)}</div>
        <div className="text-lg font-bold leading-none">{dayNum(a.date)}</div>
        <div className="text-[10px] font-semibold">{fmtDay(a.date).slice(0, 3)}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className={cx('font-semibold text-slate-900 text-sm', cancelled && 'line-through')}>{a.doctor_name}</div>
        <div className="text-xs text-slate-500">{a.speciality}</div>
        <div className="text-sm font-semibold text-slate-800">{a.time}</div>
      </div>
      <span className={cx('text-[11px] font-semibold rounded-full px-2 py-0.5', cancelled ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800')}>{cancelled ? 'Cancelled' : 'Booked'}</span>
    </li>
  )
}

function Doctors({ doctors, onAsk }) {
  if (!doctors.length) return null
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Our doctors</div>
      <ul className="space-y-2">
        {doctors.map((d) => {
          const th = doctorTheme(d.id)
          return (
            <li key={d.id} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex items-center gap-2.5">
                <span className={cx('w-9 h-9 rounded-full grid place-items-center text-base ring-4', th.soft, th.ring)}>{th.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900">{d.name}</div>
                  <div className="text-xs text-slate-500">{d.speciality}</div>
                </div>
                <button onClick={() => onAsk(`What times are free with ${d.name} this week?`)}
                  className={cx('text-xs font-semibold rounded-full border px-2.5 py-1 hover:shadow-sm', th.soft)}>Check slots</button>
              </div>
              <div className="mt-2 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className={cx('text-[10px] font-semibold rounded px-1.5 py-0.5', d.days.includes(i) ? th.solid : 'bg-slate-100 text-slate-400')}>{SHORT_DAYS[i]}</span>
                ))}
                <span className="ml-auto text-xs text-slate-600 font-medium">{d.start_time}–{d.end_time}</span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function MyAppointments({ appointments, doctors, error, flashIds, onRefresh, onAsk }) {
  const booked = appointments?.filter((a) => a.status === 'BOOKED') || []
  const cancelled = appointments?.filter((a) => a.status === 'CANCELLED') || []
  const [next, ...rest] = booked
  return (
    <aside className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col min-h-0">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center">
        <div>
          <h2 className="font-semibold text-slate-900">My appointments</h2>
          <p className="text-xs text-slate-500">Updates the moment you confirm a change</p>
        </div>
        <button onClick={onRefresh} className="ml-auto text-sm text-teal-700 hover:underline">Refresh</button>
      </div>
      <div className="p-4 overflow-y-auto space-y-4 flex-1 bg-slate-50/40">
        {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
        {!appointments && !error && (
          <div className="space-y-2 animate-pulse"><div className="h-36 rounded-2xl bg-slate-100" /><div className="h-16 rounded-xl bg-slate-100" /></div>
        )}
        {appointments && !next && (
          <div className="text-center rounded-2xl border border-dashed border-slate-300 bg-white py-8 px-4">
            <div className="text-3xl mb-2">🗓️</div>
            <p className="font-semibold text-slate-800">No upcoming appointments</p>
            <p className="text-sm text-slate-500 mb-3">Tell the assistant what you need, or try:</p>
            <button onClick={() => onAsk('Book me with Dr. Nadia tomorrow at 11')} className="text-sm font-medium rounded-full bg-teal-600 text-white px-4 py-1.5 hover:bg-teal-700">Book Dr. Nadia tomorrow at 11</button>
          </div>
        )}
        {next && <NextCard a={next} flash={flashIds.includes(next.id)} onAsk={onAsk} />}
        {rest.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Also booked</div>
            <ul className="space-y-2">{rest.map((a) => <Row key={a.id} a={a} flash={flashIds.includes(a.id)} />)}</ul>
          </div>
        )}
        {cancelled.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Cancelled</div>
            <ul className="space-y-2">{cancelled.map((a) => <Row key={a.id} a={a} flash={flashIds.includes(a.id)} />)}</ul>
          </div>
        )}
        <Doctors doctors={doctors} onAsk={onAsk} />
      </div>
    </aside>
  )
}
