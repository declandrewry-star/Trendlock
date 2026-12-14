import type { Stage, TumblerTone } from '../types/game';
import { MONTH_SHORT } from '../utils/date';

interface DateTumblerProps {
  stage: Stage;
  yearLocked: number | null;
  yearTone: TumblerTone | null;
  monthLocked: number | null;
  monthTone: TumblerTone | null;
  dayDisplay: number | null;
  dayTone: TumblerTone | null;
}

function slotClasses(
  isActive: boolean,
  tone: TumblerTone | null,
  hasValue: boolean
): string {
  if (isActive) {
    return 'bg-[#0C121B] border-[#2EE59D] text-[#2EE59D] animate-tumbler-pulse';
  }
  if (!hasValue) {
    return 'bg-[#0B0E15] border-white/[0.08] text-[#8E99B0]/45';
  }
  if (tone === 'mint') {
    return 'bg-[#2EE59D]/14 border-[#2EE59D]/60 text-[#2EE59D] animate-tumbler-snap';
  }
  if (tone === 'amber') {
    return 'bg-[#FFB020]/14 border-[#FFB020]/60 text-[#FFB020] animate-tumbler-snap';
  }
  if (tone === 'coral') {
    return 'bg-[#FF4D6D]/14 border-[#FF4D6D]/60 text-[#FF4D6D] animate-tumbler-snap';
  }
  return 'bg-[#0B0E15] border-white/[0.1] text-[#F4F7FB]';
}

export function DateTumbler({
  stage,
  yearLocked,
  yearTone,
  monthLocked,
  monthTone,
  dayDisplay,
  dayTone,
}: DateTumblerProps) {
  const yearVal = yearLocked !== null ? String(yearLocked) : '????';
  const monthVal =
    monthLocked !== null ? MONTH_SHORT[monthLocked - 1] ?? '???' : '???';
  const dayVal =
    dayDisplay !== null ? String(dayDisplay).padStart(2, '0') : '??';

  return (
    <div
      className="flex items-center justify-center gap-2 sm:gap-3 py-1"
      aria-label={`Date Lock: Year ${yearVal}, Month ${monthVal}, Day ${dayVal}`}
    >
      {/* YEAR SLOT */}
      <div className="flex flex-col items-center gap-1 flex-1 max-w-[116px]">
        <span
          className={`text-[10px] font-semibold tracking-[0.14em] uppercase ${
            stage === 'year' ? 'text-[#2EE59D]' : 'text-[#8E99B0]'
          }`}
        >
          YEAR
        </span>
        <div
          className={`w-full h-12 rounded-xl border-2 flex items-center justify-center font-mono-num font-bold text-lg sm:text-xl tracking-wider transition-colors ${slotClasses(
            stage === 'year',
            yearTone,
            yearLocked !== null
          )}`}
        >
          {yearVal}
        </div>
      </div>

      <span className="text-[#8E99B0]/40 font-bold text-lg pt-4 select-none">•</span>

      {/* MONTH SLOT */}
      <div className="flex flex-col items-center gap-1 flex-1 max-w-[100px]">
        <span
          className={`text-[10px] font-semibold tracking-[0.14em] uppercase ${
            stage === 'month' ? 'text-[#2EE59D]' : 'text-[#8E99B0]'
          }`}
        >
          MONTH
        </span>
        <div
          className={`w-full h-12 rounded-xl border-2 flex items-center justify-center font-mono-num font-bold text-lg sm:text-xl tracking-wider transition-colors ${slotClasses(
            stage === 'month',
            monthTone,
            monthLocked !== null
          )}`}
        >
          {monthVal}
        </div>
      </div>

      <span className="text-[#8E99B0]/40 font-bold text-lg pt-4 select-none">•</span>

      {/* DAY SLOT */}
      <div className="flex flex-col items-center gap-1 flex-1 max-w-[88px]">
        <span
          className={`text-[10px] font-semibold tracking-[0.14em] uppercase ${
            stage === 'day' ? 'text-[#2EE59D]' : 'text-[#8E99B0]'
          }`}
        >
          DAY
        </span>
        <div
          className={`w-full h-12 rounded-xl border-2 flex items-center justify-center font-mono-num font-bold text-lg sm:text-xl tracking-wider transition-colors ${slotClasses(
            stage === 'day',
            dayTone,
            dayDisplay !== null
          )}`}
        >
          {dayVal}
        </div>
      </div>
    </div>
  );
}
