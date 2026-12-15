import { Lock, Unlock } from 'lucide-react';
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
    return 'bg-[#0C1410] border-[#22C55E] text-[#4ADE80] animate-tumbler-pulse';
  }
  if (!hasValue) {
    return 'bg-[#0A0C10] border-[#272C36] text-[#8B95A5]/65';
  }
  if (tone === 'mint') {
    return 'bg-[#22C55E]/15 border-[#22C55E]/70 text-[#4ADE80] animate-tumbler-snap';
  }
  if (tone === 'amber') {
    return 'bg-[#F59E0B]/15 border-[#F59E0B]/70 text-[#FBBF24] animate-tumbler-snap';
  }
  if (tone === 'coral') {
    return 'bg-[#EF4444]/15 border-[#EF4444]/70 text-[#FCA5A5] animate-tumbler-snap';
  }
  return 'bg-[#0A0C10] border-[#2E3440] text-[#F1F3F5]';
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
  const yearVal = yearLocked !== null ? String(yearLocked) : '----';
  const monthVal =
    monthLocked !== null ? MONTH_SHORT[monthLocked - 1] ?? '---' : '---';
  const dayVal =
    dayDisplay !== null ? String(dayDisplay).padStart(2, '0') : '--';

  const isCracked = stage === 'round_summary';

  const slots = [
    {
      key: 'year',
      code: '01',
      label: 'YEAR',
      value: yearVal,
      isActive: stage === 'year',
      tone: yearTone,
      hasValue: yearLocked !== null,
      maxWidth: 'max-w-[132px]',
    },
    {
      key: 'month',
      code: '02',
      label: 'MONTH',
      value: monthVal,
      isActive: stage === 'month',
      tone: monthTone,
      hasValue: monthLocked !== null,
      maxWidth: 'max-w-[112px]',
    },
    {
      key: 'day',
      code: '03',
      label: 'DAY',
      value: dayVal,
      isActive: stage === 'day',
      tone: dayTone,
      hasValue: dayDisplay !== null,
      maxWidth: 'max-w-[96px]',
    },
  ] as const;

  return (
    <div
      className="vault-tumbler-well rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 space-y-2"
      aria-label={`Safe Combination: Year ${yearVal}, Month ${monthVal}, Day ${dayVal}`}
    >
      {/* Safe Combination Status Bar */}
      <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-[0.14em] px-0.5">
        <span className="text-[#8B95A5] font-semibold">SAFE COMBINATION</span>
        <span
          className={`inline-flex items-center gap-1 font-bold ${
            isCracked ? 'text-[#4ADE80]' : 'text-[#F59E0B]'
          }`}
        >
          {isCracked ? (
            <>
              <Unlock className="w-3 h-3" />
              UNLOCKED
            </>
          ) : (
            <>
              <Lock className="w-3 h-3" />
              ARMED
            </>
          )}
        </span>
      </div>

      {/* 3-Dial Tumbler Readout */}
      <div className="flex items-center justify-center gap-2 sm:gap-3">
        {slots.map((slot, index) => (
          <div key={slot.key} className="contents">
            <div className={`flex flex-col items-center gap-1 flex-1 ${slot.maxWidth}`}>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-mono-num font-bold tracking-[0.12em] uppercase transition-colors ${
                  slot.isActive
                    ? 'text-[#4ADE80]'
                    : slot.hasValue
                    ? 'text-[#B8C0CC]'
                    : 'text-[#8B95A5]'
                }`}
              >
                {slot.isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] shadow-[0_0_6px_#22C55E]" />
                )}
                <span className="opacity-65">{slot.code}·</span>
                {slot.label}
              </span>
              <div
                className={`tumbler-slot w-full h-11 sm:h-12 rounded-lg border-2 flex items-center justify-center font-mono-num font-bold text-lg sm:text-xl tracking-[0.14em] ${slotClasses(
                  slot.isActive,
                  slot.tone,
                  slot.hasValue
                )}`}
              >
                <span className="relative z-10">{slot.value}</span>
              </div>
            </div>

            {index < slots.length - 1 && (
              <span className="text-[#4B5563] font-mono-num font-bold text-lg pt-4 select-none">
                -
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
