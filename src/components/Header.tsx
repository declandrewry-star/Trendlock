import { BarChart3, HelpCircle, Lock, Volume2, VolumeX } from 'lucide-react';
import type { DifficultyMode, GameMode } from '../types/game';
import { DIFFICULTY_CONFIG } from '../utils/scoring';

interface HeaderProps {
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  difficulty: DifficultyMode;
  onSelectDifficulty: (diff: DifficultyMode) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenStats: () => void;
  onOpenHelp: () => void;
  streak: number;
  streakFreezes: number;
}

const MODES: { id: GameMode; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'unlimited', label: 'Unlimited' },
  { id: 'packs', label: 'Packs' },
  { id: 'archive', label: 'Archive' },
];

const DIFFICULTIES: DifficultyMode[] = ['easy', 'medium', 'hard'];

export function Header({
  mode,
  onSelectMode,
  difficulty,
  onSelectDifficulty,
  soundEnabled,
  onToggleSound,
  onOpenStats,
  onOpenHelp,
  streak,
  streakFreezes,
}: HeaderProps) {
  return (
    <header className="w-full border-b border-white/[0.08] bg-[#090B10]/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-2xl mx-auto px-3 sm:px-5 py-2 flex flex-col gap-2">
        {/* Top Row: Brand + Action Icons */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectMode('daily')}
            className="flex items-center gap-2.5 min-h-[44px] text-left group focus:outline-none"
            aria-label="TrendLock Home"
          >
            <div className="w-9 h-9 rounded-xl bg-[#121620] border border-[#2EE59D]/35 flex items-center justify-center shadow-[inset_0_1px_0_rgba(46,229,157,0.2)] group-hover:border-[#2EE59D]/70 transition-colors">
              <Lock className="w-4 h-4 text-[#2EE59D]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-[#F4F7FB]">
                  TrendLock
                </span>
                {streak > 0 && (
                  <span
                    className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFB020]/15 text-[#FFB020] border border-[#FFB020]/30"
                    title={`${streak}-day Daily streak${streakFreezes > 0 ? ` • ${streakFreezes} Freeze ready` : ''}`}
                  >
                    🔥 {streak}
                    {streakFreezes > 0 ? ` ❄️${streakFreezes}` : ''}
                  </span>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenStats}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8E99B0] hover:text-[#F4F7FB] hover:bg-white/[0.06] transition-colors"
              aria-label="Open Stats & Career Level"
              title="Stats & Career"
            >
              <BarChart3 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8E99B0] hover:text-[#F4F7FB] hover:bg-white/[0.06] transition-colors"
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundEnabled ? 'Sound On' : 'Sound Muted'}
            >
              {soundEnabled ? (
                <Volume2 className="w-5 h-5 text-[#2EE59D]" />
              ) : (
                <VolumeX className="w-5 h-5" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8E99B0] hover:text-[#F4F7FB] hover:bg-white/[0.06] transition-colors"
              aria-label="How to Play"
              title="How to Play"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher Bar */}
        <nav
          aria-label="Game modes"
          className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#121620] border border-white/[0.08]"
        >
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode(m.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[40px] px-2 rounded-lg font-medium text-xs sm:text-sm transition-all ${
                  active
                    ? 'bg-[#2EE59D] text-[#062B1D] font-semibold shadow-sm'
                    : 'text-[#8E99B0] hover:text-[#F4F7FB] hover:bg-white/[0.04]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </nav>

        {/* Difficulty Switcher Bar */}
        <div
          role="group"
          aria-label="Select difficulty"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0B0F18] border border-white/[0.07] shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]"
        >
          {DIFFICULTIES.map((diffId) => {
            const cfg = DIFFICULTY_CONFIG[diffId];
            const active = difficulty === diffId;
            const dotColor =
              diffId === 'easy'
                ? 'bg-[#2EE59D]'
                : diffId === 'medium'
                ? 'bg-[#FFB020]'
                : 'bg-[#FF4D6D]';
            const activeClass =
              diffId === 'easy'
                ? 'bg-[#2EE59D]/14 border-[#2EE59D]/55 text-[#2EE59D] shadow-[inset_0_1px_0_rgba(46,229,157,0.2)]'
                : diffId === 'medium'
                ? 'bg-[#FFB020]/14 border-[#FFB020]/55 text-[#FFB020] shadow-[inset_0_1px_0_rgba(255,176,32,0.2)]'
                : 'bg-[#FF4D6D]/14 border-[#FF4D6D]/55 text-[#FF4D6D] shadow-[inset_0_1px_0_rgba(255,77,109,0.2)]';
            return (
              <button
                key={diffId}
                type="button"
                onClick={() => onSelectDifficulty(diffId)}
                aria-pressed={active}
                className={`min-h-[36px] px-2 rounded-lg border text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  active
                    ? activeClass
                    : 'border-transparent text-[#8E99B0] hover:text-[#F4F7FB] hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor} ${
                    active ? 'opacity-100' : 'opacity-45'
                  }`}
                />
                <span>{cfg.label}</span>
                <span className="hidden sm:inline font-normal text-[10px] opacity-80">
                  · {cfg.tagline}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
