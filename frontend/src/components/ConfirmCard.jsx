import { cx } from '../util'

const TITLE = { BOOK: 'New appointment', RESCHEDULE: 'Move appointment', CANCEL: 'Cancel appointment' }
const STATUS = {
  CONFIRMED: ['✓ Confirmed and saved', 'bg-emerald-50 text-emerald-800 border-emerald-200'],
  CANCELLED: ['Cancelled — nothing was changed', 'bg-slate-50 text-slate-600 border-slate-200'],
  SUPERSEDED: ['Replaced by a newer request', 'bg-slate-50 text-slate-500 border-slate-200'],
  FAILED: ['Could not be completed — nothing was changed', 'bg-red-50 text-red-700 border-red-200'],
}

export default function ConfirmCard({ card, busy, onConfirm, onCancel }) {
  const pending = card.status === 'PENDING'
  return (
    <div className={cx('mt-2 rounded-2xl border bg-white overflow-hidden fade-up', pending ? 'border-teal-300 shadow-md shadow-teal-900/5' : 'border-slate-200')}>
      <div className={cx('px-4 py-2 text-xs font-semibold uppercase tracking-wide', pending ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500')}>
        {TITLE[card.type]} · please confirm
      </div>
      <div className="p-4 space-y-2.5 text-sm">
        <div className="flex gap-2"><span className="w-14 text-slate-500 shrink-0">Doctor</span><b>{card.doctor.name}</b><span className="text-slate-500">· {card.doctor.speciality}</span></div>
        {card.old && (
          <div className="flex gap-2 items-baseline">
            <span className="w-14 text-slate-500 shrink-0">{card.type === 'CANCEL' ? 'When' : 'From'}</span>
            <span className={cx('font-medium', card.type === 'RESCHEDULE' ? 'text-slate-500 line-through' : 'text-red-700')}>{card.old.label}</span>
          </div>
        )}
        {card.new && (
          <div className="flex gap-2 items-baseline">
            <span className="w-14 text-slate-500 shrink-0">{card.type === 'BOOK' ? 'When' : 'To'}</span>
            <span className="font-semibold text-emerald-700">{card.new.label}</span>
          </div>
        )}
        <p className="text-slate-700 pt-1">{card.question}</p>
      </div>
      {pending ? (
        <div className="px-4 pb-4 flex gap-2">
          <button disabled={busy} onClick={onConfirm} className="flex-1 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold py-2">{busy ? 'Saving…' : 'Confirm'}</button>
          <button disabled={busy} onClick={onCancel} className="flex-1 rounded-xl border border-slate-300 hover:bg-slate-50 disabled:opacity-60 font-semibold py-2 text-slate-700">Cancel</button>
        </div>
      ) : (
        <div className={cx('mx-4 mb-4 rounded-lg border px-3 py-2 text-sm font-medium', STATUS[card.status]?.[1])}>{STATUS[card.status]?.[0] || card.status}</div>
      )}
    </div>
  )
}
