import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import Chat from './Chat'
import MyAppointments from './MyAppointments'

export default function PatientView({ user, config }) {
  const [appointments, setAppointments] = useState(null)
  const [doctors, setDoctors] = useState([])
  const [error, setError] = useState('')
  const [flashIds, setFlashIds] = useState([])
  const prev = useRef(null)
  const askRef = useRef(null) // lets side panels send a message into the chat

  const load = useCallback(async () => {
    try {
      const list = await api('/appointments/mine')
      if (prev.current) {
        const old = new Map(prev.current.map((a) => [a.id, a]))
        const changed = list.filter((a) => { const o = old.get(a.id); return !o || o.date !== a.date || o.time !== a.time || o.status !== a.status }).map((a) => a.id)
        if (changed.length) { setFlashIds(changed); setTimeout(() => setFlashIds([]), 4000) }
      }
      prev.current = list
      setAppointments(list); setError('')
    } catch (e) { setError(e.message) }
  }, [])

  useEffect(() => { load(); api('/doctors').then(setDoctors).catch(() => {}) }, [load])

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-5 lg:h-[calc(100vh-7.5rem)] lg:min-h-[600px]">
      <Chat user={user} config={config} onChanged={load} askRef={askRef} appointments={appointments} />
      <MyAppointments appointments={appointments} doctors={doctors} error={error} flashIds={flashIds} onRefresh={load}
        onAsk={(text) => askRef.current?.(text)} />
    </div>
  )
}
