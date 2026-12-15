import { useEffect, useState } from 'react'
import { api, getToken, setToken } from './api'
import Login from './components/Login'
import Header from './components/Header'
import PatientView from './components/PatientView'
import ReceptionView from './components/ReceptionView'

export default function App() {
  const [config, setConfig] = useState(null)
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(Boolean(getToken()))

  useEffect(() => {
    api('/config').then(setConfig).catch(() => {})
    if (getToken()) api('/auth/me').then((d) => setUser(d.user)).catch(() => setToken(null)).finally(() => setChecking(false))
    const onLogout = () => setUser(null)
    window.addEventListener('logout', onLogout)
    return () => window.removeEventListener('logout', onLogout)
  }, [])

  const logout = () => { setToken(null); setUser(null) }

  if (checking) return <div className="min-h-screen grid place-items-center text-slate-500">Loading…</div>
  if (!user) return <Login config={config} onLogin={(token, u) => { setToken(token); setUser(u) }} />

  return (
    <div className="min-h-screen flex flex-col">
      <Header config={config} user={user} onLogout={logout} />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5">
        {user.role === 'patient' ? <PatientView user={user} config={config} /> : <ReceptionView user={user} config={config} />}
      </main>
    </div>
  )
}
