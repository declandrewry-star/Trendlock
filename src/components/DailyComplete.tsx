import {
  Award,
  Brain,
  Check,
  Clock,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  Infinity as InfinityIcon,
  Layers,
  Share2,
  Smartphone,
  Snowflake,
  Swords,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ChallengeParams,
  DailyCompletionRecord,
  DecadeLabel,
  TrendEntry,
  TumblerTone,
  UserProfile,
} from '../types/game';
import { formatCountdown, formatDisplayDate, getMsUntilNextUTC } from '../utils/date';
import {
  calculateRoundXp,
  computeTimeSenseInsights,
  GAUNTLET_BONUS_XP,
  getLevelProgress,
} from '../utils/progression';
import { getRankTitle } from '../utils/scoring';
import { buildChallengeUrl, copyTextToClipboard, formatScorecardText } from '../utils/share';
import { generateShareCardDataUrl, shareOrDownloadCard } from '../utils/shareCard';

interface DailyCompleteProps {
  record: DailyCompletionRecord;
  trends: TrendEntry[];
  profile: UserProfile;
  isArchive: boolean;
  tomorrowTeaser: {
    category: TrendEntry['category'];
    decade: DecadeLabel;
    unlockDate: string;
    dayNumber: number;
  };
  activeChallenge: ChallengeParams | null;
  onGoUnlimited: () => void;
  onGoPacks: () => void;
  onBackToArchive?: () => void;
}

function pipClass(tone: TumblerTone): string {
  if (tone === 'mint') return 'bg-emerald-500/20 text-emerald-300';
  if (tone === 'amber') return 'bg-amber-500/20 text-amber-300';
  return 'bg-rose-500/15 text-rose-300/80';
}

