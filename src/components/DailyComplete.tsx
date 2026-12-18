import {
  Award,
  Check,
  Clock,
  Copy,
  Download,
  EyeOff,
  Flame,
  Infinity as InfinityIcon,
  Layers,
  Share2,
  Snowflake,
  Swords,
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
  if (tone === 'mint') return 'bg-[#2EE59D] text-[#062B1D]';
  if (tone === 'amber') return 'bg-[#FFB020] text-[#062B1D]';
  return 'bg-[#FF4D6D] text-[#090B10]';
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
    <div className="space-y-4 pb-6">
      {/* Challenge Victory/Defeat Banner */}
      {challengeResult !== null && activeChallenge && (
        <div
          className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
            challengeResult >= 0
              ? 'bg-[#2EE59D]/12 border-[#2EE59D]/40 text-[#2EE59D]'
              : 'bg-[#FF4D6D]/12 border-[#FF4D6D]/40 text-[#FF4D6D]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 shrink-0" />
            <div className="text-xs sm:text-sm font-semibold">
              {challengeResult > 0
                ? `VICTORY! You beat your friend's ${activeChallenge.score.toLocaleString()} by +${challengeResult.toLocaleString()} pts!`
                : challengeResult === 0
                ? `EXACT TIE! You matched ${activeChallenge.score.toLocaleString()} pts!`
                : `DEFEAT — ${Math.abs(challengeResult).toLocaleString()} pts shy of ${activeChallenge.score.toLocaleString()}.`}
            </div>
          </div>
        </div>
      )}

      {/* Hero Score Card */}
      <div className="vault-card rounded-2xl p-4 sm:p-6 text-center space-y-3">
        <div className="inline-flex items-center gap-2 font-mono-num text-xs text-[#8E99B0] px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.07]">
          <span>
            {isArchive
              ? `Archive Vault • ${record.date}`
              : `Daily #${Math.max(1, record.dayNumber)} • ${record.date}`}
          </span>
        </div>

        <div>
          <div className="font-mono-num text-4xl sm:text-5xl font-bold text-[#F4F7FB]">
            {record.totalScore.toLocaleString()}
            <span className="text-lg sm:text-xl text-[#8E99B0] font-semibold"> / 5,000</span>
          </div>
          <div className="font-display font-bold text-xl sm:text-2xl text-[#2EE59D] mt-1">
            {rank.label}
          </div>
        </div>

        {/* Par + Streak Badges */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <span
            className={`font-mono-num text-xs font-semibold px-3 py-1.5 rounded-xl border ${
              parDiff >= 0
                ? 'bg-[#2EE59D]/12 border-[#2EE59D]/35 text-[#2EE59D]'
                : 'bg-[#FFB020]/12 border-[#FFB020]/35 text-[#FFB020]'
            }`}
          >
            {parDiff >= 0
              ? `Beat Today's Par by +${parDiff.toLocaleString()}!`
              : `${Math.abs(parDiff).toLocaleString()} pts shy of Par (${record.dailyPar.toLocaleString()})`}
          </span>

          {!isArchive && (
            <span className="font-mono-num text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#FFB020]/12 border border-[#FFB020]/30 text-[#FFB020] inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              {profile.career.currentStreak}d Streak
              {profile.career.streakFreezes > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[#2EE59D] ml-1">
                  <Snowflake className="w-3 h-3" />
                  {profile.career.streakFreezes}
                </span>
              )}
            </span>
          )}
        </div>

        {/* Share Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
          <button
            type="button"
            onClick={handleCopyScorecard}
            className="min-h-[46px] px-3 rounded-xl bg-[#2EE59D] hover:bg-[#3df0aa] text-[#062B1D] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {copiedType === 'scorecard' ? (
              <>
                <Check className="w-4 h-4" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Scorecard</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleGenerateAndShareCard}
            disabled={generatingCard}
            className="min-h-[46px] px-3 rounded-xl bg-[#1A2030] hover:bg-[#232B3F] border border-white/[0.12] text-[#F4F7FB] font-display font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {cardDataUrl ? <Download className="w-4 h-4 text-[#2EE59D]" /> : <Share2 className="w-4 h-4 text-[#2EE59D]" />}
            <span>{generatingCard ? 'Rendering...' : 'Visual Card'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyChallenge}
            className="min-h-[46px] px-3 rounded-xl bg-[#FFB020]/14 hover:bg-[#FFB020]/22 border border-[#FFB020]/35 text-[#FFB020] font-display font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {copiedType === 'challenge' ? (
              <>
                <Check className="w-4 h-4" />
                <span>Link Copied!</span>
              </>
            ) : (
              <>
                <Swords className="w-4 h-4" />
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
              className="w-44 mx-auto rounded-xl border border-white/[0.12] shadow-lg"
            />
            <p className="text-[11px] text-[#8E99B0]">
              Visual scorecard saved — share it on Stories, TikTok, or group chats!
            </p>
          </div>
        )}
      </div>

      {/* 5-Round Breakdown */}
      <div className="vault-card rounded-2xl p-4 space-y-2.5">
        <h2 className="font-display font-bold text-sm uppercase tracking-wider text-[#8E99B0]">
          Vault Breakdown
        </h2>
        <div className="space-y-2">
          {record.roundSummaries.map((r, idx) => {
            const isBoss = idx === 4;
            const { title, dateLabel } = resolveVaultItemDisplay(r, trends);
            return (
              <div
                key={`${r.trendId}-${idx}`}
                className={`rounded-xl p-2.5 border flex items-center justify-between gap-2.5 ${
                  isBoss
                    ? 'bg-[#FFB020]/08 border-[#FFB020]/30 border-l-2 border-l-[#FFB020]'
                    : 'bg-[#0C1018] border-white/[0.06]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-trend text-xs sm:text-sm font-semibold text-[#F4F7FB] leading-snug">
                      {title}
                    </span>
                    {isBoss && (
                      <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FFB020]/20 text-[#FFB020] shrink-0">
                        BOSS
                      </span>
                    )}
                  </div>
                  <div className="font-mono-num text-[11px] text-[#8E99B0] mt-0.5">
                    {dateLabel}
                    {dateLabel ? ' • ' : ''}
                    {r.daysOff === 0 ? 'Exact day!' : `${r.daysOff}d off`}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1 font-mono-num text-[10px] font-bold">
                    <span className={`px-1.5 py-0.5 rounded ${pipClass(r.yearTone)}`}>Y</span>
                    <span className={`px-1.5 py-0.5 rounded ${pipClass(r.monthTone)}`}>M</span>
                    <span className={`px-1.5 py-0.5 rounded ${pipClass(r.dayTone)}`}>D</span>
                  </div>
                  <span className="font-mono-num text-xs sm:text-sm font-bold text-[#F4F7FB] w-14 text-right">
                    {r.score}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Career XP + Time Sense Insight */}
      <div className="vault-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#2EE59D]" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-sm sm:text-base text-[#F4F7FB]">
                  Lv {lvl.level} • {lvl.title}
                </span>
                <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-[#2EE59D]/15 text-[#2EE59D]">
                  +{xpGained.toLocaleString()} XP
                </span>
              </div>
              <div className="font-mono-num text-xs text-[#8E99B0]">
                {lvl.xp.toLocaleString()} XP
                {lvl.nextLevelXp !== null
                  ? ` • ${lvl.nextLevelXp - lvl.xp} XP to Lv ${lvl.level + 1}`
                  : ' • Max Level'}
              </div>
            </div>
          </div>
          <span className="font-mono-num text-xs font-bold text-[#2EE59D]">
            {lvl.progressPct}%
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#2EE59D] transition-all duration-700 ease-out"
            style={{ width: `${animatedXpWidth}%` }}
          />
        </div>

        <div className="font-mono-num text-xs text-[#8E99B0] flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
          <span>
            Strongest Era:{' '}
            <strong className="text-[#F4F7FB]">{insights.strongestEra ?? '—'}</strong>
          </span>
          <span>•</span>
          <span>
            Avg Days Off:{' '}
            <strong className="text-[#F4F7FB]">
              {insights.avgDaysOff !== null ? `${insights.avgDaysOff}d` : '—'}
            </strong>
          </span>
          <span>•</span>
          <span>
            Exact Locks: <strong className="text-[#2EE59D]">{insights.exactLocks}</strong>
          </span>
        </div>
      </div>

      {/* Frictionless "One More" Loop */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onGoUnlimited}
          className="min-h-[50px] px-4 rounded-xl bg-[#161C29] hover:bg-[#1E2638] border border-[#2EE59D]/30 text-[#F4F7FB] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <InfinityIcon className="w-4 h-4 text-[#2EE59D]" />
          <span>Play Unlimited Mode →</span>
        </button>

        <button
          type="button"
          onClick={onGoPacks}
          className="min-h-[50px] px-4 rounded-xl bg-[#161C29] hover:bg-[#1E2638] border border-[#FFB020]/30 text-[#F4F7FB] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <Layers className="w-4 h-4 text-[#FFB020]" />
          <span>Explore Themed Packs →</span>
        </button>
      </div>

      {isArchive && onBackToArchive && (
        <button
          type="button"
          onClick={onBackToArchive}
          className="w-full min-h-[44px] rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-sm font-medium text-[#8E99B0] hover:text-[#F4F7FB] transition-colors"
        >
          ← Back to Archive Calendar
        </button>
      )}

      {/* Tomorrow Teaser Card */}
      {!isArchive && (
        <div className="vault-card rounded-2xl p-4 relative overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FFB020]">
              <EyeOff className="w-3.5 h-3.5" />
              Tomorrow&apos;s Vault Preview
            </span>
            <span className="font-mono-num text-xs font-bold text-[#2EE59D] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatCountdown(countdownMs)}
            </span>
          </div>

          <div className="rounded-xl bg-[#0B0F17] border border-white/[0.07] p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#8E99B0]">Tomorrow&apos;s Boss Round</div>
              <div className="font-display font-bold text-sm sm:text-base text-[#F4F7FB] mt-0.5">
                {tomorrowTeaser.category} • {tomorrowTeaser.decade}
              </div>
              <div className="font-mono-num text-[11px] text-[#8E99B0] mt-0.5">
                Unlocks in {formatCountdown(countdownMs)} (UTC)
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] font-mono-num text-xs text-[#8E99B0]/60 blur-[2px] select-none">
              ???? • ??? • ??
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
