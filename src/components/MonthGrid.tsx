import { Sparkles } from 'lucide-react';
import { MONTH_SHORT } from '../utils/date';

interface MonthGridProps {
  targetMonth: number; // 1..12
  guesses: number[];
  minValidMonth: number;
  maxValidMonth: number;
  coTrendingRevealed: boolean;
  coTrending: [string, string];
  disabled: boolean;
  onSelectMonth: (month: number) => void;
}

export function MonthGrid({
  targetMonth,
  guesses,
  minValidMonth,
  maxValidMonth,
  coTrendingRevealed,
  coTrending,
  disabled,
  onSelectMonth,
}: MonthGridProps) {
  const guessedSet = new Set(guesses);

  return (
    <div className="space-y-3">
      {coTrendingRevealed && (
        <div
          className="animate-clue-slide rounded-xl bg-[#FFB020]/10 border border-[#FFB020]/30 p-3"
          role="region"
          aria-label="Co-Trending Bonus Clue"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FFB020] uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Co-Trending That Same Week</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {coTrending.map((topic) => (
              <span
                key={topic}
                className="text-xs sm:text-sm font-medium px-2.5 py-1 rounded-lg bg-[#090B10]/70 border border-[#FFB020]/25 text-[#F4F7FB]"
              >
                {topic}
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        className="grid grid-cols-3 gap-2"
        role="group"
        aria-label="Select month January to December"
      >
        {MONTH_SHORT.map((label, idx) => {
          const monthNum = idx + 1;
          const wasGuessed = guessedSet.has(monthNum);
          const isOutOfRange = monthNum < minValidMonth || monthNum > maxValidMonth;
          const isNearMiss =
            wasGuessed && Math.abs(monthNum - targetMonth) === 1 && monthNum !== targetMonth;
          const isExact = wasGuessed && monthNum === targetMonth;
          const isDisabled = disabled || wasGuessed || isOutOfRange;

          let cls =
            'bg-[#171C28] border-white/[0.09] text-[#F4F7FB] hover:border-[#2EE59D]/60 hover:bg-[#1C2332] active:scale-[0.97]';

          if (isExact) {
            cls = 'bg-[#2EE59D] border-[#2EE59D] text-[#062B1D] font-bold';
          } else if (isNearMiss) {
            cls = 'bg-[#FFB020]/18 border-[#FFB020]/70 text-[#FFB020] animate-near-miss';
          } else if (wasGuessed) {
            cls = 'bg-[#FF4D6D]/16 border-[#FF4D6D]/60 text-[#FF4D6D] line-through';
          } else if (isOutOfRange) {
            cls = 'bg-[#0D1017] border-white/[0.03] text-[#8E99B0]/25 cursor-not-allowed';
          }

          return (
            <button
              key={label}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelectMonth(monthNum)}
              aria-label={`Month ${label}${isOutOfRange ? ' eliminated' : ''}`}
              className={`min-h-[48px] rounded-xl border font-mono-num text-sm sm:text-base font-semibold tracking-wider transition-all ${cls}`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
