import { useMemo } from 'react';

interface YearGridProps {
  targetYear: number;
  guesses: number[];
  minValidYear: number;
  maxValidYear: number;
  disabled: boolean;
  onSelectYear: (year: number) => void;
}

const DECADE_GROUPS = [
  { label: '2000s', years: [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009] },
  { label: '2010s', years: [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019] },
  { label: '2020s', years: [2020, 2021, 2022, 2023, 2024, 2025, 2026] },
] as const;

export function YearGrid({
  targetYear,
  guesses,
  minValidYear,
  maxValidYear,
  disabled,
  onSelectYear,
}: YearGridProps) {
  const guessedSet = useMemo(() => new Set(guesses), [guesses]);

  return (
    <div className="space-y-2.5" role="group" aria-label="Select release or viral year 2000 to 2026">
      {DECADE_GROUPS.map((group) => (
        <div key={group.label} className="space-y-1">
          <div className="flex items-center gap-2 px-0.5">
            <span className="font-mono-num text-[10px] font-semibold tracking-widest uppercase text-[#8E99B0]/80">
              {group.label}
            </span>
            <div className="h-px flex-1 bg-white/[0.06]" />
          </div>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {group.years.map((year) => {
              const wasGuessed = guessedSet.has(year);
              const isOutOfRange = year < minValidYear || year > maxValidYear;
              const isNearMiss = wasGuessed && Math.abs(year - targetYear) <= 2 && year !== targetYear;
              const isExact = wasGuessed && year === targetYear;
              const isDisabled = disabled || wasGuessed || isOutOfRange;

              let btnClass =
                'bg-[#171C28] border-white/[0.09] text-[#F4F7FB] hover:border-[#2EE59D]/60 hover:bg-[#1C2332] active:scale-[0.97]';

              if (isExact) {
                btnClass = 'bg-[#2EE59D] border-[#2EE59D] text-[#062B1D] font-bold';
              } else if (isNearMiss) {
                btnClass =
                  'bg-[#FFB020]/18 border-[#FFB020]/70 text-[#FFB020] animate-near-miss';
              } else if (wasGuessed) {
                btnClass = 'bg-[#FF4D6D]/16 border-[#FF4D6D]/60 text-[#FF4D6D] line-through';
              } else if (isOutOfRange) {
                btnClass =
                  'bg-[#0D1017] border-white/[0.03] text-[#8E99B0]/25 cursor-not-allowed';
              }

              return (
                <button
                  key={year}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSelectYear(year)}
                  aria-label={`Year ${year}${isOutOfRange ? ' eliminated' : ''}`}
                  className={`min-h-[44px] rounded-xl border font-mono-num text-sm font-semibold transition-all ${btnClass}`}
                >
                  {year}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
