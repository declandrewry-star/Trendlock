import { Archive, ArrowLeft, CheckCircle2, Play, ShieldAlert } from 'lucide-react';
import type { DailyCompletionRecord, GauntletSession } from '../types/game';
import { addDaysUTC, formatShortDate } from '../utils/date';
import { ARCHIVE_DAYS_LIMIT } from '../utils/dailyScheduler';

interface ArchiveViewProps {
  todayUTC: string;
  archiveRecords: Record<string, DailyCompletionRecord>;
  dailyRecords: Record<string, DailyCompletionRecord>;
  activeSessions: Record<string, GauntletSession>;
  selectedArchiveDate: string | null;
  onSelectDate: (dateStr: string) => void;
  onBackToList: () => void;
  renderActiveArchiveGame: (dateStr: string) => React.ReactNode;
}

export function ArchiveView({
  todayUTC,
  archiveRecords,
  dailyRecords,
  activeSessions,
  selectedArchiveDate,
  onSelectDate,
  onBackToList,
  renderActiveArchiveGame,
}: ArchiveViewProps) {
  if (selectedArchiveDate) {
    return (
      <div className="space-y-3 pb-6">
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={onBackToList}
            className="min-h-[40px] px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-xs font-medium text-[#8E99B0] hover:text-[#F4F7FB] inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Archive</span>
          </button>
          <span className="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-[#8E99B0]">
            Archive Run • {selectedArchiveDate} (Streak Untouched)
          </span>
        </div>

        {renderActiveArchiveGame(selectedArchiveDate)}
      </div>
    );
  }

  const pastDates = Array.from({ length: ARCHIVE_DAYS_LIMIT }, (_, i) =>
    addDaysUTC(todayUTC, -(i + 1))
  );

  return (
    <div className="space-y-3 pb-6">
      <div className="vault-card rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Archive className="w-5 h-5 text-[#2EE59D]" />
          <h1 className="font-display font-bold text-xl text-[#F4F7FB]">
            30-Day Daily Archive
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-[#8E99B0]">
          Catch up on past 5-round vaults. Archive runs award Career XP without altering your live Daily Streak.
        </p>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-[#FFB020] bg-[#FFB020]/10 border border-[#FFB020]/25 px-2.5 py-1 rounded-lg">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Archive Mode: XP Active • Live Streak Protected</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {pastDates.map((dateStr) => {
          const rec = archiveRecords[dateStr] ?? dailyRecords[dateStr];
          const inProg = activeSessions[`archive:${dateStr}`];
          const isInProgress = Boolean(inProg && !inProg.completed && !rec);

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              className="vault-card min-h-[60px] rounded-xl px-3.5 py-3 flex items-center justify-between gap-2 hover:border-[#2EE59D]/50 transition-all text-left"
            >
              <div>
                <div className="font-mono-num text-sm font-bold text-[#F4F7FB]">
                  {formatShortDate(dateStr)}
                </div>
                <div className="font-mono-num text-[11px] text-[#8E99B0]">{dateStr}</div>
              </div>

              {rec ? (
                <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-bold text-[#2EE59D] px-2.5 py-1 rounded-lg bg-[#2EE59D]/12 border border-[#2EE59D]/30">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {rec.totalScore.toLocaleString()}
                </span>
              ) : isInProgress ? (
                <span className="font-mono-num text-xs font-semibold text-[#FFB020] px-2.5 py-1 rounded-lg bg-[#FFB020]/12 border border-[#FFB020]/30">
                  Round {(inProg?.currentRoundIndex ?? 0) + 1}/5 →
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-display font-semibold text-xs text-[#F4F7FB] px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.1]">
                  <Play className="w-3 h-3 text-[#2EE59D]" />
                  Play
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
