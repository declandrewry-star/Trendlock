import { Lock } from 'lucide-react';
import { useMemo } from 'react';
import type { DecadeLabel, DifficultyMode } from '../types/game';
import { DIFFICULTY_CONFIG, getDecadeFromYear, MAX_YEAR } from '../utils/scoring';

interface YearGridProps {
  targetYear: number;
  guesses: number[];
  eliminatedDecades: DecadeLabel[];
  difficulty: DifficultyMode;
  disabled: boolean;
  onSelectYear: (year: number) => void;
}

const YEARS_2000S = [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009] as const;
const YEARS_2010S = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019] as const;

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
  const top2020sYear = Math.min(2029, Math.max(MAX_YEAR, targetYear));
  const decadeGroups: readonly { label: DecadeLabel; years: readonly number[] }[] = [
    { label: '2000s', years: YEARS_2000S },
    { label: '2010s', years: YEARS_2010S },
    {
      label: '2020s',
      years: Array.from({ length: top2020sYear - 2020 + 1 }, (_, i) => 2020 + i),
    },
  ];
  const visibleGroups = decadeGroups.filter(
    (g) => cfg.decades.includes(g.label) || g.label === targetDecade
  );

  return (
    <div className="space-y-2.5" role="group" aria-label="Enter year code on safe keypad">
      {visibleGroups.map((group) => {
        const isDecadeEliminated = eliminatedSet.has(group.label);
        return (
          <div
            key={group.label}
            className={`space-y-1.5 rounded-xl p-1.5 transition-colors ${
              isDecadeEliminated
                ? 'sector-locked-bg border border-[#EF4444]/20'
                : ''
            }`}
          >
            <div className="flex items-center gap-2 px-0.5">
              <span
                className={`font-mono-num text-[10px] font-bold tracking-[0.14em] uppercase ${
                  isDecadeEliminated ? 'text-[#EF4444]/70 line-through' : 'text-[#B8C0CC]'
                }`}
              >
                SECTOR {group.label}
              </span>
              {isDecadeEliminated && (
                <span className="inline-flex items-center gap-1 font-mono-num text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-[#EF4444]/15 text-[#FCA5A5] border border-[#EF4444]/30">
                  <Lock className="w-2.5 h-2.5" />
                  LOCKED OUT
                </span>
              )}
              <div className="h-px flex-1 bg-[#272C36]" />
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
                  'bg-[#1E222B] border-[#323846] text-[#F1F3F5] hover:border-[#22C55E]/70 hover:bg-[#252A35]';
                let ledClass = 'bg-[#4B5563]/40';

                if (isExact) {
                  btnClass =
                    'bg-[#22C55E] border-[#22C55E] text-[#052010] font-bold shadow-[0_0_14px_rgba(34,197,94,0.3)]';
                  ledClass = 'bg-[#052010]';
                } else if (isNearMiss) {
                  btnClass =
                    'bg-[#F59E0B]/18 border-[#F59E0B]/75 text-[#FBBF24] animate-near-miss';
                  ledClass = 'bg-[#F59E0B] shadow-[0_0_5px_#F59E0B]';
                } else if (wasGuessed) {
                  btnClass =
                    'bg-[#EF4444]/15 border-[#EF4444]/60 text-[#FCA5A5] line-through animate-keypad-shake';
                  ledClass = 'bg-[#EF4444] shadow-[0_0_5px_#EF4444]';
                } else if (isDecadeEliminated) {
                  btnClass =
                    'bg-[#0D0F13] border-[#1F232B] text-[#6B7280]/30 cursor-not-allowed shadow-none';
                  ledClass = 'bg-transparent';
                }

                return (
                  <button
                    key={year}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onSelectYear(year)}
                    aria-label={`Year ${year}${isDecadeEliminated ? ' sector locked' : ''}`}
                    className={`vault-keycap relative min-h-[44px] rounded-lg border font-mono-num text-sm font-semibold ${btnClass}`}
                  >
                    <span className={`absolute top-1.5 right-1.5 w-1 h-1 rounded-full ${ledClass}`} />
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
