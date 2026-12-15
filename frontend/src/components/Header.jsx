import Logo from './Logo'

const ROLE_LABEL = { patient: 'Patient', reception: 'Reception (admin)', doctor: 'Doctor' }

export default function Header({ config, user, onLogout }) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
        <Logo />
        <div className="leading-tight">
          <div className="font-semibold text-slate-900">ShifaCare Family Clinic</div>
          <div className="text-xs text-slate-500">{config?.city || 'Islamabad'} · AI appointment assistant</div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {config && (
            <div className="hidden sm:flex items-center gap-2 rounded-full bg-teal-50 text-teal-800 border border-teal-200 px-3 py-1 text-sm" title={`Fixed demo date (${config.timezone})`}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              Clinic date: <b>{config.todayLabel}</b> · {config.nowTime}
            </div>
          )}
          <div className="text-right leading-tight hidden md:block">
            <div className="text-sm font-medium text-slate-900">{user.name}</div>
            <div className="text-xs text-slate-500">{ROLE_LABEL[user.role]}</div>
          </div>
          <button onClick={onLogout} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Log out</button>
        </div>
      </div>
      {config && (
        <div className="sm:hidden text-center text-xs bg-teal-50 text-teal-800 py-1 border-t border-teal-100">
          Clinic date: <b>{config.todayLabel}</b> · {config.nowTime}
        </div>
      )}
    </header>
  )
}
