import { useState } from 'react'
import { api } from '../api'
import { cx, doctorTheme } from '../util'
import Logo from './Logo'

const PATIENTS = [
  ['Bilal Hassan', 'bilal', 'Dr. Nadia · Thu 17 Dec 11:00'],
  ['Usama Tariq', 'usama', 'Dr. Kashif · Wed 16 Dec 16:00'],
  ['Rabia Anwar', 'rabia', 'Dr. Amna · Thu 17 Dec 11:00'],
  ['Hira Siddiqui', 'hira', 'No appointments yet'],
]
const STAFF = [
  ['Reception (admin)', 'reception', 'All appointments · reset'],
  ['Dr. Nadia Rehman', 'nadia', 'Doctor schedule'],
  ['Dr. Kashif Mir', 'kashif', 'Doctor schedule'],
  ['Dr. Amna Farooq', 'amna', 'Doctor schedule'],
]
const DOCTORS = [
  [1, 'Dr. Nadia Rehman', 'General Physician', 'Mon – Fri', '10:00 – 13:00'],
  [2, 'Dr. Kashif Mir', 'Dentist', 'Mon, Wed, Fri', '15:00 – 18:00'],
  [3, 'Dr. Amna Farooq', 'Paediatrician', 'Tue, Thu', '11:00 – 14:00'],
]
const FEATURES = [
  ['💬', 'Just type what you need', 'English or Roman Urdu: "parson busy hoon, Friday kar do"'],
  ['🗓️', 'Real schedule, real slots', 'Every answer is checked against the clinic database'],
  ['✅', 'Nothing changes without you', 'You confirm every booking, move or cancellation'],
]

export default function Login({ config, onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const login = async (e, em = email, pw = password) => {
    e?.preventDefault()
    setBusy(em || 'form'); setError('')
    try {
      const d = await api('/auth/login', { method: 'POST', body: { email: em, password: pw } })
      onLogin(d.token, d.user)
    } catch (err) { setError(err.message) } finally { setBusy('') }
  }
  const quick = (slug) => { const em = `${slug}@shifacare.example`; setEmail(em); setPassword('Demo123!'); login(null, em, 'Demo123!') }

  const Account = ([name, slug, hint]) => (
    <button key={slug} type="button" disabled={!!busy} onClick={() => quick(slug)}
      className="group text-left rounded-xl border border-slate-200 bg-white hover:border-teal-400 hover:shadow-sm px-3 py-2 transition disabled:opacity-60">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900">{name}</span>
        <span className="text-teal-600 opacity-0 group-hover:opacity-100 transition text-sm">{busy === `${slug}@shifacare.example` ? '…' : '→'}</span>
      </div>
      <div className="text-xs text-slate-500 truncate">{slug}@shifacare.example</div>
      <div className="text-xs text-teal-700 mt-0.5 truncate">{hint}</div>
    </button>
  )

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-white">
      {/* Brand panel */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white px-6 sm:px-12 py-10 flex flex-col">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="absolute bottom-0 -left-20 w-80 h-80 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="bg-white rounded-xl p-1"><Logo size={36} /></div>
          <div>
            <div className="font-bold text-lg leading-tight">ShifaCare Family Clinic</div>
            <div className="text-teal-100 text-sm">Islamabad</div>
          </div>
        </div>

        <div className="relative mt-10 lg:mt-16 max-w-xl">
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight">Book your doctor<br />by simply chatting.</h1>
          <p className="mt-3 text-teal-50/90 text-lg">Our AI assistant books, moves and cancels appointments. It checks the real schedule and always asks before changing anything.</p>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(([icon, title, text]) => (
              <li key={title} className="flex gap-3">
                <span className="w-10 h-10 shrink-0 rounded-xl bg-white/10 grid place-items-center text-lg">{icon}</span>
                <div><div className="font-semibold">{title}</div><div className="text-sm text-teal-100/80">{text}</div></div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-10 lg:mt-auto pt-8">
          <div className="text-xs uppercase tracking-wider text-teal-200/80 font-semibold mb-3">Our doctors</div>
          <div className="grid sm:grid-cols-3 gap-2">
            {DOCTORS.map(([id, name, spec, days, hours]) => (
              <div key={id} className="rounded-xl bg-white/10 backdrop-blur px-3 py-2.5 border border-white/10">
                <div className="flex items-center gap-1.5"><span className={cx('w-2 h-2 rounded-full', doctorTheme(id).dot)} /><span className="text-sm font-semibold">{name}</span></div>
                <div className="text-xs text-teal-100/80">{spec}</div>
                <div className="text-xs mt-1 text-white/90">{days} · {hours}</div>
              </div>
            ))}
          </div>
          {config && <p className="mt-4 text-xs text-teal-100/70">Clinic date: {config.todayLabel}, {config.nowTime} ({config.timezone}) · Closed Saturday &amp; Sunday</p>}
        </div>
      </section>

      {/* Sign-in panel */}
      <section className="flex items-center justify-center px-5 sm:px-10 py-10 bg-slate-50">
        <div className="w-full max-w-md">
          <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
          <p className="text-slate-500 mt-1">Log in to chat with the clinic assistant.</p>
          <form onSubmit={login} className="mt-6 space-y-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Email</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" required
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500" placeholder="you@shifacare.example" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" required
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500" />
            </label>
            {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
            <button disabled={!!busy} className="w-full rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold py-2.5 shadow-sm shadow-teal-900/20">
              {busy === 'form' ? 'Logging in…' : 'Log in'}
            </button>
          </form>

          <div className="mt-6">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Demo accounts</h3>
              <span className="text-xs text-slate-500">Password <code className="bg-slate-200/70 px-1.5 py-0.5 rounded">Demo123!</code> · click to log in</span>
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mt-3 mb-1.5">Patients</div>
            <div className="grid grid-cols-2 gap-2">{PATIENTS.map(Account)}</div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mt-3 mb-1.5">Staff</div>
            <div className="grid grid-cols-2 gap-2">{STAFF.map(Account)}</div>
          </div>
        </div>
      </section>
    </div>
  )
}
