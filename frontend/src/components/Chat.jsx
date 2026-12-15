import { useEffect, useRef, useState } from 'react'
import { api, streamChat } from '../api'
import { cx } from '../util'
import ConfirmCard from './ConfirmCard'

const EXAMPLES = [
  "I'm busy the day after tomorrow, can we move my appointment to Friday, same time?",
  'Book me with the dentist on Wednesday at 4',
  'Parson busy hoon, Friday kar do',
  'What times are free with Dr. Nadia tomorrow?',
]

function Spinner() {
  return <span className="inline-block w-4 h-4 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
}

function Bubble({ m, busyCard, onConfirm, onCancel, onPick, disabled }) {
  if (m.role === 'user') {
    return <div className="flex justify-end fade-up"><div className="max-w-[85%] rounded-2xl rounded-br-md bg-teal-600 text-white px-4 py-2.5 whitespace-pre-wrap">{m.text}</div></div>
  }
  const tone = m.kind === 'emergency' ? 'bg-red-50 border-red-300 text-red-900'
    : m.kind === 'error' ? 'bg-amber-50 border-amber-300 text-amber-900'
    : m.kind === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
    : 'bg-white border-slate-200 text-slate-800'
  const icon = m.kind === 'emergency' ? '🚨' : m.kind === 'error' ? '⚠️' : m.kind === 'success' ? '✅' : null
  return (
    <div className="flex gap-2.5 fade-up">
      <div className="w-8 h-8 shrink-0 rounded-full bg-teal-100 text-teal-700 grid place-items-center text-xs font-bold">AI</div>
      <div className="max-w-[85%] min-w-0">
        <div className={cx('rounded-2xl rounded-tl-md border px-4 py-2.5 whitespace-pre-wrap', tone, m.kind === 'emergency' && 'font-semibold')}>
          {icon && <span className="mr-1.5">{icon}</span>}{m.text}
        </div>
        {m.card && <ConfirmCard card={m.card} busy={busyCard === m.card.action_id} onConfirm={() => onConfirm(m.card)} onCancel={() => onCancel(m.card)} />}
        {m.alternatives?.length > 0 && (
          <div className="mt-2">
            <div className="text-xs text-slate-500 mb-1.5">Nearest free slots — tap one:</div>
            <div className="flex flex-wrap gap-2">
              {m.alternatives.map((s) => (
                <button key={s.date + s.time} disabled={disabled} onClick={() => onPick(s)}
                  className="rounded-full border border-teal-300 bg-teal-50 hover:bg-teal-100 disabled:opacity-50 text-teal-800 text-sm font-medium px-3 py-1">{s.short}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function Chat({ user, onChanged, askRef, appointments }) {
  const [messages, setMessages] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [steps, setSteps] = useState([])
  const [busyCard, setBusyCard] = useState(null)
  const [error, setError] = useState('')
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    api('/chat').then(setMessages).catch((e) => setError(e.message)).finally(() => setLoaded(true))
  }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, steps])

  const send = async (text) => {
    text = text.trim()
    if (!text || busy) return
    setInput(''); setBusy(true); setError(''); setSteps([])
    const tempId = `t${Date.now()}`
    setMessages((m) => [...m, { id: tempId, role: 'user', text }])
    try {
      await streamChat(text, (ev) => {
        if (ev.type === 'user') setMessages((m) => m.map((x) => (x.id === tempId ? ev.message : x)))
        if (ev.type === 'progress') setSteps((s) => [...s, ev.text])
        if (ev.type === 'message') {
          // a new card replaces any older pending card
          setMessages((m) => [...m.map((x) => (ev.message.card && x.card?.status === 'PENDING' ? { ...x, card: { ...x.card, status: 'SUPERSEDED' } } : x)), ev.message])
        }
        if (ev.type === 'done' && ev.changed) onChanged()
      })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false); setSteps([])
      inputRef.current?.focus()
    }
  }

  const resolveCard = async (card, action) => {
    setBusyCard(card.action_id); setError('')
    try {
      const r = await api(`/chat/actions/${card.action_id}/${action}`, { method: 'POST' })
      setMessages((m) => [...m.map((x) => (x.card?.action_id === card.action_id ? { ...x, card: { ...x.card, status: r.status } } : x)), r.message])
      onChanged()
    } catch (e) { setError(e.message) } finally { setBusyCard(null) }
  }

  const newChat = async () => {
    if (busy) return
    await api('/chat', { method: 'DELETE' }).catch(() => {})
    setMessages([])
  }

  if (askRef) askRef.current = send
  const first = user.name.split(' ')[0]
  const hasAppt = appointments?.some((a) => a.status === 'BOOKED')
  const QUICK = hasAppt
    ? ['Show my appointments', 'Move my appointment to Friday, same time', 'Parson busy hoon, Friday kar do', 'Cancel my appointment']
    : ['Book Dr. Nadia tomorrow at 11', 'Dentist on Wednesday at 4', 'Kal Dr. Amna ke paas bachay ke liye time chahiye', 'What times are free on Friday?']

  return (
    <section className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col min-h-0 h-[78vh] lg:h-auto">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="relative"><div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-500 to-teal-700 text-white grid place-items-center font-bold text-sm shadow-sm">AI</div><span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white" /></div>
        <div>
          <h2 className="font-semibold text-slate-900">ShifaCare assistant <span className="ml-1 align-middle text-[10px] font-semibold uppercase tracking-wide rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.5">Online</span></h2>
          <p className="text-xs text-slate-500 hidden sm:block">Book, move or cancel in English or Roman Urdu · nothing changes until you confirm</p>
        </div>
        {messages.length > 0 && <button onClick={newChat} disabled={busy} className="ml-auto text-sm text-slate-500 hover:text-slate-800 disabled:opacity-50">New chat</button>}
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4 bg-slate-50/60">
        {loaded && messages.length === 0 && (
          <div className="max-w-xl mx-auto text-center py-6 fade-up">
            <div className="text-4xl mb-3">👋</div>
            <h3 className="text-lg font-semibold text-slate-900">Assalam-o-Alaikum, {first}!</h3>
            <p className="text-slate-600 mt-1">Tell me what you need in your own words. I'll check the real schedule and ask before changing anything.</p>
            <div className="mt-5 grid sm:grid-cols-2 gap-2 text-left">
              {EXAMPLES.map((e) => (
                <button key={e} onClick={() => send(e)} className="rounded-xl border border-slate-200 bg-white hover:border-teal-400 hover:bg-teal-50/50 px-3 py-2.5 text-sm text-slate-700 transition">{e}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <Bubble key={m.id} m={m} busyCard={busyCard} disabled={busy}
            onConfirm={(c) => resolveCard(c, 'confirm')} onCancel={(c) => resolveCard(c, 'cancel')}
            onPick={(s) => send(`${s.label} works for me`)} />
        ))}
        {busy && (
          <div className="flex gap-2.5 fade-up" aria-live="polite">
            <div className="w-8 h-8 shrink-0 rounded-full bg-teal-100 text-teal-700 grid place-items-center text-xs font-bold">AI</div>
            <div className="rounded-2xl rounded-tl-md border border-teal-200 bg-teal-50/70 px-4 py-3 space-y-1.5 min-w-[240px]">
              {(steps.length ? steps : ['Sending your message…']).map((s, i, arr) => (
                <div key={i} className={cx('flex items-center gap-2 text-sm', i === arr.length - 1 ? 'text-teal-900 font-medium' : 'text-slate-500')}>
                  {i === arr.length - 1 ? <Spinner /> : <span className="w-4 text-center text-emerald-600">✓</span>}
                  {s}
                </div>
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {!busy && messages.length > 0 && (
        <div className="px-3 sm:px-4 pt-2 flex gap-2 overflow-x-auto">
          {QUICK.map((q) => (
            <button key={q} onClick={() => send(q)} className="shrink-0 rounded-full border border-slate-200 bg-white hover:border-teal-400 hover:bg-teal-50 text-xs text-slate-700 px-3 py-1.5 transition">{q}</button>
          ))}
        </div>
      )}
      {error && <div className="mx-4 mb-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}
      <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="p-3 sm:p-4 border-t border-slate-100 flex gap-2">
        <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} disabled={busy} maxLength={1000}
          placeholder={busy ? 'Assistant is working…' : 'e.g. "Move my appointment to Friday, same time"'}
          className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50" />
        <button disabled={busy || !input.trim()} className="rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold px-5">Send</button>
      </form>
    </section>
  )
}
