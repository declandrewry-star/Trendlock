import { Sparkles } from 'lucide-react';
import { MONTH_SHORT } from '../utils/date';

interface MonthGridProps {
  targetMonth: number; // 1..12
  guesses: number[];
  nearMissWindow: number;
  coTrendingRevealed: boolean;
  coTrending: [string, string];
  disabled: boolean;
  onSelectMonth: (month: number) => void;
}

export function MonthGrid({
  targetMonth,
  guesses,
  nearMissWindow,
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
          className="animate-clue-slide rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 p-3"
          role="region"
          aria-label="Co-Trending Bonus Clue"
        >
          <div className="flex items-center gap-1.5 text-[10px] font-mono-num font-bold text-[#FBBF24] uppercase tracking-[0.14em] mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>INTEL // ALSO TRENDING AROUND THEN</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-1.5">
            {coTrending.map((topic) => (
              <span
                key={topic}
                className="flex-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[#0E1014] border border-[#2B303B] text-[#F1F3F5] leading-snug"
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
        aria-label="Select month code January to December"
      >
        {MONTH_SHORT.map((label, idx) => {
          const monthNum = idx + 1;
          const wasGuessed = guessedSet.has(monthNum);
          const isNearMiss =
            wasGuessed &&
            Math.abs(monthNum - targetMonth) <= nearMissWindow &&
            monthNum !== targetMonth;
          const isExact = wasGuessed && monthNum === targetMonth;
          const isDisabled = disabled || wasGuessed;

          let cls =
            'bg-[#1E222B] border-[#323846] text-[#F1F3F5] hover:border-[#22C55E]/70 hover:bg-[#252A35]';
          let ledClass = 'bg-[#4B5563]/40';

          if (isExact) {
            cls =
              'bg-[#22C55E] border-[#22C55E] text-[#052010] font-bold shadow-[0_0_14px_rgba(34,197,94,0.3)]';
            ledClass = 'bg-[#052010]';
          } else if (isNearMiss) {
            cls = 'bg-[#F59E0B]/18 border-[#F59E0B]/75 text-[#FBBF24] animate-near-miss';
            ledClass = 'bg-[#F59E0B] shadow-[0_0_5px_#F59E0B]';
          } else if (wasGuessed) {
            cls =
              'bg-[#EF4444]/15 border-[#EF4444]/60 text-[#FCA5A5] line-through animate-keypad-shake';
            ledClass = 'bg-[#EF4444] shadow-[0_0_5px_#EF4444]';
          }

          return (
            <button
              key={label}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelectMonth(monthNum)}
              aria-label={`Month ${label}`}
              className={`vault-keycap relative min-h-[48px] rounded-lg border font-mono-num text-sm sm:text-base font-semibold tracking-wider ${cls}`}
            >
              <span className={`absolute top-1.5 right-1.5 w-1 h-1 rounded-full ${ledClass}`} />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
