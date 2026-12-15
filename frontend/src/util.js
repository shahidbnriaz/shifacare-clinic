const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const fmtDate = (s) => { const d = parse(s); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export const fmtDay = (s) => LONG_DAYS[parse(s).getUTCDay()];
export const dayNum = (s) => parse(s).getUTCDate();
export const monthShort = (s) => MONTHS[parse(s).getUTCMonth()];
export const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const fmtStamp = (s) => {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T') + 'Z');
  return d.toLocaleString('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
};
export const initials = (name = '') => name.replace(/^Dr\.\s*/, '').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
export const cx = (...c) => c.filter(Boolean).join(' ');

// One colour per doctor, used everywhere so staff and patients recognise them at a glance.
const DOCTOR_THEME = {
  1: { dot: 'bg-teal-500', soft: 'bg-teal-50 text-teal-800 border-teal-200', solid: 'bg-teal-600 text-white', ring: 'ring-teal-200', icon: '🩺' },
  2: { dot: 'bg-violet-500', soft: 'bg-violet-50 text-violet-800 border-violet-200', solid: 'bg-violet-600 text-white', ring: 'ring-violet-200', icon: '🦷' },
  3: { dot: 'bg-amber-500', soft: 'bg-amber-50 text-amber-800 border-amber-200', solid: 'bg-amber-500 text-white', ring: 'ring-amber-200', icon: '🧸' },
}
export const doctorTheme = (id) => DOCTOR_THEME[id] || DOCTOR_THEME[1]