function humanizeSlug(slug: string): string {
  return slug
    .replace(/^auto-\d{4}-\d{2}-\d{2}-/, '')
    .replace(/^\d{4}-/, '')
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function resolveVaultItemDisplay(
  summary: DailyCompletionRecord['roundSummaries'][number],
  trends: TrendEntry[]
): { title: string; dateLabel: string } {
  const trend = trends.find((t) => t.id === summary.trendId);
  if (trend) {
    return {
      title: trend.title,
      dateLabel: formatDisplayDate(trend.date),
    };
  }
  if (summary.title && summary.date) {
    return {
      title: summary.title,
      dateLabel: formatDisplayDate(summary.date),
    };
  }
  const autoMatch = summary.trendId.match(/^auto-(\d{4}-\d{2}-\d{2})-(.+)$/);
  if (autoMatch) {
    return {
      title: summary.title ?? humanizeSlug(autoMatch[2]),
      dateLabel: formatDisplayDate(autoMatch[1]),
    };
  }
  const yearMatch = summary.trendId.match(/^(\d{4})-(.+)$/);
  if (yearMatch) {
    return {
      title: summary.title ?? humanizeSlug(yearMatch[2]),
      dateLabel: summary.date ? formatDisplayDate(summary.date) : yearMatch[1],
    };
  }
  return {
    title: summary.title ?? humanizeSlug(summary.trendId),
    dateLabel: summary.date ? formatDisplayDate(summary.date) : '',
  };
}

function RankIcon({ score }: { score: number }) {
  const cls = 'w-4 h-4 text-[#94A3B8] shrink-0';
  if (score >= 4500) return <Trophy className={cls} strokeWidth={1.5} />;
  if (score >= 3800) return <Brain className={cls} strokeWidth={1.5} />;
  if (score >= 3000) return <Smartphone className={cls} strokeWidth={1.5} />;
  if (score >= 2000) return <Eye className={cls} strokeWidth={1.5} />;
  return <Compass className={cls} strokeWidth={1.5} />;
}

export function DailyComplete({
  record,
  trends,
  profile,
  isArchive,
  tomorrowTeaser,
  activeChallenge,
  onGoUnlimited,
  onGoPacks,
  onBackToArchive,
}: DailyCompleteProps) {
  const [countdownMs, setCountdownMs] = useState(() => getMsUntilNextUTC());
  const [copiedType, setCopiedType] = useState<'scorecard' | 'challenge' | null>(null);
  const [cardDataUrl, setCardDataUrl] = useState<string | null>(null);
  const [generatingCard, setGeneratingCard] = useState(false);
  const [animatedXpWidth, setAnimatedXpWidth] = useState(0);

  const rank = getRankTitle(record.totalScore);
  const parDiff = record.totalScore - record.dailyPar;
  const lvl = getLevelProgress(profile.career.xp);
  const insights = computeTimeSenseInsights(profile.career);
  const xpGained =
    record.roundSummaries.reduce((sum, r) => sum + calculateRoundXp(r.score), 0) +
    GAUNTLET_BONUS_XP;

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdownMs(getMsUntilNextUTC());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setAnimatedXpWidth(lvl.progressPct), 80);
    return () => window.clearTimeout(t);
  }, [lvl.progressPct]);

  const challengeResult =
    activeChallenge && activeChallenge.day === record.date
      ? record.totalScore - activeChallenge.score
      : null;

  async function handleCopyScorecard() {
    const text = formatScorecardText(record, profile.career.currentStreak, isArchive);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedType('scorecard');
      window.setTimeout(() => setCopiedType(null), 2200);
    }
  }

  async function handleCopyChallenge() {
    const url = buildChallengeUrl(
      record.totalScore,
      record.date,
      isArchive ? 'archive' : 'daily'
    );
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedType('challenge');
      window.setTimeout(() => setCopiedType(null), 2200);
    }
  }

  async function handleGenerateAndShareCard() {
    setGeneratingCard(true);
    try {
      const url =
        cardDataUrl ||
        (await generateShareCardDataUrl(
          record,
          profile.career.xp,
          profile.career.currentStreak,
          isArchive
        ));
      setCardDataUrl(url);
      if (url) {
        await shareOrDownloadCard(url, `trendlock-${record.date}.png`);
      }
    } finally {
      setGeneratingCard(false);
    }
  }

  return (
    <div className="space-y-3 pb-6">
      {/* Challenge Victory/Defeat Banner */}
      {challengeResult !== null && activeChallenge && (
        <div
          className={`rounded-xl p-3.5 flex items-center gap-3 ${
            challengeResult >= 0
              ? 'bg-emerald-500/10 text-emerald-300'
              : 'bg-rose-500/10 text-rose-300'
          }`}
        >
          <Swords className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <div className="font-mono-num text-xs sm:text-sm font-medium">
            {challengeResult > 0
              ? `VICTORY — Beat your friend's ${activeChallenge.score.toLocaleString()} by +${challengeResult.toLocaleString()} pts`
              : challengeResult === 0
              ? `TIE — Matched ${activeChallenge.score.toLocaleString()} pts`
              : `DEFEAT — ${Math.abs(challengeResult).toLocaleString()} pts shy of ${activeChallenge.score.toLocaleString()}`}
          </div>
        </div>
      )}

      {/* Unified Scorecard Surface */}
      <div className="rounded-2xl bg-[#13161B] overflow-hidden divide-y divide-white/[0.06]">
        {/* Section 1: Score Hero + Primary/Secondary Actions */}
        <div className="p-5 sm:p-6 text-center space-y-4">
          <div className="font-mono-num text-xs uppercase tracking-widest text-[#8B95A5]">
            {isArchive
              ? `Archive Vault · ${formatDisplayDate(record.date)}`
              : `Daily #${Math.max(1, record.dayNumber)} · ${formatDisplayDate(record.date)}`}
          </div>

          <div>
            <div className="font-mono-num text-4xl sm:text-5xl font-bold tracking-tight text-[#F1F5F9]">
              {record.totalScore.toLocaleString()}
              <span className="text-lg sm:text-xl text-[#64748B] font-medium"> / 5,000</span>
            </div>
            <div className="inline-flex items-center justify-center gap-2 mt-2">
              <RankIcon score={record.totalScore} />
              <span className="font-sans font-semibold text-base sm:text-lg tracking-tight text-[#E2E8F0]">
                {rank.title}
              </span>
            </div>
          </div>

          {/* Par + Streak Summary Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              className={`font-mono-num text-xs font-medium px-3 py-1 rounded-lg bg-[#1A1E24] ${
                parDiff >= 0 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {parDiff >= 0
                ? `Par +${parDiff.toLocaleString()}`
                : `${Math.abs(parDiff).toLocaleString()} shy of Par (${record.dailyPar.toLocaleString()})`}
            </span>

            {!isArchive && (
              <span className="font-mono-num text-xs font-medium px-3 py-1 rounded-lg bg-[#1A1E24] text-amber-400 inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" strokeWidth={1.5} />
                {profile.career.currentStreak}d Streak
                {profile.career.streakFreezes > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-slate-300 ml-1">
                    <Snowflake className="w-3 h-3" strokeWidth={1.5} />
                    {profile.career.streakFreezes}
                  </span>
                )}
              </span>
            )}
          </div>

          {/* Action Hierarchy: 1 Primary + 2 Secondary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopyScorecard}
              className="min-h-[44px] px-4 rounded-xl bg-[#F1F5F9] hover:bg-white text-[#0B0D10] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {copiedType === 'scorecard' ? (
                <>
                  <Check className="w-4 h-4" strokeWidth={1.75} />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" strokeWidth={1.5} />
                  <span>Copy Scorecard</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleGenerateAndShareCard}
              disabled={generatingCard}
              className="min-h-[44px] px-3 rounded-xl bg-[#1A1E24] hover:bg-[#222730] border border-white/[0.08] text-[#E2E8F0] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {cardDataUrl ? (
                <Download className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.5} />
              ) : (
                <Share2 className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.5} />
              )}
              <span>{generatingCard ? 'Rendering...' : 'Visual Card'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyChallenge}
              className="min-h-[44px] px-3 rounded-xl bg-[#1A1E24] hover:bg-[#222730] border border-white/[0.08] text-[#E2E8F0] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {copiedType === 'challenge' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" strokeWidth={1.75} />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Swords className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.5} />
                  <span>Challenge a Friend</span>
                </>
              )}
            </button>
          </div>

          {cardDataUrl && (
            <div className="pt-2 space-y-1.5">
              <img
                src={cardDataUrl}
                alt="TrendLock shareable scorecard preview"
                className="w-44 mx-auto rounded-xl border border-white/[0.08]"
              />
              <p className="text-[11px] text-[#8B95A5]">
                Visual scorecard saved — ready to share.
              </p>
            </div>
          )}
        </div>

        {/* Section 2: Vault Breakdown */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono-num text-xs uppercase tracking-widest text-[#8B95A5]">
              Vault Breakdown
            </h2>
            <span className="font-mono-num text-[11px] uppercase tracking-wider text-[#64748B]">
              Y / M / D
            </span>
          </div>

          <div className="space-y-1.5">
            {record.roundSummaries.map((r, idx) => {
              const isBoss = idx === 4;
              const { title, dateLabel } = resolveVaultItemDisplay(r, trends);
              return (
                <div
                  key={`${r.trendId}-${idx}`}
                  className={`rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 ${
                    isBoss
                      ? 'bg-[#1D2129] border-l-2 border-l-amber-400'
                      : 'bg-[#1A1E24]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs sm:text-sm font-semibold tracking-tight text-[#F1F5F9] truncate">
                        {title}
                      </span>
                      {isBoss && (
                        <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                          BOSS
                        </span>
                      )}
                    </div>
                    <div className="font-mono-num text-[11px] text-[#8B95A5] mt-0.5">
                      {dateLabel}
                      {dateLabel ? ' · ' : ''}
                      <span className={r.daysOff === 0 ? 'text-emerald-400' : ''}>
                        {r.daysOff === 0 ? 'Exact day' : `${r.daysOff}d off`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-1 font-mono-num text-[10px] font-semibold">
                      <span className={`px-1.5 py-0.5 rounded ${pipClass(r.yearTone)}`}>Y</span>
                      <span className={`px-1.5 py-0.5 rounded ${pipClass(r.monthTone)}`}>M</span>
                      <span className={`px-1.5 py-0.5 rounded ${pipClass(r.dayTone)}`}>D</span>
                    </div>
                    <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#F1F5F9] w-12 text-right">
                      {r.score.toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 3: Career XP & Time Sense */}
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Award className="w-4 h-4 text-[#94A3B8] shrink-0" strokeWidth={1.5} />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-sans font-semibold text-sm tracking-tight text-[#F1F5F9]">
                    Lv {lvl.level} · {lvl.title}
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                    +{xpGained.toLocaleString()} XP
                  </span>
                </div>
                <div className="font-mono-num text-[11px] text-[#8B95A5] mt-0.5">
                  {lvl.xp.toLocaleString()} XP
                  {lvl.nextLevelXp !== null
                    ? ` · ${(lvl.nextLevelXp - lvl.xp).toLocaleString()} XP to Lv ${lvl.level + 1}`
                    : ' · Max Level'}
                </div>
              </div>
            </div>
            <span className="font-mono-num text-xs font-semibold text-[#E2E8F0]">
              {lvl.progressPct}%
            </span>
          </div>

          <div className="h-2 rounded-full bg-[#0B0D10] overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-700 ease-out"
              style={{ width: `${animatedXpWidth}%` }}
            />
          </div>

          <div className="font-mono-num text-[11px] text-[#8B95A5] flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Strongest Era:{' '}
              <strong className="text-[#E2E8F0] font-medium">
                {insights.strongestEra ?? '—'}
              </strong>
            </span>
            <span>·</span>
            <span>
              Avg Offset:{' '}
              <strong className="text-[#E2E8F0] font-medium">
                {insights.avgDaysOff !== null ? `${insights.avgDaysOff}d` : '—'}
              </strong>
            </span>
            <span>·</span>
            <span>
              Exact Locks:{' '}
              <strong className="text-emerald-400 font-medium">{insights.exactLocks}</strong>
            </span>
          </div>
        </div>

        {/* Section 4: Next Vault Preview (Daily only) */}
        {!isArchive && (
          <div className="p-4 sm:p-5 bg-[#101318] flex items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 font-mono-num text-xs uppercase tracking-widest text-[#8B95A5]">
                <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Next Vault</span>
              </div>
              <div className="font-sans font-semibold text-sm tracking-tight text-[#F1F5F9] mt-1">
                {tomorrowTeaser.category} · {tomorrowTeaser.decade}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-[10px] uppercase tracking-widest text-[#64748B]">
                Unlocks (UTC)
              </div>
              <div className="font-mono-num text-sm font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-[#94A3B8]" strokeWidth={1.5} />
                {formatCountdown(countdownMs)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mode Continuation Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onGoUnlimited}
          className="min-h-[46px] px-4 rounded-xl bg-[#1A1E24] hover:bg-[#222730] border border-white/[0.08] text-[#F1F5F9] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <InfinityIcon className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.5} />
          <span>Play Unlimited Mode</span>
        </button>

        <button
          type="button"
          onClick={onGoPacks}
          className="min-h-[46px] px-4 rounded-xl bg-[#1A1E24] hover:bg-[#222730] border border-white/[0.08] text-[#F1F5F9] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <Layers className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.5} />
          <span>Explore Themed Packs</span>
        </button>
      </div>

      {isArchive && onBackToArchive && (
        <button
          type="button"
          onClick={onBackToArchive}
          className="w-full min-h-[44px] rounded-xl bg-[#13161B] hover:bg-[#1A1E24] text-sm font-medium text-[#8B95A5] hover:text-[#F1F5F9] transition-colors"
        >
          Back to Archive Calendar
        </button>
      )}
    </div>
  );
}
