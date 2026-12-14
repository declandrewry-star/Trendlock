import { Flame, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  DifficultyMode,
  EraFilter,
  RoundProgress,
  TrendEntry,
  UnlimitedStats,
} from '../types/game';
import { getNextUnlimitedTrend } from '../utils/dailyScheduler';
import { createInitialRoundProgress } from '../utils/storage';
import { GameBoard } from './GameBoard';

interface UnlimitedViewProps {
  trends: TrendEntry[];
  difficulty: DifficultyMode;
  unlimitedStats: UnlimitedStats;
  showTutorialTip: boolean;
  onUpdateStats: (next: UnlimitedStats) => void;
  onRoundCompleteForCareer: (trend: TrendEntry, round: RoundProgress) => void;
}

const ERA_FILTERS: { id: EraFilter; label: string }[] = [
  { id: 'all', label: 'All Years' },
  { id: '2000s', label: '2000s' },
  { id: '2010s', label: '2010s' },
  { id: '2020s', label: '2020s' },
];

export function UnlimitedView({
  trends,
  difficulty,
  unlimitedStats,
  showTutorialTip,
  onUpdateStats,
  onRoundCompleteForCareer,
}: UnlimitedViewProps) {
  const [drawSalt, setDrawSalt] = useState(1);
  const prevDiffRef = useRef<DifficultyMode>(difficulty);
  const [currentDraw, setCurrentDraw] = useState<{
    trend: TrendEntry;
    round: RoundProgress;
  }>(() => {
    const { trend, updatedSeenIds } = getNextUnlimitedTrend(
      unlimitedStats.eraFilter,
      trends,
      unlimitedStats.seenIds,
      `init-${Date.now()}`,
      difficulty
    );
    void updatedSeenIds;
    return {
      trend,
      round: createInitialRoundProgress(trend, 0, false),
    };
  });

  function drawNext(
    eraFilter: EraFilter,
    currentSeenIds: string[],
    diff: DifficultyMode = difficulty
  ) {
    const nextSalt = drawSalt + 1;
    setDrawSalt(nextSalt);
    const { trend, updatedSeenIds } = getNextUnlimitedTrend(
      eraFilter,
      trends,
      currentSeenIds,
      `${nextSalt}-${Date.now()}`,
      diff
    );
    setCurrentDraw({
      trend,
      round: createInitialRoundProgress(trend, 0, false),
    });
    return updatedSeenIds;
  }

  useEffect(() => {
    if (prevDiffRef.current !== difficulty) {
      prevDiffRef.current = difficulty;
      const effectiveEra: EraFilter =
        difficulty === 'easy' && unlimitedStats.eraFilter === '2000s'
          ? 'all'
          : unlimitedStats.eraFilter;
      drawNext(effectiveEra, unlimitedStats.seenIds, difficulty);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty]);

  function handleSelectEra(eraFilter: EraFilter) {
    if (eraFilter === unlimitedStats.eraFilter) return;
    const updatedSeen = drawNext(eraFilter, unlimitedStats.seenIds);
    onUpdateStats({
      ...unlimitedStats,
      eraFilter,
      seenIds: updatedSeen,
    });
  }

  function handleUpdateRound(updatedRound: RoundProgress, justCompleted: boolean) {
    setCurrentDraw((prev) => ({ ...prev, round: updatedRound }));
    if (justCompleted) {
      onRoundCompleteForCareer(currentDraw.trend, updatedRound);
      const streakHit = updatedRound.yearScore > 0 || updatedRound.totalRoundScore >= 450;
      const nextStreak = streakHit ? unlimitedStats.sessionStreak + 1 : 0;
      onUpdateStats({
        ...unlimitedStats,
        sessionStreak: nextStreak,
        bestSessionStreak: Math.max(unlimitedStats.bestSessionStreak, nextStreak),
        totalPlayed: unlimitedStats.totalPlayed + 1,
        totalScore: unlimitedStats.totalScore + updatedRound.totalRoundScore,
        seenIds: [...new Set([...unlimitedStats.seenIds, currentDraw.trend.id])],
      });
    }
  }

  function handleNextTrend() {
    const mergedSeen = [...new Set([...unlimitedStats.seenIds, currentDraw.trend.id])];
    const updatedSeen = drawNext(unlimitedStats.eraFilter, mergedSeen);
    onUpdateStats({
      ...unlimitedStats,
      seenIds: updatedSeen,
    });
  }

  const avgScore =
    unlimitedStats.totalPlayed > 0
      ? Math.round(unlimitedStats.totalScore / unlimitedStats.totalPlayed)
      : 0;

  return (
    <div className="space-y-3 pb-6">
      {/* HUD + Era Filter */}
      <div className="vault-card rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 font-mono-num text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-[#FFB020]">
              <Flame className="w-3.5 h-3.5" />
              Streak: {unlimitedStats.sessionStreak}
            </span>
            <span className="text-[#8E99B0]">
              Avg: <strong className="text-[#F4F7FB]">{avgScore}</strong>
            </span>
            <span className="text-[#8E99B0]">
              Played: <strong className="text-[#F4F7FB]">{unlimitedStats.totalPlayed}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleNextTrend}
            className="min-h-[36px] px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-[#8E99B0] hover:text-[#F4F7FB] inline-flex items-center gap-1 transition-colors"
            title="Skip to another trend"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Skip</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Filter Unlimited Era">
          {ERA_FILTERS.map((f) => {
            const active = unlimitedStats.eraFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => handleSelectEra(f.id)}
                className={`min-h-[40px] rounded-xl font-mono-num text-xs font-semibold transition-all border ${
                  active
                    ? 'bg-[#2EE59D]/15 border-[#2EE59D]/55 text-[#2EE59D]'
                    : 'bg-[#0C1018] border-white/[0.07] text-[#8E99B0] hover:text-[#F4F7FB]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <GameBoard
        trend={currentDraw.trend}
        round={currentDraw.round}
        difficulty={difficulty}
        totalRounds={1}
        gauntletScore={currentDraw.round.totalRoundScore}
        labelPrefix={`Unlimited #${unlimitedStats.totalPlayed + (currentDraw.round.completed ? 0 : 1)}`}
        showTutorialTip={showTutorialTip}
        ctaLabel="Next Trend →"
        onUpdateRound={handleUpdateRound}
        onAdvanceNext={handleNextTrend}
      />
    </div>
  );
}
