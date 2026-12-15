import { Check, Crown, Film, Flame, Gamepad2, Globe, Lightbulb, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DifficultyMode, RoundProgress, TrendCategory, TrendEntry } from '../types/game';
import { parseUTCDate } from '../utils/date';
import {
  DIFFICULTY_CONFIG,
  getPotentialDayScore,
  getPotentialMonthScore,
  getPotentialYearScore,
  pickDecadeToEliminate,
  scoreDayGuess,
  scoreMonthGuess,
  scoreYearGuess,
} from '../utils/scoring';
import { soundEngine } from '../utils/sound';
import { DateTumbler } from './DateTumbler';
import { DayCalendar } from './DayCalendar';
import { MonthGrid } from './MonthGrid';
import { RoundSummary } from './RoundSummary';
import { YearGrid } from './YearGrid';

interface GameBoardProps {
  trend: TrendEntry;
  round: RoundProgress;
  difficulty: DifficultyMode;
  totalRounds: number; // 5 for gauntlet, 1 for unlimited
  gauntletScore: number;
  labelPrefix?: string; // e.g., "Round 1 of 5" or "Trend #12"
  showTutorialTip: boolean;
  ctaLabel: string;
  onUpdateRound: (updatedRound: RoundProgress, justCompleted: boolean) => void;
  onAdvanceNext: () => void;
}

