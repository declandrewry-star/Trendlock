import { getCalendarMatrix, MONTH_FULL, WEEKDAY_HEADERS } from '../utils/date';

interface DayCalendarProps {
  year: number;
  month: number; // 1..12
  targetDay: number;
  dayGuess: number | null;
  revealed: boolean;
  disabled: boolean;
  onSelectDay: (day: number) => void;
}

export function DayCalendar({
  year,
  month,
  targetDay,
  dayGuess,
  revealed,
  disabled,
  onSelectDay,
}: DayCalendarProps) {
  const weeks = getCalendarMatrix(year, month);
  const monthName = MONTH_FULL[month - 1];

  return (
    <div className="space-y-2.5" role="group" aria-label={`Calendar for ${monthName} ${year}`}>
      <div className="flex items-center justify-between px-1">
        <span className="font-display font-semibold text-sm text-[#F4F7FB]">
          {monthName} {year}
        </span>
        <span className="text-xs text-[#8E99B0]">1 shot — tap exact peak day</span>
      </div>

      {/* Sun-Sat header */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_HEADERS.map((wd) => (
          <div
            key={wd}
            className="text-[11px] font-medium uppercase tracking-wider text-[#8E99B0]/75 py-1"
          >
            {wd}
          </div>
        ))}
      </div>

      {/* Calendar days */}
      <div className="space-y-1">
        {weeks.map((week, wIdx) => (
          <div key={wIdx} className="grid grid-cols-7 gap-1">
            {week.map((day, dIdx) => {
              if (day === null) {
                return <div key={`empty-${wIdx}-${dIdx}`} className="min-h-[44px]" />;
              }

              const isUserPick = dayGuess === day;
              const isTruePeak = revealed && day === targetDay;
              const isExactHit = isUserPick && isTruePeak;

              let cls =
                'bg-[#171C28] border-white/[0.09] text-[#F4F7FB] hover:border-[#2EE59D]/70 hover:bg-[#1C2332] active:scale-[0.96]';

              if (revealed) {
                if (isExactHit || isTruePeak) {
                  cls =
                    'bg-[#2EE59D] border-[#2EE59D] text-[#062B1D] font-bold shadow-[0_0_16px_rgba(46,229,157,0.35)]';
                } else if (isUserPick) {
                  const off = Math.abs(day - targetDay);
                  cls =
                    off <= 7
                      ? 'bg-[#FFB020]/25 border-[#FFB020] text-[#FFB020] font-bold'
                      : 'bg-[#FF4D6D]/25 border-[#FF4D6D] text-[#FF4D6D] font-bold';
                } else {
                  cls = 'bg-[#0F131C] border-white/[0.04] text-[#8E99B0]/45';
                }
              }

              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled || revealed}
                  onClick={() => onSelectDay(day)}
                  aria-label={`${monthName} ${day}, ${year}${isTruePeak ? ' (True peak day)' : ''}${isUserPick ? ' (Your pick)' : ''}`}
                  className={`min-h-[44px] rounded-xl border font-mono-num text-sm font-semibold transition-all flex flex-col items-center justify-center relative ${cls}`}
                >
                  <span>{day}</span>
                  {revealed && isTruePeak && !isExactHit && (
                    <span className="text-[8px] leading-none font-bold uppercase tracking-tighter">
                      PEAK
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
