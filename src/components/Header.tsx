import { BarChart3, Flame, HelpCircle, Lock, ShieldAlert, Volume2, VolumeX } from 'lucide-react';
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
    <header className="w-full border-b border-white/[0.09] bg-[#080A0F]/92 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-2xl mx-auto px-3 sm:px-5 py-1.5 sm:py-2 flex flex-col gap-1.5">
        {/* Top Row: Brand + Desktop Mode Tabs + Action Icons */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectMode('daily')}
            className="flex items-center gap-2 min-h-[40px] text-left group focus:outline-none shrink-0"
            aria-label="TrendLock Home"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-b from-[#172030] to-[#101521] border border-[#34D399]/40 flex items-center justify-center shadow-[inset_0_1px_0_rgba(52,211,153,0.22)] group-hover:border-[#34D399]/80 transition-colors">
              <Lock className="w-3.5 h-3.5 text-[#34D399]" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-base sm:text-lg tracking-tight text-[#F4F7FB]">
                TrendLock
              </span>
              {streak > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFB020]/15 text-[#FFB020] border border-[#FFB020]/35"
                  title={`${streak}-day Daily streak${streakFreezes > 0 ? ` • ${streakFreezes} Freeze ready` : ''}`}
                >
                  <Flame className="w-3 h-3 fill-[#FFB020]/30" />
                  {streak}
                  {streakFreezes > 0 ? ` ❄️${streakFreezes}` : ''}
                </span>
              )}
            </div>
          </button>

          {/* Desktop Inline Mode Tabs */}
          <nav
            aria-label="Game modes"
            className="hidden sm:grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-[#101521] border border-white/[0.09] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]"
          >
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#34D399] text-[#05281B] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_4px_rgba(52,211,153,0.25)]'
                      : 'text-[#B4BFD4] hover:text-[#F4F7FB] hover:bg-white/[0.05]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onOpenStats}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#B4BFD4] hover:text-[#F4F7FB] hover:bg-white/[0.06] transition-colors"
              aria-label="Open Stats & Career Level"
              title="Stats & Career"
            >
              <BarChart3 className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#B4BFD4] hover:text-[#F4F7FB] hover:bg-white/[0.06] transition-colors"
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundEnabled ? 'Sound On' : 'Sound Muted'}
            >
              {soundEnabled ? (
                <Volume2 className="w-[18px] h-[18px] text-[#34D399]" />
              ) : (
                <VolumeX className="w-[18px] h-[18px]" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#B4BFD4] hover:text-[#F4F7FB] hover:bg-white/[0.06] transition-colors"
              aria-label="How to Play"
              title="How to Play"
            >
              <HelpCircle className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Mobile Mode Tabs */}
        <nav
          aria-label="Game modes"
          className="grid sm:hidden grid-cols-4 gap-1 p-0.5 rounded-xl bg-[#101521] border border-white/[0.09]"
        >
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode(m.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[34px] px-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#34D399] text-[#05281B] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'text-[#B4BFD4] hover:text-[#F4F7FB] hover:bg-white/[0.04]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </nav>

        {/* Compact Difficulty Strip */}
        <div
          role="group"
          aria-label="Select difficulty"
          className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[#0B0F18] border border-white/[0.08] shadow-[inset_0_1px_3px_rgba(0,0,0,0.55)]"
        >
          {DIFFICULTIES.map((diffId) => {
            const cfg = DIFFICULTY_CONFIG[diffId];
            const active = difficulty === diffId;
            const isHard = diffId === 'hard';
            const dotColor = isHard ? 'bg-[#FF4D6D]' : 'bg-[#34D399]';
            const activeClass = isHard
              ? 'bg-[#FF4D6D]/16 border-[#FF4D6D]/60 text-[#FF7A91] shadow-[inset_0_1px_0_rgba(255,77,109,0.22)]'
              : 'bg-[#34D399]/14 border-[#34D399]/55 text-[#34D399] shadow-[inset_0_1px_0_rgba(52,211,153,0.2)]';
            return (
              <button
                key={diffId}
                type="button"
                onClick={() => onSelectDifficulty(diffId)}
                aria-pressed={active}
                className={`min-h-[32px] px-2 rounded-lg border text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  active
                    ? activeClass
                    : 'border-transparent text-[#C2CCE0] hover:text-[#F4F7FB] hover:bg-white/[0.04]'
                }`}
              >
                {isHard ? (
                  <ShieldAlert
                    className={`w-3 h-3 shrink-0 ${active ? 'text-[#FF4D6D]' : 'text-[#FF4D6D]/75'}`}
                  />
                ) : (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor} ${
                      active ? 'opacity-100 shadow-[0_0_6px_#34D399]' : 'opacity-60'
                    }`}
                  />
                )}
                <span>{cfg.label}</span>
                <span
                  className={`hidden sm:inline font-medium text-[10px] ${
                    active ? 'opacity-90' : 'text-[#9BA8C2]'
                  }`}
                >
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
