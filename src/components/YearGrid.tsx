import { useMemo } from 'react';
import type { DecadeLabel, DifficultyMode } from '../types/game';
import { DIFFICULTY_CONFIG, getDecadeFromYear } from '../utils/scoring';

interface YearGridProps {
  targetYear: number;
  guesses: number[];
  eliminatedDecades: DecadeLabel[];
  difficulty: DifficultyMode;
  disabled: boolean;
  onSelectYear: (year: number) => void;
}

const DECADE_GROUPS: readonly { label: DecadeLabel; years: readonly number[] }[] = [
  { label: '2000s', years: [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009] },
  { label: '2010s', years: [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019] },
  { label: '2020s', years: [2020, 2021, 2022, 2023, 2024, 2025, 2026] },
];

export function YearGrid({
  targetYear,
  guesses,
  eliminatedDecades,
  difficulty,
  disabled,
  onSelectYear,
}: YearGridProps) {
  const guessedSet = useMemo(() => new Set(guesses), [guesses]);
  const eliminatedSet = useMemo(() => new Set(eliminatedDecades), [eliminatedDecades]);
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const targetDecade = getDecadeFromYear(targetYear);
  const visibleGroups = DECADE_GROUPS.filter(
    (g) => cfg.decades.includes(g.label) || g.label === targetDecade
  );

  return (
    <div className="space-y-2.5" role="group" aria-label="Select release or viral year">
      {visibleGroups.map((group) => {
        const isDecadeEliminated = eliminatedSet.has(group.label);
        return (
          <div key={group.label} className="space-y-1.5">
            <div className="flex items-center gap-2 px-0.5">
              <span
                className={`font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase ${
                  isDecadeEliminated ? 'text-[#93A0B8]/40 line-through' : 'text-[#C2CCE0]'
                }`}
              >
                {group.label}
              </span>
              {isDecadeEliminated && (
                <span className="font-mono-num text-[10px] font-semibold tracking-wider uppercase text-[#FF4D6D]/80">
                  eliminated
                </span>
              )}
              <div className="h-px flex-1 bg-white/[0.1]" />
            </div>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {group.years.map((year) => {
                const wasGuessed = guessedSet.has(year);
                const isNearMiss =
                  wasGuessed &&
                  Math.abs(year - targetYear) <= cfg.yearNearMissWindow &&
                  year !== targetYear;
                const isExact = wasGuessed && year === targetYear;
                const isDisabled = disabled || wasGuessed || isDecadeEliminated;

                let btnClass =
                  'bg-[#192132] border-white/[0.14] text-[#F4F7FB] hover:border-[#34D399]/75 hover:bg-[#202B40]';

                if (isExact) {
                  btnClass = 'bg-[#34D399] border-[#34D399] text-[#05281B] font-bold shadow-[0_0_16px_rgba(52,211,153,0.3)]';
                } else if (isNearMiss) {
                  btnClass =
                    'bg-[#FFB020]/20 border-[#FFB020]/75 text-[#FFB020] animate-near-miss';
                } else if (wasGuessed) {
                  btnClass = 'bg-[#FF4D6D]/16 border-[#FF4D6D]/60 text-[#FF7A91] line-through';
                } else if (isDecadeEliminated) {
                  btnClass =
                    'bg-[#0D1119] border-white/[0.04] text-[#93A0B8]/25 cursor-not-allowed shadow-none';
                }

                return (
                  <button
                    key={year}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onSelectYear(year)}
                    aria-label={`Year ${year}${isDecadeEliminated ? ' eliminated decade' : ''}`}
                    className={`vault-keycap min-h-[44px] rounded-xl border font-mono-num text-sm font-semibold ${btnClass}`}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
