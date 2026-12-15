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
        <span className="font-display font-bold text-sm text-[#F4F7FB]">
          {monthName} {year}
        </span>
        <span className="text-xs font-medium text-[#B4BFD4]">1 shot — tap exact peak day</span>
      </div>

      {/* Sun-Sat header */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_HEADERS.map((wd) => (
          <div
            key={wd}
            className="text-[11px] font-semibold uppercase tracking-wider text-[#93A0B8] py-1"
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
                'bg-[#192132] border-white/[0.14] text-[#F4F7FB] hover:border-[#34D399]/75 hover:bg-[#202B40]';

              if (revealed) {
                if (isExactHit || isTruePeak) {
                  cls =
                    'bg-[#34D399] border-[#34D399] text-[#05281B] font-bold shadow-[0_0_16px_rgba(52,211,153,0.35)]';
                } else if (isUserPick) {
                  const off = Math.abs(day - targetDay);
                  cls =
                    off <= 7
                      ? 'bg-[#FFB020]/25 border-[#FFB020] text-[#FFB020] font-bold'
                      : 'bg-[#FF4D6D]/25 border-[#FF4D6D] text-[#FF7A91] font-bold';
                } else {
                  cls = 'bg-[#0F131C] border-white/[0.05] text-[#93A0B8]/50 shadow-none';
                }
              }

              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled || revealed}
                  onClick={() => onSelectDay(day)}
                  aria-label={`${monthName} ${day}, ${year}${isTruePeak ? ' (True peak day)' : ''}${isUserPick ? ' (Your pick)' : ''}`}
                  className={`vault-keycap min-h-[44px] rounded-xl border font-mono-num text-sm font-semibold flex flex-col items-center justify-center relative ${cls}`}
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
