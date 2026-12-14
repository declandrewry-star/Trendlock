import { Sparkles, Swords, Unlock, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArchiveView } from './components/ArchiveView';
import { DailyComplete } from './components/DailyComplete';
import { GameBoard } from './components/GameBoard';
import { Header } from './components/Header';
import { HowToPlayModal } from './components/HowToPlayModal';
import { PacksView } from './components/PacksView';
import { StatsModal } from './components/StatsModal';
import { UnlimitedView } from './components/UnlimitedView';
import trendsRaw from './data/trends.json';
import type {
  ChallengeParams,
  DifficultyMode,
  GameMode,
  GauntletSession,
  PackId,
  RoundProgress,
  TrendEntry,
  UserProfile,
} from './types/game';
import {
  getDailyPuzzleForDate,
  getDailyPuzzleForDifficulty,
  getTomorrowTeaser,
} from './utils/dailyScheduler';
import { type DbManifest, readCachedDatabase, syncLiveDatabase } from './utils/database';
import { addDaysUTC, getMsUntilNextUTC, getTodayUTC } from './utils/date';
import { computeDailyPar, DIFFICULTY_CONFIG } from './utils/scoring';
import { parseChallengeFromUrl } from './utils/share';
import { soundEngine } from './utils/sound';
import {
  applyRoundStatsToCareer,
  createInitialRoundProgress,
  evaluateStreakOnVisit,
  loadUserProfile,
  recordGauntletCompletion,
  saveUserProfile,
} from './utils/storage';

const trends = trendsRaw as TrendEntry[];

function createGauntletSession(
  mode: 'daily' | 'archive',
  dateStr: string,
  difficulty: DifficultyMode,
  pool: TrendEntry[]
): GauntletSession {
  const scheduled = getDailyPuzzleForDifficulty(dateStr, pool, difficulty);
  return {
    mode,
    key: `${mode}:${dateStr}:${difficulty}`,
    difficulty,
    dateLabel: dateStr,
    dayNumber: scheduled.dayNumber,
    trends: scheduled.rounds,
    currentRoundIndex: 0,
    rounds: scheduled.rounds.map((t, idx) =>
      createInitialRoundProgress(t, idx, idx === 4)
    ),
    completed: false,
    totalScore: 0,
    dailyPar: computeDailyPar(scheduled.rounds),
    xpAwarded: false,
    startedAt: new Date().toISOString(),
  };
}

