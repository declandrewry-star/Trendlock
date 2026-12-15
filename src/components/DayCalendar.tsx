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
    <div className="space-y-2" role="group" aria-label={`Calendar keypad for ${monthName} ${year}`}>
      <div className="flex items-center justify-between px-1">
        <span className="font-mono-num font-bold text-xs uppercase tracking-[0.12em] text-[#F1F3F5]">
          {monthName} {year}
        </span>
        <span className="font-mono-num text-[11px] text-[#B8C0CC]">FINAL PIN — 1 SHOT</span>
      </div>

      {/* Sun-Sat header */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_HEADERS.map((wd) => (
          <div
            key={wd}
            className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#8B95A5] py-1"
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
                'bg-[#1E222B] border-[#323846] text-[#F1F3F5] hover:border-[#22C55E]/75 hover:bg-[#252A35]';

              if (revealed) {
                if (isExactHit || isTruePeak) {
                  cls =
                    'bg-[#22C55E] border-[#22C55E] text-[#052010] font-bold shadow-[0_0_14px_rgba(34,197,94,0.35)]';
                } else if (isUserPick) {
                  const off = Math.abs(day - targetDay);
                  cls =
                    off <= 7
                      ? 'bg-[#F59E0B]/25 border-[#F59E0B] text-[#FBBF24] font-bold'
                      : 'bg-[#EF4444]/25 border-[#EF4444] text-[#FCA5A5] font-bold';
                } else {
                  cls = 'bg-[#101216] border-[#1F232B] text-[#6B7280]/45 shadow-none';
                }
              }

              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled || revealed}
                  onClick={() => onSelectDay(day)}
                  aria-label={`${monthName} ${day}, ${year}${isTruePeak ? ' (True peak day)' : ''}${isUserPick ? ' (Your pick)' : ''}`}
                  className={`vault-keycap min-h-[44px] rounded-lg border font-mono-num text-sm font-semibold flex flex-col items-center justify-center relative ${cls}`}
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
