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
    return 'bg-gradient-to-b from-[#0E1824] to-[#0A111A] border-[#34D399] text-[#34D399] animate-tumbler-pulse';
  }
  if (!hasValue) {
    return 'bg-gradient-to-b from-[#0D111A] to-[#080B11] border-white/[0.13] text-[#93A0B8]/70';
  }
  if (tone === 'mint') {
    return 'bg-gradient-to-b from-[#34D399]/20 to-[#34D399]/10 border-[#34D399]/70 text-[#34D399] animate-tumbler-snap';
  }
  if (tone === 'amber') {
    return 'bg-gradient-to-b from-[#FFB020]/20 to-[#FFB020]/10 border-[#FFB020]/70 text-[#FFB020] animate-tumbler-snap';
  }
  if (tone === 'coral') {
    return 'bg-gradient-to-b from-[#FF4D6D]/20 to-[#FF4D6D]/10 border-[#FF4D6D]/70 text-[#FF4D6D] animate-tumbler-snap';
  }
  return 'bg-[#0B0E15] border-white/[0.14] text-[#F4F7FB]';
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

  const slots = [
    {
      key: 'year',
      label: 'YEAR',
      value: yearVal,
      isActive: stage === 'year',
      tone: yearTone,
      hasValue: yearLocked !== null,
      maxWidth: 'max-w-[126px]',
    },
    {
      key: 'month',
      label: 'MONTH',
      value: monthVal,
      isActive: stage === 'month',
      tone: monthTone,
      hasValue: monthLocked !== null,
      maxWidth: 'max-w-[108px]',
    },
    {
      key: 'day',
      label: 'DAY',
      value: dayVal,
      isActive: stage === 'day',
      tone: dayTone,
      hasValue: dayDisplay !== null,
      maxWidth: 'max-w-[94px]',
    },
  ] as const;

  return (
    <div
      className="vault-tumbler-well rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-center gap-2 sm:gap-3 relative"
      aria-label={`Date Lock: Year ${yearVal}, Month ${monthVal}, Day ${dayVal}`}
    >
      {/* Subtle brushed-metal corner rivets */}
      <span className="hidden sm:block absolute top-2 left-2 w-1 h-1 rounded-full bg-white/15" />
      <span className="hidden sm:block absolute top-2 right-2 w-1 h-1 rounded-full bg-white/15" />
      <span className="hidden sm:block absolute bottom-2 left-2 w-1 h-1 rounded-full bg-white/15" />
      <span className="hidden sm:block absolute bottom-2 right-2 w-1 h-1 rounded-full bg-white/15" />

      {slots.map((slot, index) => (
        <div key={slot.key} className="contents">
          <div className={`flex flex-col items-center gap-1 flex-1 ${slot.maxWidth}`}>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-mono-num font-bold tracking-[0.16em] uppercase transition-colors ${
                slot.isActive
                  ? 'text-[#34D399]'
                  : slot.hasValue
                  ? 'text-[#C2CCE0]'
                  : 'text-[#93A0B8]'
              }`}
            >
              {slot.isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
              )}
              {slot.label}
            </span>
            <div
              className={`tumbler-slot w-full h-11 sm:h-12 rounded-xl border-2 flex items-center justify-center font-mono-num font-bold text-lg sm:text-xl tracking-widest ${slotClasses(
                slot.isActive,
                slot.tone,
                slot.hasValue
              )}`}
            >
              <span className="relative z-10">{slot.value}</span>
            </div>
          </div>

          {index < slots.length - 1 && (
            <span className="text-white/30 font-mono-num font-bold text-base pt-4 select-none">
              /
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