export function App() {
  const [todayUTC, setTodayUTC] = useState<string>(() => getTodayUTC());
  const [newDayAvailable, setNewDayAvailable] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [liveTrends, setLiveTrends] = useState<TrendEntry[]>(trends);
  const [dbManifest, setDbManifest] = useState<DbManifest | null>(null);
  const [syncedLive, setSyncedLive] = useState<boolean>(false);

  const [challenge, setChallenge] = useState<ChallengeParams | null>(() =>
    parseChallengeFromUrl()
  );

  const [profile, setProfile] = useState<UserProfile>(() => {
    const loaded = loadUserProfile();
    soundEngine.setEnabled(loaded.soundEnabled);
    return loaded;
  });

  const [mode, setMode] = useState<GameMode>(() => {
    const ch = parseChallengeFromUrl();
    if (ch && (ch.from === 'archive' || ch.day < getTodayUTC())) {
      return 'archive';
    }
    return 'daily';
  });

  const [selectedArchiveDate, setSelectedArchiveDate] = useState<string | null>(() => {
    const ch = parseChallengeFromUrl();
    if (ch && (ch.from === 'archive' || ch.day < getTodayUTC())) {
      return ch.day;
    }
    return null;
  });

  const [showHelp, setShowHelp] = useState<boolean>(() => {
    const loaded = loadUserProfile();
    if (loaded.hasCompletedTutorial) return false;
    try {
      if (sessionStorage.getItem('trendlock_intro_dismissed') === '1') {
        return false;
      }
    } catch {
      // ignore
    }
    return Object.keys(loaded.activeSessions).length === 0;
  });
  const [showStats, setShowStats] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 4000);
  }, []);

  // Evaluate streak / Streak Freeze on mount and whenever UTC date changes
  useEffect(() => {
    setProfile((prev) => {
      const { profile: evaluated, freezeMessage } = evaluateStreakOnVisit(prev, todayUTC);
      if (freezeMessage) {
        window.setTimeout(() => showToast(freezeMessage), 250);
      }
      saveUserProfile(evaluated);
      return evaluated;
    });
  }, [todayUTC, showToast]);

  // Persist profile automatically on any change
  useEffect(() => {
    saveUserProfile(profile);
  }, [profile]);

  // Sync sound setting
  useEffect(() => {
    soundEngine.setEnabled(profile.soundEnabled);
  }, [profile.soundEnabled]);

  // Midnight UTC rollover detector (tab focus + live timer)
  useEffect(() => {
    function checkDateChange() {
      const nowUTC = getTodayUTC();
      if (nowUTC !== todayUTC) {
        setNewDayAvailable(nowUTC);
      }
    }
    const msLeft = getMsUntilNextUTC();
    const timeoutId = window.setTimeout(checkDateChange, Math.min(msLeft + 500, 2_147_000_000));
    window.addEventListener('focus', checkDateChange);
    const onVis = () => {
      if (document.visibilityState === 'visible') checkDateChange();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('focus', checkDateChange);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [todayUTC]);

  // Sync live trend database (IndexedDB cache + remote ./db/manifest.json)
  useEffect(() => {
    let cancelled = false;
    async function runSync() {
      const cached = await readCachedDatabase();
      if (!cancelled && cached && cached.trends.length >= trends.length) {
        setLiveTrends(cached.trends);
        setDbManifest(cached.manifest);
        setSyncedLive(true);
      }
      const remote = await syncLiveDatabase(trends.length);
      if (!cancelled && remote && remote.trends.length >= trends.length) {
        setLiveTrends(remote.trends);
        setDbManifest(remote.manifest);
        setSyncedLive(true);
      }
    }
    void runSync();
    const onFocus = () => {
      void runSync();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [todayUTC]);

  const difficulty: DifficultyMode = profile.difficulty ?? 'easy';
  const diffCfg = DIFFICULTY_CONFIG[difficulty];

  // Ensure Daily session exists in activeSessions or dailyRecords
  const dailyKey = `daily:${todayUTC}:${difficulty}`;
  const dailySession: GauntletSession = useMemo(() => {
    const existing = profile.activeSessions[dailyKey];
    if (existing && existing.trends.length === 5) return existing;
    return createGauntletSession('daily', todayUTC, difficulty, liveTrends);
  }, [profile.activeSessions, dailyKey, todayUTC, difficulty, liveTrends]);

  const tomorrowTeaser = useMemo(
    () => getTomorrowTeaser(todayUTC, liveTrends, difficulty),
    [todayUTC, difficulty, liveTrends]
  );

  function handleSelectDifficulty(nextDiff: DifficultyMode) {
    if (nextDiff === difficulty) return;
    setProfile((prev) => ({
      ...prev,
      difficulty: nextDiff,
    }));
    const nextCfg = DIFFICULTY_CONFIG[nextDiff];
    showToast(`${nextCfg.label} mode — ${nextCfg.eraSummary}`);
  }

  function handleCloseHelp() {
    setShowHelp(false);
    try {
      sessionStorage.setItem('trendlock_intro_dismissed', '1');
    } catch {
      // ignore
    }
  }

  function handleToggleSound() {
    setProfile((prev) => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
    }));
  }

  function handleRoundCompleteCareer(trend: TrendEntry, round: RoundProgress) {
    setProfile((prev) => ({
      ...prev,
      career: applyRoundStatsToCareer(prev.career, trend, round),
    }));
  }

  function updateGauntletRound(
    sessionBase: GauntletSession,
    updatedRound: RoundProgress,
    justCompleted: boolean
  ) {
    setProfile((prev) => {
      const live = prev.activeSessions[sessionBase.key] ?? sessionBase;
      const roundIdx = live.currentRoundIndex;
      const nextRounds = live.rounds.map((r, idx) =>
        idx === roundIdx ? updatedRound : r
      );
      const nextTotal = nextRounds.reduce((sum, r) => sum + r.totalRoundScore, 0);
      const nextSession: GauntletSession = {
        ...live,
        rounds: nextRounds,
        totalScore: nextTotal,
      };

      let nextCareer = prev.career;
      if (justCompleted) {
        const trend = live.trends[roundIdx];
        nextCareer = applyRoundStatsToCareer(prev.career, trend, updatedRound);
      }
      const markTutorialDone =
        prev.hasCompletedTutorial ||
        (justCompleted && roundIdx === 0);

      return {
        ...prev,
        hasCompletedTutorial: markTutorialDone,
        career: nextCareer,
        activeSessions: {
          ...prev.activeSessions,
          [live.key]: nextSession,
        },
      };
    });
  }

  function advanceGauntlet(sessionBase: GauntletSession) {
    if (sessionBase.currentRoundIndex >= 4) {
      soundEngine.playComplete();
    }

    setProfile((prev) => {
      const live = prev.activeSessions[sessionBase.key] ?? sessionBase;
      if (live.currentRoundIndex < 4) {
        const nextSession: GauntletSession = {
          ...live,
          currentRoundIndex: live.currentRoundIndex + 1,
        };
        return {
          ...prev,
          activeSessions: {
            ...prev.activeSessions,
            [live.key]: nextSession,
          },
        };
      }

      // Complete entire 5-round Gauntlet
      const { profile: updated, earnedFreeze } = recordGauntletCompletion(
        prev,
        live,
        todayUTC
      );
      if (earnedFreeze) {
        window.setTimeout(() => {
          showToast('❄️ 3-day streak milestone! Earned +1 Streak Freeze.');
        }, 300);
      }
      return updated;
    });
  }

  function handleActivateNewDay() {
    if (!newDayAvailable) return;
    setTodayUTC(newDayAvailable);
    setNewDayAvailable(null);
    setMode('daily');
    showToast(`🔓 Daily #${getDailyPuzzleForDate(newDayAvailable, liveTrends).dayNumber} unlocked!`);
  }

  function renderArchiveGame(dateStr: string) {
    const key = `archive:${dateStr}:${difficulty}`;
    const recordKey = `${dateStr}:${difficulty}`;
    const existingRecord =
      profile.archiveRecords[recordKey] ?? profile.dailyRecords[recordKey];
    if (existingRecord) {
      return (
        <DailyComplete
          record={existingRecord}
          trends={liveTrends}
          profile={profile}
          isArchive={true}
          tomorrowTeaser={tomorrowTeaser}
          activeChallenge={challenge}
          onGoUnlimited={() => setMode('unlimited')}
          onGoPacks={() => setMode('packs')}
          onBackToArchive={() => setSelectedArchiveDate(null)}
        />
      );
    }

    const session =
      profile.activeSessions[key] ?? createGauntletSession('archive', dateStr, difficulty, liveTrends);

    if (session.completed) {
      return null;
    }

    const idx = session.currentRoundIndex;
    return (
      <GameBoard
        trend={session.trends[idx]}
        round={session.rounds[idx]}
        difficulty={session.difficulty ?? difficulty}
        totalRounds={5}
        gauntletScore={session.totalScore}
        showTutorialTip={!profile.hasCompletedTutorial && idx === 0}
        ctaLabel={idx === 4 ? 'See Archive Results →' : 'Next Round →'}
        onUpdateRound={(r, done) => updateGauntletRound(session, r, done)}
        onAdvanceNext={() => advanceGauntlet(session)}
      />
    );
  }

  const dailyCompletedRecord = profile.dailyRecords[`${todayUTC}:${difficulty}`];

  // Validate archive challenge date is within past 30 days
  const minArchiveDate = addDaysUTC(todayUTC, -30);

  return (
    <div className="vault-bg min-h-[100dvh] flex flex-col text-[#F4F7FB]">
      <Header
        mode={mode}
        onSelectMode={(m) => {
          setMode(m);
          if (m !== 'archive') setSelectedArchiveDate(null);
        }}
        difficulty={difficulty}
        onSelectDifficulty={handleSelectDifficulty}
        soundEnabled={profile.soundEnabled}
        onToggleSound={handleToggleSound}
        onOpenStats={() => setShowStats(true)}
        onOpenHelp={() => setShowHelp(true)}
        streak={profile.career.currentStreak}
        streakFreezes={profile.career.streakFreezes}
      />

      <main className="flex-1 w-full max-w-2xl mx-auto px-3 sm:px-5 pt-3 pb-8 space-y-3">
        {/* Midnight Rollover Banner */}
        {newDayAvailable && (
          <div className="rounded-xl bg-[#2EE59D]/15 border border-[#2EE59D]/45 p-3 flex items-center justify-between gap-2 animate-clue-slide">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#2EE59D]">
              <Unlock className="w-4 h-4 shrink-0" />
              <span>New Daily TrendLock Available!</span>
            </div>
            <button
              type="button"
              onClick={handleActivateNewDay}
              className="min-h-[36px] px-3 rounded-lg bg-[#2EE59D] text-[#062B1D] font-display font-bold text-xs shrink-0"
            >
              Play Now
            </button>
          </div>
        )}

        {/* Active Friend Challenge Banner */}
        {challenge && (
          <div className="rounded-xl bg-[#FFB020]/12 border border-[#FFB020]/35 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#FFB020]">
              <Swords className="w-4 h-4 shrink-0" />
              <span>
                Challenge Active: Beat{' '}
                <span className="font-mono-num font-bold">
                  {challenge.score.toLocaleString()} pts
                </span>{' '}
                on {challenge.day}!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setChallenge(null)}
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#FFB020]/80 hover:text-[#FFB020]"
              aria-label="Dismiss challenge banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className="rounded-xl bg-[#121620] border border-[#2EE59D]/45 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#F4F7FB] flex items-center gap-2 shadow-lg animate-clue-slide"
          >
            <Sparkles className="w-4 h-4 text-[#2EE59D] shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Mode Content */}
        {mode === 'daily' && (
          <>
            {dailyCompletedRecord ? (
              <DailyComplete
                record={dailyCompletedRecord}
                trends={liveTrends}
                profile={profile}
                isArchive={false}
                tomorrowTeaser={tomorrowTeaser}
                activeChallenge={challenge}
                onGoUnlimited={() => setMode('unlimited')}
                onGoPacks={() => setMode('packs')}
              />
            ) : (
              <div className="space-y-2.5 pb-6">
                <div className="flex items-center justify-between px-1 text-xs text-[#8E99B0] font-mono-num">
                  <span>
                    Daily #{dailySession.dayNumber} • {diffCfg.label}
                  </span>
                  <span>Par {dailySession.dailyPar.toLocaleString()} pts</span>
                </div>

                <GameBoard
                  trend={dailySession.trends[dailySession.currentRoundIndex]}
                  round={dailySession.rounds[dailySession.currentRoundIndex]}
                  difficulty={difficulty}
                  totalRounds={5}
                  gauntletScore={dailySession.totalScore}
                  showTutorialTip={
                    !profile.hasCompletedTutorial && dailySession.currentRoundIndex === 0
                  }
                  ctaLabel={
                    dailySession.currentRoundIndex === 4
                      ? 'See Daily Results →'
                      : 'Next Round →'
                  }
                  onUpdateRound={(r, done) => updateGauntletRound(dailySession, r, done)}
                  onAdvanceNext={() => advanceGauntlet(dailySession)}
                />
              </div>
            )}
          </>
        )}

        {mode === 'unlimited' && (
          <UnlimitedView
            trends={liveTrends}
            difficulty={difficulty}
            unlimitedStats={profile.unlimited}
            showTutorialTip={false}
            onUpdateStats={(next) =>
              setProfile((prev) => ({
                ...prev,
                unlimited: next,
              }))
            }
            onRoundCompleteForCareer={handleRoundCompleteCareer}
          />
        )}

        {mode === 'packs' && (
          <PacksView
            trends={liveTrends}
            difficulty={difficulty}
            packProgress={profile.packProgress}
            showTutorialTip={false}
            onUpdateSeenIds={(packId: PackId, seenIds: string[]) =>
              setProfile((prev) => ({
                ...prev,
                packProgress: {
                  ...prev.packProgress,
                  [packId]: {
                    ...prev.packProgress[packId],
                    seenIds,
                  },
                },
              }))
            }
            onRoundCompleteForCareer={handleRoundCompleteCareer}
            onPackComplete={(session) => {
              soundEngine.playComplete();
              setProfile((prev) => {
                const { profile: updated } = recordGauntletCompletion(
                  prev,
                  session,
                  todayUTC
                );
                return updated;
              });
            }}
          />
        )}

        {mode === 'archive' && (
          <ArchiveView
            todayUTC={todayUTC}
            archiveRecords={profile.archiveRecords}
            dailyRecords={profile.dailyRecords}
            activeSessions={profile.activeSessions}
            selectedArchiveDate={
              selectedArchiveDate && selectedArchiveDate >= minArchiveDate && selectedArchiveDate < todayUTC
                ? selectedArchiveDate
                : selectedArchiveDate && selectedArchiveDate < minArchiveDate
                ? minArchiveDate
                : selectedArchiveDate
            }
            onSelectDate={(d) => setSelectedArchiveDate(d)}
            onBackToList={() => setSelectedArchiveDate(null)}
            renderActiveArchiveGame={renderArchiveGame}
          />
        )}
      </main>

      <HowToPlayModal open={showHelp} onClose={handleCloseHelp} />
      <StatsModal
        open={showStats}
        profile={profile}
        onClose={() => setShowStats(false)}
        dbInfo={{
          totalEntries: dbManifest?.totalEntries ?? liveTrends.length,
          latestDate:
            dbManifest?.latestDate ??
            liveTrends.reduce((m, t) => (t.date > m ? t.date : m), '2026-12-13'),
          syncedLive,
        }}
      />
    </div>
  );
}

export default App;
