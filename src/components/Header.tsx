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
    <header className="w-full border-b border-[#2B303B] bg-[#101216]/95 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-2xl mx-auto px-3 sm:px-5 py-1.5 sm:py-2 flex flex-col gap-1.5">
        {/* Top Row: Brand + Desktop Mode Tabs + Action Icons */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectMode('daily')}
            className="flex items-center gap-2 min-h-[40px] text-left group focus:outline-none shrink-0"
            aria-label="TrendLock Home"
          >
            <div className="w-8 h-8 rounded-md bg-[#1A1D24] border border-[#343A46] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] group-hover:border-[#22C55E]/70 transition-colors relative">
              <Lock className="w-3.5 h-3.5 text-[#22C55E]" />
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#22C55E] shadow-[0_0_5px_#22C55E]" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-xl sm:text-2xl tracking-wider uppercase text-[#F1F3F5]">
                TrendLock
              </span>
              {streak > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40"
                  title={`${streak}-day Daily streak${streakFreezes > 0 ? ` • ${streakFreezes} Freeze ready` : ''}`}
                >
                  <Flame className="w-3 h-3 fill-[#F59E0B]/30" />
                  {streak}
                  {streakFreezes > 0 ? ` ❄️${streakFreezes}` : ''}
                </span>
              )}
            </div>
          </button>

          {/* Desktop Inline Mode Tabs */}
          <nav
            aria-label="Game modes"
            className="hidden sm:grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#0A0C0F] border border-[#272C36]"
          >
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#22C55E] text-[#052010] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                      : 'text-[#B8C0CC] hover:text-[#F1F3F5] hover:bg-white/[0.05]'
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
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md text-[#B8C0CC] hover:text-[#F1F3F5] hover:bg-white/[0.06] transition-colors"
              aria-label="Open Stats & Career Level"
              title="Stats & Career"
            >
              <BarChart3 className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md text-[#B8C0CC] hover:text-[#F1F3F5] hover:bg-white/[0.06] transition-colors"
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundEnabled ? 'Sound On' : 'Sound Muted'}
            >
              {soundEnabled ? (
                <Volume2 className="w-[18px] h-[18px] text-[#22C55E]" />
              ) : (
                <VolumeX className="w-[18px] h-[18px]" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md text-[#B8C0CC] hover:text-[#F1F3F5] hover:bg-white/[0.06] transition-colors"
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
          className="grid sm:hidden grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#0A0C0F] border border-[#272C36]"
        >
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode(m.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[34px] px-1.5 rounded-md text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#22C55E] text-[#052010] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'text-[#B8C0CC] hover:text-[#F1F3F5] hover:bg-white/[0.04]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </nav>

        {/* Security Clearance Difficulty Selector */}
        <div
          role="group"
          aria-label="Select difficulty"
          className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#0A0C0F] border border-[#272C36]"
        >
          {DIFFICULTIES.map((diffId) => {
            const cfg = DIFFICULTY_CONFIG[diffId];
            const active = difficulty === diffId;
            const isHard = diffId === 'hard';
            const dotColor = isHard ? 'bg-[#EF4444]' : 'bg-[#22C55E]';
            const activeClass = isHard
              ? 'bg-[#EF4444]/16 border-[#EF4444]/60 text-[#FCA5A5]'
              : 'bg-[#22C55E]/14 border-[#22C55E]/55 text-[#4ADE80]';
            return (
              <button
                key={diffId}
                type="button"
                onClick={() => onSelectDifficulty(diffId)}
                aria-pressed={active}
                className={`min-h-[32px] px-2 rounded-md border text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  active
                    ? activeClass
                    : 'border-transparent text-[#B8C0CC] hover:text-[#F1F3F5] hover:bg-white/[0.04]'
                }`}
              >
                {isHard ? (
                  <ShieldAlert
                    className={`w-3 h-3 shrink-0 ${active ? 'text-[#EF4444]' : 'text-[#EF4444]/75'}`}
                  />
                ) : (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor} ${
                      active ? 'opacity-100 shadow-[0_0_6px_#22C55E]' : 'opacity-50'
                    }`}
                  />
                )}
                <span>{cfg.label}</span>
                <span
                  className={`hidden sm:inline font-normal text-[10px] ${
                    active ? 'opacity-90' : 'text-[#8B95A5]'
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
