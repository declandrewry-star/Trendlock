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
          className="animate-clue-slide rounded-xl bg-gradient-to-b from-[#FFB020]/14 to-[#FFB020]/6 border border-[#FFB020]/35 p-3 shadow-[inset_0_1px_0_rgba(255,176,32,0.2)]"
          role="region"
          aria-label="Co-Trending Bonus Clue"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-mono-num font-bold text-[#FFB020] uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Also Trending Around Then</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-1.5">
            {coTrending.map((topic) => (
              <span
                key={topic}
                className="flex-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[#090C13]/90 border border-white/[0.1] text-[#F4F7FB] leading-snug"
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
          const isNearMiss =
            wasGuessed &&
            Math.abs(monthNum - targetMonth) <= nearMissWindow &&
            monthNum !== targetMonth;
          const isExact = wasGuessed && monthNum === targetMonth;
          const isDisabled = disabled || wasGuessed;

          let cls =
            'bg-[#192132] border-white/[0.14] text-[#F4F7FB] hover:border-[#34D399]/75 hover:bg-[#202B40]';

          if (isExact) {
            cls = 'bg-[#34D399] border-[#34D399] text-[#05281B] font-bold shadow-[0_0_16px_rgba(52,211,153,0.3)]';
          } else if (isNearMiss) {
            cls = 'bg-[#FFB020]/20 border-[#FFB020]/75 text-[#FFB020] animate-near-miss';
          } else if (wasGuessed) {
            cls = 'bg-[#FF4D6D]/16 border-[#FF4D6D]/60 text-[#FF7A91] line-through';
          }

          return (
            <button
              key={label}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelectMonth(monthNum)}
              aria-label={`Month ${label}`}
              className={`vault-keycap min-h-[48px] rounded-xl border font-mono-num text-sm sm:text-base font-semibold tracking-wider ${cls}`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
