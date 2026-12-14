import type { DecadeLabel } from '../types/game';

export const MONTH_SHORT = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
] as const;

export const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function getTodayUTC(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseUTCDate(dateStr: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day };
}

export function toUTCDateMs(dateStr: string): number {
  const { year, month, day } = parseUTCDate(dateStr);
  return Date.UTC(year, month - 1, day);
}

export function daysBetweenUTC(fromDateStr: string, toDateStr: string): number {
  return Math.round((toUTCDateMs(toDateStr) - toUTCDateMs(fromDateStr)) / 86_400_000);
}

export function addDaysUTC(dateStr: string, deltaDays: number): string {
  const ms = toUTCDateMs(dateStr) + deltaDays * 86_400_000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getFirstWeekdayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

export function getCalendarMatrix(year: number, month: number): (number | null)[][] {
  const totalDays = getDaysInMonth(year, month);
  const startOffset = getFirstWeekdayOfMonth(year, month);
  const weeks: (number | null)[][] = [];
  let currentWeek: (number | null)[] = new Array(startOffset).fill(null);

  for (let day = 1; day <= totalDays; day++) {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }
  return weeks;
}

export function formatDisplayDate(dateStr: string): string {
  const { year, month, day } = parseUTCDate(dateStr);
  return `${MONTH_FULL[month - 1]} ${day}, ${year}`;
}

export function formatShortDate(dateStr: string): string {
  const { year, month, day } = parseUTCDate(dateStr);
  return `${MONTH_SHORT[month - 1]} ${day}, ${year}`;
}

export function getDecadeFromDate(dateStr: string): DecadeLabel {
  const y = Number(dateStr.slice(0, 4));
  if (y < 2010) return '2000s';
  if (y < 2020) return '2010s';
  return '2020s';
}

export function getMsUntilNextUTC(now: Date = new Date()): number {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextMidnight - now.getTime());
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}
