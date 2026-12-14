import { ArrowRight, CalendarCheck2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { RoundProgress, TrendEntry } from '../types/game';
import { formatDisplayDate, MONTH_SHORT } from '../utils/date';
import { scoreDayGuess } from '../utils/scoring';

interface RoundSummaryProps {
  trend: TrendEntry;
  round: RoundProgress;
  ctaLabel: string;
  onNext: () => void;
}

export function RoundSummary({
  trend,
  round,
  ctaLabel,
  onNext,
}: RoundSummaryProps) {
  const [displayScore, setDisplayScore] = useState(0);
  const targetDay = Number(trend.date.slice(8, 10));
  const targetMonth = Number(trend.date.slice(5, 7));
  const dayEval = scoreDayGuess(
    round.dayGuess ?? targetDay,
    targetDay,
    round.isBoss
  );

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const duration = 420;
    const target = round.totalRoundScore;

    function tick(now: number) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [round.totalRoundScore]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNext]);

  const toneBadge =
    dayEval.tone === 'mint'
      ? 'bg-[#2EE59D]/15 text-[#2EE59D] border-[#2EE59D]/40'
      : dayEval.tone === 'amber'
      ? 'bg-[#FFB020]/15 text-[#FFB020] border-[#FFB020]/40'
      : 'bg-[#FF4D6D]/15 text-[#FF4D6D] border-[#FF4D6D]/40';

  const monthShort = MONTH_SHORT[targetMonth - 1];

  return (
    <div className="space-y-3.5 animate-clue-slide">
      {/* Callout + Full Date */}
      <div className="rounded-xl bg-[#0C1018] border border-white/[0.08] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`font-mono-num text-xs font-bold px-2.5 py-1 rounded-full border ${toneBadge}`}
          >
            {dayEval.callout}
          </span>
          <span className="font-mono-num text-xl font-bold text-[#2EE59D]">
            +{displayScore.toLocaleString()} pts
          </span>
        </div>

        <div className="flex items-center gap-2 text-sm text-[#F4F7FB] font-semibold">
          <CalendarCheck2 className="w-4 h-4 text-[#2EE59D] shrink-0" />
          <span>Peak Date: {formatDisplayDate(trend.date)}</span>
        </div>

        {round.dayGuess !== null && round.daysOff !== null && round.daysOff > 0 && (
          <p className="font-mono-num text-xs text-[#8E99B0]">
            Your pick: {monthShort} {round.dayGuess} • Actual peak: {monthShort} {targetDay} ({round.daysOff}{' '}
            {round.daysOff === 1 ? 'day' : 'days'} off)
          </p>
        )}

        <p className="text-sm leading-relaxed text-[#F4F7FB]/90">{trend.blurb}</p>

        {/* Co-Trending Pills */}
        <div className="pt-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8E99B0] mb-1.5">
            <Sparkles className="w-3 h-3 text-[#FFB020]" />
            <span>Same-Week Co-Trending</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {trend.coTrending.map((tag) => (
              <span
                key={tag}
                className="text-xs px-2.5 py-1 rounded-lg bg-[#161B27] border border-white/[0.08] text-[#F4F7FB]/90"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Mini Score Breakdown */}
      <div className="rounded-xl bg-[#0C1018]/80 border border-white/[0.06] px-3 py-2.5 text-center font-mono-num text-xs sm:text-sm text-[#8E99B0]">
        Year <span className="text-[#F4F7FB] font-semibold">+{round.yearScore}</span>
        <span className="mx-1.5 text-white/25">•</span>
        Month <span className="text-[#F4F7FB] font-semibold">+{round.monthScore}</span>
        <span className="mx-1.5 text-white/25">•</span>
        Day <span className="text-[#F4F7FB] font-semibold">+{round.dayScore}</span>
        <span className="mx-1.5 text-white/25">=</span>
        <span className="text-[#2EE59D] font-bold">+{round.totalRoundScore} pts</span>
      </div>

      {/* CTA */}
      <button
        type="button"
        onClick={onNext}
        className="w-full min-h-[48px] rounded-xl bg-[#2EE59D] hover:bg-[#3df0aa] active:scale-[0.99] text-[#062B1D] font-display font-bold text-base flex items-center justify-center gap-2 transition-all shadow-[0_6px_24px_rgba(46,229,157,0.25)]"
      >
        <span>{ctaLabel}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
