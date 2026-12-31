import { DayKey } from '../types';

const DAY_NAMES_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTH_NAMES_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export function formatShortDate(date: Date): string {
  const dow = DAY_NAMES_SHORT[date.getDay()];
  const day = date.getDate();
  const mon = MONTH_NAMES_SHORT[date.getMonth()];
  return `${dow} ${day} ${mon}`;
}

export function getDayDate(dayKey: DayKey, base: Date = new Date()): Date {
  const d = new Date(base);
  if (dayKey === 'manana') {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

export function getDayLabel(dayKey: DayKey, base: Date = new Date()): string {
  return formatShortDate(getDayDate(dayKey, base));
}

export function getDayTabLabel(dayKey: DayKey, base: Date = new Date()): string {
  const prefix = dayKey === 'hoy' ? 'Hoy' : 'Mañana';
  return `${prefix} · ${getDayLabel(dayKey, base)}`;
}

export function formatLocalTime(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function toLocalIsoDate(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatIsoDateLabel(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return formatShortDate(date);
}

export function getClientClockPayload(now: Date = new Date()) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  const tomorrow = getDayDate('manana', now);
  return {
    nowIso: now.toISOString(),
    todayIso: toLocalIsoDate(now),
    tomorrowIso: toLocalIsoDate(tomorrow),
    localTime: formatLocalTime(now),
    todayLabel: formatShortDate(now),
    tomorrowLabel: formatShortDate(tomorrow),
    timezone: tz,
  };
}