export function GameBoard({
  trend,
  round,
  difficulty,
  totalRounds,
  gauntletScore,
  labelPrefix,
  showTutorialTip,
  ctaLabel,
  onUpdateRound,
  onAdvanceNext,
}: GameBoardProps) {
  const [feedbackBanner, setFeedbackBanner] = useState<{
    text: string;
    tone: 'mint' | 'amber' | 'coral';
  } | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const timerRef = useRef<number | null>(null);

  const cfg = DIFFICULTY_CONFIG[difficulty];
  const { year: targetYear, month: targetMonth, day: targetDay } = parseUTCDate(trend.date);

  useEffect(() => {
    setFeedbackBanner(null);
    setIsTransitioning(false);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [trend.id, round.roundIndex]);

  const triesInfo = (() => {
    if (round.stage === 'year') {
      const left = Math.max(0, cfg.maxYearTries - round.yearGuesses.length);
      return {
        total: cfg.maxYearTries,
        left,
        potential: getPotentialYearScore(round.yearGuesses.length, round.isBoss),
      };
    }
    if (round.stage === 'month') {
      const left = Math.max(0, cfg.maxMonthTries - round.monthGuesses.length);
      return {
        total: cfg.maxMonthTries,
        left,
        potential: getPotentialMonthScore(round.monthGuesses.length, round.isBoss, difficulty),
      };
    }
    if (round.stage === 'day') {
      return {
        total: 1,
        left: 1,
        potential: getPotentialDayScore(round.isBoss),
      };
    }
    return { total: 0, left: 0, potential: 0 };
  })();

  const coachTip = (() => {
    if (!showTutorialTip) return null;
    if (round.stage === 'year') {
      return 'Tap the year — each miss eliminates a wrong decade. Yellow = close, and Try 3 scores proximity points!';
    }
    if (round.stage === 'month') {
      return cfg.revealClueOnMonthStart
        ? 'Now pick the month using the Co-Trending clues below — yellow means you’re close!'
        : 'Now pick the month! Miss once to reveal what else was trending that week.';
    }
    if (round.stage === 'day') {
      return 'Final lock: tap the exact day on the calendar. Closer = more points!';
    }
    return null;
  })();

  function scheduleStageTransition(nextRoundState: RoundProgress) {
    setIsTransitioning(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      onUpdateRound(nextRoundState, false);
      setFeedbackBanner(null);
      setIsTransitioning(false);
    }, 450);
  }

  function handleYearGuess(guessYear: number) {
    if (isTransitioning || round.stage !== 'year') return;
    soundEngine.playTap();

    const nextGuesses = [...round.yearGuesses, guessYear];
    const attemptNumber = nextGuesses.length;
    const res = scoreYearGuess(guessYear, targetYear, attemptNumber, round.isBoss, difficulty);

    if (res.correct) {
      soundEngine.playLock(res.tone ?? 'mint');
      setFeedbackBanner({
        text: `🔓 Year Locked: ${targetYear} (+${res.score} pts)`,
        tone: res.tone === 'amber' ? 'amber' : 'mint',
      });
      const updated: RoundProgress = {
        ...round,
        yearGuesses: nextGuesses,
        yearLocked: targetYear,
        yearScore: res.score,
        yearTone: res.tone,
        yearDirectionHint: null,
        coTrendingRevealed: round.coTrendingRevealed || cfg.revealClueOnMonthStart,
        stage: 'month',
      };
      // Update immediately with guesses, then unlock Month after brief snap
      onUpdateRound({ ...updated, stage: 'year' }, false);
      scheduleStageTransition(updated);
      return;
    }

    // Wrong year guess: 1st & 2nd misses eliminate one wrong decade; 3rd try awards proximity points
    const prevEliminated = round.eliminatedDecades ?? [];
    const newlyEliminated = pickDecadeToEliminate(
      guessYear,
      targetYear,
      prevEliminated,
      difficulty
    );
    const nextEliminated = newlyEliminated
      ? [...prevEliminated, newlyEliminated]
      : prevEliminated;

    if (attemptNumber >= cfg.maxYearTries) {
      const finalTone: 'amber' | 'coral' = res.score > 0 ? 'amber' : 'coral';
      soundEngine.playLock(finalTone);
      setFeedbackBanner({
        text:
          res.score > 0
            ? `Year: ${targetYear} (+${res.score} pts proximity)`
            : `Year revealed: ${targetYear} (+0 pts)`,
        tone: finalTone,
      });
      const updated: RoundProgress = {
        ...round,
        yearGuesses: nextGuesses,
        yearLocked: targetYear,
        yearScore: res.score,
        yearTone: finalTone,
        yearDirectionHint: null,
        eliminatedDecades: nextEliminated,
        coTrendingRevealed: round.coTrendingRevealed || cfg.revealClueOnMonthStart,
        stage: 'month',
      };
      onUpdateRound({ ...updated, stage: 'year' }, false);
      scheduleStageTransition(updated);
      return;
    }

    if (res.nearMiss) soundEngine.playNearMiss();
    else soundEngine.playMiss();

    setFeedbackBanner(null);

    onUpdateRound(
      {
        ...round,
        yearGuesses: nextGuesses,
        yearDirectionHint: null,
        eliminatedDecades: nextEliminated,
      },
      false
    );
  }

  function handleMonthGuess(guessMonth: number) {
    if (isTransitioning || round.stage !== 'month') return;
    soundEngine.playTap();

    const nextGuesses = [...round.monthGuesses, guessMonth];
    const attemptNumber = nextGuesses.length;
    const res = scoreMonthGuess(guessMonth, targetMonth, attemptNumber, round.isBoss, difficulty);

    if (res.correct) {
      soundEngine.playLock(res.tone ?? 'mint');
      setFeedbackBanner({
        text: `🔓 Month Locked (+${res.score} pts)`,
        tone: res.tone === 'amber' ? 'amber' : 'mint',
      });
      const updated: RoundProgress = {
        ...round,
        monthGuesses: nextGuesses,
        monthLocked: targetMonth,
        monthScore: res.score,
        monthTone: res.tone,
        monthDirectionHint: null,
        stage: 'day',
      };
      onUpdateRound({ ...updated, stage: 'month' }, false);
      scheduleStageTransition(updated);
      return;
    }

    // Wrong month guess — color-only feedback (no earlier/later or months-away text)
    if (attemptNumber >= cfg.maxMonthTries) {
      soundEngine.playLock('coral');
      setFeedbackBanner({
        text: `Month revealed (+0 pts)`,
        tone: 'coral',
      });
      const updated: RoundProgress = {
        ...round,
        monthGuesses: nextGuesses,
        monthLocked: targetMonth,
        monthScore: 0,
        monthTone: 'coral',
        monthDirectionHint: null,
        coTrendingRevealed: true,
        stage: 'day',
      };
      onUpdateRound({ ...updated, stage: 'month' }, false);
      scheduleStageTransition(updated);
      return;
    }

    if (res.nearMiss) soundEngine.playNearMiss();
    else soundEngine.playMiss();

    setFeedbackBanner(null);

    onUpdateRound(
      {
        ...round,
        monthGuesses: nextGuesses,
        monthDirectionHint: null,
        coTrendingRevealed: true,
      },
      false
    );
  }

  function handleDayGuess(guessDay: number) {
    if (isTransitioning || round.stage !== 'day') return;
    const res = scoreDayGuess(guessDay, targetDay, round.isBoss, difficulty);
    soundEngine.playLock(res.tone);

    const totalRoundScore = round.yearScore + round.monthScore + res.score;
    const completedRound: RoundProgress = {
      ...round,
      dayGuess: guessDay,
      dayScore: res.score,
      dayTone: res.tone,
      daysOff: res.daysOff,
      totalRoundScore,
      coTrendingRevealed: true,
      completed: true,
      stage: 'round_summary',
    };
    onUpdateRound(completedRound, true);
  }

  const cardClass = round.isBoss ? 'vault-card-boss' : 'vault-card';

  return (
    <section className="space-y-2.5" aria-live="polite">
      {/* Top Progress + Live Score Row */}
      {totalRounds > 1 && (
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div className="flex items-center gap-1.5 flex-1" aria-label="Round progress">
            {Array.from({ length: totalRounds }, (_, idx) => {
              const isCurrent = idx === round.roundIndex && !round.completed;
              const isPast = idx < round.roundIndex || (idx === round.roundIndex && round.completed);
              const isBossBar = idx === 4;
              return (
                <div
                  key={idx}
                  className={`h-6 flex-1 rounded-lg border font-mono-num text-[11px] font-bold flex items-center justify-center gap-1 transition-all duration-300 ${
                    isPast
                      ? isBossBar
                        ? 'bg-[#FFB020] border-[#FFB020] text-[#281600] shadow-[0_0_12px_rgba(255,176,32,0.3)]'
                        : 'bg-[#34D399] border-[#34D399] text-[#05281B] shadow-[0_0_12px_rgba(52,211,153,0.25)]'
                      : isCurrent
                      ? isBossBar
                        ? 'bg-[#FFB020]/18 border-[#FFB020] text-[#FFB020] shadow-[0_0_12px_rgba(255,176,32,0.2)]'
                        : 'bg-[#34D399]/18 border-[#34D399] text-[#34D399] shadow-[0_0_12px_rgba(52,211,153,0.18)]'
                      : 'bg-[#141A28] border-white/[0.12] text-[#93A0B8]'
                  }`}
                >
                  {isPast ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                  ) : isBossBar ? (
                    <Crown className="w-3 h-3" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="font-mono-num text-xs font-bold text-[#F4F7FB] shrink-0 bg-[#121723] border border-white/[0.1] px-2.5 py-1 rounded-lg">
            <span className="text-[#93A0B8] font-medium mr-1">Score</span>
            <span className="text-[#34D399]">{gauntletScore.toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* Main Vault Puzzle Card */}
      <div className={`${cardClass} rounded-2xl p-3.5 sm:p-5 space-y-3`}>
        {/* Breadcrumb Row: Theme Badge (with icon) + Round Number | Tries + Potential */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            {(() => {
              const themeMeta: Record<
                TrendCategory,
                { icon: typeof Flame; cls: string }
              > = {
                'Memes & Internet': {
                  icon: Flame,
                  cls: 'bg-[#34D399]/12 text-[#34D399] border-[#34D399]/30',
                },
                'Pop Culture & Movies': {
                  icon: Film,
                  cls: 'bg-[#FFB020]/12 text-[#FFB020] border-[#FFB020]/30',
                },
                'Sports & Gaming': {
                  icon: Gamepad2,
                  cls: 'bg-sky-400/12 text-sky-300 border-sky-400/30',
                },
                'News & Tech': {
                  icon: Globe,
                  cls: 'bg-rose-400/12 text-rose-300 border-rose-400/30',
                },
              };
              const meta = themeMeta[trend.category];
              const ThemeIcon = meta.icon;
              return (
                <span
                  className={`inline-flex items-center gap-1.5 font-display font-semibold text-[11px] sm:text-xs px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border truncate ${meta.cls}`}
                >
                  <ThemeIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{trend.category}</span>
                </span>
              );
            })()}
            {round.isBoss ? (
              <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-[#FFB020]/16 text-[#FFB020] border border-[#FFB020]/40 shrink-0">
                <Crown className="w-3 h-3" />
                BOSS
              </span>
            ) : (
              <span className="font-mono-num font-semibold text-[11px] text-[#93A0B8] shrink-0">
                {labelPrefix ?? `R${round.roundIndex + 1}/${totalRounds}`}
              </span>
            )}
          </div>

          {round.stage !== 'round_summary' && (
            <div className="flex items-center gap-2 font-mono-num shrink-0">
              <div className="flex items-center gap-1" title="Tries remaining in current stage">
                <span className="text-[11px] text-[#93A0B8] hidden sm:inline">Tries</span>
                <span className="flex items-center gap-1" aria-label={`${triesInfo.left} tries remaining`}>
                  {Array.from({ length: triesInfo.total }, (_, i) => (
                    <span
                      key={i}
                      className={`w-2 h-2 rounded-full transition-colors ${
                        i < triesInfo.left ? 'bg-[#34D399] shadow-[0_0_6px_rgba(52,211,153,0.5)]' : 'bg-white/15'
                      }`}
                    />
                  ))}
                </span>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#34D399]/12 text-[#34D399] border border-[#34D399]/30">
                +{triesInfo.potential}
              </span>
            </div>
          )}
        </div>

        {/* Elevated Event Prompt Stage */}
        <div className="py-2 sm:py-2.5 px-2 border-y border-white/[0.07] bg-white/[0.015] rounded-xl">
          <h1 className="font-display font-bold text-[21px] sm:text-[26px] leading-snug tracking-tight text-[#F8FAFC] text-center text-balance">
            {trend.title}
          </h1>
        </div>

        {/* Signature 3-Tumbler Date Lock */}
        <DateTumbler
          stage={round.stage}
          yearLocked={round.yearLocked}
          yearTone={round.yearTone}
          monthLocked={round.monthLocked}
          monthTone={round.monthTone}
          dayDisplay={round.completed ? targetDay : round.dayGuess}
          dayTone={round.dayTone}
        />

        {/* First-Time Coach Banner (Round 1 only) */}
        {coachTip && (
          <div className="flex items-start gap-2 rounded-xl bg-[#34D399]/[0.07] border border-[#34D399]/20 px-3 py-2 text-xs text-[#D5E1F2]">
            <Lightbulb className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
            <span>{coachTip}</span>
          </div>
        )}

        {/* Active Guess Feedback Pill */}
        {feedbackBanner && (
          <div
            className={`text-center font-mono-num text-xs sm:text-sm font-bold px-3 py-2 rounded-xl border ${
              feedbackBanner.tone === 'mint'
                ? 'bg-[#2EE59D]/15 border-[#2EE59D]/40 text-[#2EE59D]'
                : feedbackBanner.tone === 'amber'
                ? 'bg-[#FFB020]/15 border-[#FFB020]/40 text-[#FFB020]'
                : 'bg-[#FF4D6D]/15 border-[#FF4D6D]/40 text-[#FF4D6D]'
            }`}
          >
            {feedbackBanner.text}
          </div>
        )}

        {/* Stage Active Input */}
        {round.stage === 'year' && (
          <YearGrid
            targetYear={targetYear}
            guesses={round.yearGuesses}
            eliminatedDecades={round.eliminatedDecades ?? []}
            difficulty={difficulty}
            disabled={isTransitioning}
            onSelectYear={handleYearGuess}
          />
        )}

        {round.stage === 'month' && (
          <MonthGrid
            targetMonth={targetMonth}
            guesses={round.monthGuesses}
            nearMissWindow={cfg.monthNearMissWindow}
            coTrendingRevealed={round.coTrendingRevealed || cfg.revealClueOnMonthStart}
            coTrending={trend.coTrending}
            disabled={isTransitioning}
            onSelectMonth={handleMonthGuess}
          />
        )}

        {round.stage === 'day' && (
          <div className="space-y-3">
            {(round.coTrendingRevealed || cfg.revealClueOnMonthStart) && (
              <div
                className="rounded-xl bg-gradient-to-b from-[#FFB020]/12 to-[#FFB020]/6 border border-[#FFB020]/30 p-3 shadow-[inset_0_1px_0_rgba(255,176,32,0.18)]"
                role="region"
                aria-label="Co-Trending Bonus Clue"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num font-semibold text-[#FFB020] uppercase tracking-wider mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Also Trending Around Then</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-1.5">
                  {trend.coTrending.map((topic) => (
                    <span
                      key={topic}
                      className="flex-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[#090C13]/85 border border-white/[0.08] text-[#F4F7FB] leading-snug"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <DayCalendar
              year={targetYear}
              month={targetMonth}
              targetDay={targetDay}
              dayGuess={round.dayGuess}
              revealed={round.completed}
              disabled={isTransitioning}
              onSelectDay={handleDayGuess}
            />
          </div>
        )}

        {round.stage === 'round_summary' && (
          <div className="space-y-3">
            <DayCalendar
              year={targetYear}
              month={targetMonth}
              targetDay={targetDay}
              dayGuess={round.dayGuess}
              revealed={true}
              disabled={true}
              onSelectDay={() => {}}
            />
            <RoundSummary
              trend={trend}
              round={round}
              ctaLabel={ctaLabel}
              onNext={onAdvanceNext}
            />
          </div>
        )}
      </div>
    </section>
  );
}
