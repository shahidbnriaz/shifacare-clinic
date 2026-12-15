// Single source of truth for the demo clinic date. Set CLINIC_TODAY / CLINIC_NOW_TIME in .env.
export const CLINIC = {
  name: 'ShifaCare Family Clinic',
  city: 'Islamabad',
  today: process.env.CLINIC_TODAY || '2026-12-15',
  nowTime: process.env.CLINIC_NOW_TIME || '09:00',
  timezone: 'Asia/Karachi',
};
