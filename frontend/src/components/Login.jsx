import { useState } from 'react'
import { api } from '../api'
import Logo from './Logo'

const DEMO = [
  { group: 'Patients', items: [
    ['Bilal Hassan', 'bilal@shifacare.example', 'Dr. Nadia · Thu 17 Dec 11:00'],
    ['Usama Tariq', 'usama@shifacare.example', 'Dr. Kashif · Wed 16 Dec 16:00'],
    ['Rabia Anwar', 'rabia@shifacare.example', 'Dr. Amna · Thu 17 Dec 11:00'],
    ['Hira Siddiqui', 'hira@shifacare.example', 'No appointments yet'],
  ] },
  { group: 'Staff', items: [
    ['Reception (admin)', 'reception@shifacare.example', 'All appointments + reset'],
    ['Dr. Nadia Rehman', 'nadia@shifacare.example', 'Doctor schedule'],
    ['Dr. Kashif Mir', 'kashif@shifacare.example', 'Doctor schedule'],
    ['Dr. Amna Farooq', 'amna@shifacare.example', 'Doctor schedule'],
  ] },
]

export default function Login({ config, onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const login = async (e, em = email, pw = password) => {
    e?.preventDefault()
    setBusy(true); setError('')
    try {
      const d = await api('/auth/login', { method: 'POST', body: { email: em, password: pw } })
      onLogin(d.token, d.user)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-white to-sky-50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white rounded-3xl shadow-xl shadow-teal-900/5 border border-slate-200 p-8 flex flex-col">
          <div className="flex items-center gap-3 mb-8">
            <Logo size={44} />
            <div>
              <h1 className="text-xl font-bold text-slate-900">ShifaCare Family Clinic</h1>
              <p className="text-sm text-slate-500">Islamabad · Book, move or cancel by chatting</p>
            </div>
          </div>
          <form onSubmit={login} className="space-y-4">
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
            <button disabled={busy} className="w-full rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold py-2.5">
              {busy ? 'Logging in…' : 'Log in'}
            </button>
          </form>
          {config && <p className="mt-auto pt-8 text-xs text-slate-500">Clinic date: {config.todayLabel}, {config.nowTime} ({config.timezone})</p>}
        </div>

        <div className="bg-white/70 backdrop-blur rounded-3xl border border-slate-200 p-6">
          <h2 className="font-semibold text-slate-900">Demo accounts</h2>
          <p className="text-sm text-slate-500 mb-4">Password for all: <code className="bg-slate-100 px-1.5 py-0.5 rounded">Demo123!</code> · Click one to log in.</p>
          {DEMO.map((g) => (
            <div key={g.group} className="mb-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">{g.group}</div>
              <div className="grid sm:grid-cols-2 gap-2">
                {g.items.map(([name, em, hint]) => (
                  <button key={em} type="button" disabled={busy} onClick={() => { setEmail(em); setPassword('Demo123!'); login(null, em, 'Demo123!') }}
                    className="text-left rounded-xl border border-slate-200 bg-white hover:border-teal-400 hover:bg-teal-50/50 px-3 py-2 transition">
                    <div className="text-sm font-medium text-slate-900">{name}</div>
                    <div className="text-xs text-slate-500 truncate">{em}</div>
                    <div className="text-xs text-teal-700 mt-0.5">{hint}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
