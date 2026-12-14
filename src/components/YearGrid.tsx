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
          <div key={group.label} className="space-y-1">
            <div className="flex items-center gap-2 px-0.5">
              <span
                className={`font-mono-num text-[10px] font-semibold tracking-widest uppercase ${
                  isDecadeEliminated ? 'text-[#8E99B0]/35 line-through' : 'text-[#8E99B0]/80'
                }`}
              >
                {group.label}
              </span>
              {isDecadeEliminated && (
                <span className="font-mono-num text-[9px] font-semibold tracking-wider uppercase text-[#FF4D6D]/60">
                  eliminated
                </span>
              )}
              <div className="h-px flex-1 bg-white/[0.06]" />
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
                  'bg-[#171C28] border-white/[0.09] text-[#F4F7FB] hover:border-[#2EE59D]/60 hover:bg-[#1C2332] active:scale-[0.97]';

                if (isExact) {
                  btnClass = 'bg-[#2EE59D] border-[#2EE59D] text-[#062B1D] font-bold';
                } else if (isNearMiss) {
                  btnClass =
                    'bg-[#FFB020]/18 border-[#FFB020]/70 text-[#FFB020] animate-near-miss';
                } else if (wasGuessed) {
                  btnClass = 'bg-[#FF4D6D]/16 border-[#FF4D6D]/60 text-[#FF4D6D] line-through';
                } else if (isDecadeEliminated) {
                  btnClass =
                    'bg-[#0D1017] border-white/[0.03] text-[#8E99B0]/25 cursor-not-allowed';
                }

                return (
                  <button
                    key={year}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onSelectYear(year)}
                    aria-label={`Year ${year}${isDecadeEliminated ? ' eliminated decade' : ''}`}
                    className={`min-h-[44px] rounded-xl border font-mono-num text-sm font-semibold transition-all ${btnClass}`}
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
