import { Award, Flame, Snowflake, Target, X } from 'lucide-react';
import { useEffect } from 'react';
import type { UserProfile } from '../types/game';
import { computeTimeSenseInsights, getLevelProgress } from '../utils/progression';

interface StatsModalProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
  dbInfo?: {
    totalEntries: number;
    latestDate: string;
    syncedLive: boolean;
  };
}

export function StatsModal({ open, profile, onClose, dbInfo }: StatsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const { career } = profile;
  const lvl = getLevelProgress(career.xp);
  const insights = computeTimeSenseInsights(career);
  const dailyPlayed = Object.keys(profile.dailyRecords).length;
  const recentDailies = Object.values(profile.dailyRecords)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-modal-title"
    >
      <div className="vault-card w-full max-w-md rounded-2xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#2EE59D]">
              Historian Dossier
            </span>
            <h2
              id="stats-modal-title"
              className="font-display font-bold text-xl text-[#F4F7FB]"
            >
              Career &amp; Time Sense
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8E99B0] hover:text-[#F4F7FB] hover:bg-white/[0.06]"
            aria-label="Close Stats"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Career XP Level Card */}
        <div className="rounded-xl bg-[#0C1018] border border-white/[0.08] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#2EE59D]" />
              <div>
                <div className="font-display font-bold text-base text-[#F4F7FB]">
                  Lv {lvl.level} • {lvl.title}
                </div>
                <div className="font-mono-num text-xs text-[#8E99B0]">
                  {lvl.xp.toLocaleString()} XP
                  {lvl.nextLevelXp !== null
                    ? ` / ${lvl.nextLevelXp.toLocaleString()} XP`
                    : ' (MAX LEVEL)'}
                </div>
              </div>
            </div>
            <span className="font-mono-num text-xs font-bold text-[#2EE59D]">
              {lvl.progressPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2EE59D] transition-all duration-500"
              style={{ width: `${lvl.progressPct}%` }}
            />
          </div>
        </div>

        {/* Streak + Freeze Grid */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl bg-[#0C1018] border border-white/[0.07] p-2.5">
            <div className="font-mono-num text-lg font-bold text-[#F4F7FB]">{dailyPlayed}</div>
            <div className="text-[11px] text-[#8E99B0]">Dailies</div>
          </div>
          <div className="rounded-xl bg-[#0C1018] border border-white/[0.07] p-2.5">
            <div className="font-mono-num text-lg font-bold text-[#FFB020] flex items-center justify-center gap-1">
              <Flame className="w-4 h-4" />
              {career.currentStreak}
            </div>
            <div className="text-[11px] text-[#8E99B0]">Streak</div>
          </div>
          <div className="rounded-xl bg-[#0C1018] border border-white/[0.07] p-2.5">
            <div className="font-mono-num text-lg font-bold text-[#F4F7FB]">
              {career.maxStreak}
            </div>
            <div className="text-[11px] text-[#8E99B0]">Best</div>
          </div>
          <div className="rounded-xl bg-[#0C1018] border border-white/[0.07] p-2.5">
            <div className="font-mono-num text-lg font-bold text-[#2EE59D] flex items-center justify-center gap-1">
              <Snowflake className="w-4 h-4" />
              {career.streakFreezes}/2
            </div>
            <div className="text-[11px] text-[#8E99B0]">Freezes</div>
          </div>
        </div>

        {/* Time Sense Insights */}
        <div className="rounded-xl bg-[#0C1018] border border-white/[0.08] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-sm text-[#F4F7FB] flex items-center gap-1.5">
              <Target className="w-4 h-4 text-[#2EE59D]" />
              Time Sense Insights
            </span>
            <span className="font-mono-num text-xs text-[#8E99B0]">
              {career.totalRoundsPlayed} rounds
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono-num">
            <div className="rounded-lg bg-white/[0.03] p-2">
              <div className="text-xs font-bold text-[#2EE59D]">
                {insights.strongestEra ?? '—'}
              </div>
              <div className="text-[10px] text-[#8E99B0]">Best Era</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] p-2">
              <div className="text-xs font-bold text-[#F4F7FB]">
                {insights.avgDaysOff !== null ? `${insights.avgDaysOff}d` : '—'}
              </div>
              <div className="text-[10px] text-[#8E99B0]">Avg Days Off</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] p-2">
              <div className="text-xs font-bold text-[#FFB020]">
                {insights.exactLocks}
              </div>
              <div className="text-[10px] text-[#8E99B0]">Exact Days</div>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            {insights.eraBreakdown.map((era) => (
              <div key={era.decade} className="space-y-1">
                <div className="flex justify-between font-mono-num text-xs">
                  <span className="text-[#F4F7FB]">{era.decade}</span>
                  <span className="text-[#8E99B0]">
                    {era.played > 0 ? `${era.accuracyPct}% acc (${era.played}r)` : 'Unplayed'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2EE59D]"
                    style={{ width: `${era.accuracyPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Dailies */}
        {recentDailies.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8E99B0]">
              Recent Daily Runs
            </h3>
            <div className="space-y-1">
              {recentDailies.map((d) => (
                <div
                  key={d.date}
                  className="flex items-center justify-between rounded-lg bg-[#0C1018] border border-white/[0.06] px-3 py-2 font-mono-num text-xs"
                >
                  <span className="text-[#8E99B0]">
                    #{d.dayNumber} • {d.date}
                  </span>
                  <span className="font-bold text-[#2EE59D]">
                    {d.totalScore.toLocaleString()} / 5,000
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {dbInfo && (
          <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#8E99B0] font-mono">
            <span className="flex items-center gap-1.5">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${
                  dbInfo.syncedLive ? 'bg-[#2EE59D]' : 'bg-[#FFB020]'
                }`}
              />
              {dbInfo.syncedLive ? 'Live DB Synced' : 'Bundled DB'}
            </span>
            <span>
              {dbInfo.totalEntries.toLocaleString()} trends • thru {dbInfo.latestDate}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
