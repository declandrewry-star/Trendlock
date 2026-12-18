import { ArrowLeft, CheckCircle2, Crown, Layers, Play, RefreshCw, Trophy } from 'lucide-react';
import { useState } from 'react';
import type {
  DifficultyMode,
  GauntletSession,
  PackDefinition,
  PackId,
  PackProgressRecord,
  RoundProgress,
  TrendEntry,
} from '../types/game';
import {
  getPackEntries,
  getPackGauntlet,
  THEMED_PACKS,
} from '../utils/dailyScheduler';
import { computeDailyPar, getRankTitle } from '../utils/scoring';
import { createInitialRoundProgress } from '../utils/storage';
import { GameBoard } from './GameBoard';

interface PacksViewProps {
  trends: TrendEntry[];
  difficulty: DifficultyMode;
  packProgress: Record<PackId, PackProgressRecord>;
  showTutorialTip: boolean;
  onUpdateSeenIds: (packId: PackId, seenIds: string[]) => void;
  onRoundCompleteForCareer: (trend: TrendEntry, round: RoundProgress) => void;
  onPackComplete: (session: GauntletSession) => void;
}

export function PacksView({
  trends,
  difficulty,
  packProgress,
  showTutorialTip,
  onUpdateSeenIds,
  onRoundCompleteForCareer,
  onPackComplete,
}: PacksViewProps) {
  const [activeSession, setActiveSession] = useState<GauntletSession | null>(null);
  const [activePackDef, setActivePackDef] = useState<PackDefinition | null>(null);

  function startPack(pack: PackDefinition) {
    const progress = packProgress[pack.id];
    const { rounds, updatedSeenIds } = getPackGauntlet(
      pack.id,
      trends,
      progress?.seenIds ?? [],
      String(Date.now()),
      difficulty
    );
    onUpdateSeenIds(pack.id, updatedSeenIds);

    const session: GauntletSession = {
      mode: 'pack',
      key: `pack:${pack.id}:${difficulty}:${Date.now()}`,
      difficulty,
      packId: pack.id,
      trends: rounds,
      currentRoundIndex: 0,
      rounds: rounds.map((t, idx) => createInitialRoundProgress(t, idx, idx === 4)),
      completed: false,
      totalScore: 0,
      dailyPar: computeDailyPar(rounds),
      xpAwarded: false,
      startedAt: new Date().toISOString(),
    };
    setActivePackDef(pack);
    setActiveSession(session);
  }

  function handleUpdateRound(updatedRound: RoundProgress, justCompleted: boolean) {
    if (!activeSession) return;
    const nextRounds = activeSession.rounds.map((r, idx) =>
      idx === activeSession.currentRoundIndex ? updatedRound : r
    );
    const nextTotal = nextRounds.reduce((sum, r) => sum + r.totalRoundScore, 0);
    const updatedSession: GauntletSession = {
      ...activeSession,
      rounds: nextRounds,
      totalScore: nextTotal,
    };
    setActiveSession(updatedSession);

    if (justCompleted) {
      onRoundCompleteForCareer(
        activeSession.trends[activeSession.currentRoundIndex],
        updatedRound
      );
    }
  }

  function handleAdvanceNext() {
    if (!activeSession) return;
    if (activeSession.currentRoundIndex < 4) {
      setActiveSession({
        ...activeSession,
        currentRoundIndex: activeSession.currentRoundIndex + 1,
      });
    } else {
      const finished: GauntletSession = {
        ...activeSession,
        completed: true,
        completedAt: new Date().toISOString(),
      };
      setActiveSession(finished);
      onPackComplete(finished);
    }
  }

  // Playing a pack gauntlet
  if (activeSession && activePackDef) {
    if (activeSession.completed) {
      const rank = getRankTitle(activeSession.totalScore);
      return (
        <div className="space-y-4 pb-6">
          <div className="vault-card rounded-2xl p-5 text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono-num text-[#FFB020] px-3 py-1 rounded-full bg-[#FFB020]/12 border border-[#FFB020]/30">
              <Trophy className="w-3.5 h-3.5" />
              <span>{activePackDef.title} Complete</span>
            </div>

            <div className="font-mono-num text-4xl font-bold text-[#F4F7FB]">
              {activeSession.totalScore.toLocaleString()}
              <span className="text-lg text-[#8E99B0]"> / 5,000</span>
            </div>
            <div className="font-display font-bold text-xl text-[#2EE59D]">
              {rank.label}
            </div>

            <div className="space-y-1.5 text-left pt-2">
              {activeSession.rounds.map((r, idx) => (
                <div
                  key={r.trendId}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#0C1018] border border-white/[0.06] px-3 py-2 text-xs"
                >
                  <span className="font-trend text-[#F4F7FB] font-medium flex items-center gap-1.5 leading-snug">
                    {idx === 4 && <Crown className="w-3.5 h-3.5 text-[#FFB020] shrink-0" />}
                    <span>{activeSession.trends[idx].title}</span>
                  </span>
                  <span className="font-mono-num font-bold text-[#2EE59D] shrink-0">
                    +{r.totalRoundScore}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => startPack(activePackDef)}
                className="min-h-[48px] rounded-xl bg-[#2EE59D] hover:bg-[#3df0aa] text-[#062B1D] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Play Fresh Set</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSession(null);
                  setActivePackDef(null);
                }}
                className="min-h-[48px] rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-[#F4F7FB] font-display font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>All Packs</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    const idx = activeSession.currentRoundIndex;
    return (
      <div className="space-y-3 pb-6">
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => {
              setActiveSession(null);
              setActivePackDef(null);
            }}
            className="min-h-[40px] px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-xs font-medium text-[#8E99B0] hover:text-[#F4F7FB] inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Packs</span>
          </button>
          <span className="font-display font-bold text-sm text-[#F4F7FB] flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#2EE59D]" />
            {activePackDef.title}
          </span>
        </div>

        <GameBoard
          trend={activeSession.trends[idx]}
          round={activeSession.rounds[idx]}
          difficulty={activeSession.difficulty ?? difficulty}
          totalRounds={5}
          gauntletScore={activeSession.totalScore}
          showTutorialTip={showTutorialTip && idx === 0}
          ctaLabel={idx === 4 ? 'Finish Pack →' : 'Next Round →'}
          onUpdateRound={handleUpdateRound}
          onAdvanceNext={handleAdvanceNext}
        />
      </div>
    );
  }

  // Pack catalog view
  return (
    <div className="space-y-3 pb-6">
      <div className="px-1">
        <h1 className="font-display font-bold text-xl text-[#F4F7FB]">Themed Vault Packs</h1>
        <p className="text-xs sm:text-sm text-[#8E99B0]">
          5-round gauntlets filtered by era or topic. Replay anytime with fresh unseen trends.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {THEMED_PACKS.map((pack) => {
          const prog = packProgress[pack.id];
          const poolSize = getPackEntries(pack.id, trends).length;
          const completed = (prog?.completions ?? 0) > 0;
          const accentMint = pack.accent === 'mint';

          return (
            <div
              key={pack.id}
              className="vault-card rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono-num text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                      accentMint
                        ? 'bg-[#2EE59D]/12 border-[#2EE59D]/35 text-[#2EE59D]'
                        : 'bg-[#FFB020]/12 border-[#FFB020]/35 text-[#FFB020]'
                    }`}
                  >
                    {pack.filterType === 'category' ? 'Category' : 'Era'} • {poolSize} trends
                  </span>

                  {completed && (
                    <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-semibold text-[#2EE59D]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Best {prog.bestScore.toLocaleString()}
                    </span>
                  )}
                </div>

                <h2 className="font-display font-bold text-base sm:text-lg text-[#F4F7FB]">
                  {pack.title}
                </h2>
                <p className="text-xs text-[#8E99B0]">{pack.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => startPack(pack)}
                className="w-full min-h-[44px] rounded-xl bg-[#192130] hover:bg-[#2EE59D] hover:text-[#062B1D] border border-white/[0.1] text-[#F4F7FB] font-display font-bold text-sm flex items-center justify-center gap-2 transition-all"
              >
                {completed ? <RefreshCw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{completed ? 'Play Fresh Set' : 'Start Pack'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
