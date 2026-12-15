import { useEffect, useState } from 'react'
import { api } from './api'

// Placeholder screen: confirms frontend -> backend -> AI wiring. Replace once the problem is announced.
export default function App() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/health').then(setHealth).catch((e) => setError(e.message))
  }, [])

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow p-8 w-full max-w-md space-y-3">
        <h1 className="text-2xl font-bold text-slate-800">Hackathon starter</h1>
        {error && <p className="text-red-600">Backend: {error}</p>}
        {health && (
          <ul className="text-slate-700 space-y-1">
            <li>Backend: <b className="text-green-600">ok</b></li>
            <li>Database: <b className="text-green-600">{health.db}</b></li>
            <li>AI key: <b className={health.aiKey ? 'text-green-600' : 'text-amber-600'}>{health.aiKey ? 'set' : 'missing'}</b> ({health.provider})</li>
          </ul>
        )}
      </div>
    </div>
  )
}
