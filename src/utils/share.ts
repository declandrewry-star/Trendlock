import type { ChallengeParams, DailyCompletionRecord, TumblerTone } from '../types/game';
import { getRankTitle } from './scoring';

function toneEmoji(tone: TumblerTone): string {
  if (tone === 'mint') return '🟩';
  if (tone === 'amber') return '🟨';
  return '🟥';
}

export function buildChallengeUrl(
  score: number,
  day: string,
  from: 'daily' | 'archive' = 'daily'
): string {
  if (typeof window === 'undefined') {
    return `https://trendlock.pages.dev/?challenge=${score}&day=${day}&from=${from}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('challenge', String(score));
  url.searchParams.set('day', day);
  url.searchParams.set('from', from);
  return url.toString();
}

export function parseChallengeFromUrl(search: string = typeof window !== 'undefined' ? window.location.search : ''): ChallengeParams | null {
  try {
    const params = new URLSearchParams(search);
    const rawScore = params.get('challenge');
    const day = params.get('day');
    const from = params.get('from');
    if (!rawScore || !day) return null;
    const score = Number(rawScore);
    if (!Number.isFinite(score) || score < 0 || score > 5000) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    return {
      score: Math.round(score),
      day,
      from: from === 'archive' ? 'archive' : 'daily',
    };
  } catch {
    return null;
  }
}

export function formatScorecardText(
  record: DailyCompletionRecord,
  streak: number,
  isArchive: boolean
): string {
  const rank = getRankTitle(record.totalScore);
  const parDiff = record.totalScore - record.dailyPar;
  const parText =
    parDiff >= 0
      ? `Beat Daily Par by +${parDiff.toLocaleString()}`
      : `${Math.abs(parDiff).toLocaleString()} shy of Par`;

  const rows = record.roundSummaries.map((r, idx) => {
    const squares = `${toneEmoji(r.yearTone)}${toneEmoji(r.monthTone)}${toneEmoji(r.dayTone)}`;
    const prefix = idx === 4 ? '👑' : `R${idx + 1}`;
    const offTag =
      r.daysOff === 0 ? 'EXACT' : `${r.daysOff}d off`;
    return `${prefix} ${squares}  ${r.score} pts (${offTag})`;
  });

  const headerTag = isArchive
    ? `TrendLock Archive (${record.date})`
    : `TrendLock #${Math.max(1, record.dayNumber)} • ${record.date}`;

  const link = buildChallengeUrl(record.totalScore, record.date, isArchive ? 'archive' : 'daily');

  return [
    `🔐 ${headerTag}`,
    `${record.totalScore.toLocaleString()}/5,000 — ${rank.label}`,
    `📊 ${parText}${!isArchive && streak > 0 ? ` • 🔥 ${streak}-day streak` : ''}`,
    '',
    ...rows,
    '',
    `Can you beat my score? 👇`,
    link,
  ].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
