import { Calendar, Compass, Lock, Sparkles, X } from 'lucide-react';
import { useEffect } from 'react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export function HowToPlayModal({ open, onClose }: HowToPlayModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
    >
      <div className="vault-card w-full max-w-md rounded-2xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-wider text-[#2EE59D] mb-1">
              <Lock className="w-3.5 h-3.5" />
              <span>How to Play</span>
            </div>
            <h2
              id="how-to-play-title"
              className="font-display font-bold text-xl sm:text-2xl text-[#F4F7FB]"
            >
              Crack the Date Vault
            </h2>
            <p className="text-xs sm:text-sm text-[#8E99B0] mt-0.5">
              5 viral moments per day (2000–2026). Lock Year, Month, and Day for up to 5,000 pts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8E99B0] hover:text-[#F4F7FB] hover:bg-white/[0.06]"
            aria-label="Close How to Play"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mini Tumbler Example */}
        <div className="rounded-xl bg-[#0B0E15] border border-white/[0.08] p-3 flex items-center justify-center gap-2 font-mono-num text-sm font-bold">
          <span className="px-2.5 py-1.5 rounded-lg bg-[#2EE59D]/15 border border-[#2EE59D]/50 text-[#2EE59D]">
            2015
          </span>
          <span className="text-white/30">•</span>
          <span className="px-2.5 py-1.5 rounded-lg bg-[#FFB020]/15 border border-[#FFB020]/50 text-[#FFB020]">
            FEB
          </span>
          <span className="text-white/30">•</span>
          <span className="px-2.5 py-1.5 rounded-lg bg-[#2EE59D]/15 border border-[#2EE59D]/50 text-[#2EE59D]">
            27
          </span>
        </div>

        {/* 3 Visual Steps */}
        <div className="space-y-2.5">
          <div className="flex items-start gap-3 rounded-xl bg-[#0D1119] border border-white/[0.06] p-3">
            <div className="w-8 h-8 rounded-lg bg-[#2EE59D]/15 text-[#2EE59D] flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-sm text-[#F4F7FB]">
                1. Pick Your Difficulty &amp; Crack the Year
              </h3>
              <p className="text-xs text-[#8E99B0] mt-0.5">
                <span className="text-[#2EE59D] font-medium">Easy</span> focuses on 2012–2026 viral hits, <span className="text-[#FFB020] font-medium">Medium</span> adds iconic 2000s classics, and <span className="text-[#FF4D6D] font-medium">Hard</span> unlocks the full 2000–2026 vault. Each wrong year eliminates a wrong decade, and Try 3 scores proximity points!
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl bg-[#0D1119] border border-white/[0.06] p-3">
            <div className="w-8 h-8 rounded-lg bg-[#FFB020]/15 text-[#FFB020] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-sm text-[#F4F7FB]">
                2. Lock the Month
              </h3>
              <p className="text-xs text-[#8E99B0] mt-0.5">
                Use the <span className="text-[#FFB020] font-medium">Co-Trending Bonus Clue</span> (shown right away on Easy, or after a miss on Medium/Hard) plus yellow near-miss hints.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl bg-[#0D1119] border border-white/[0.06] p-3">
            <div className="w-8 h-8 rounded-lg bg-[#2EE59D]/15 text-[#2EE59D] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-sm text-[#F4F7FB]">
                3. Pinpoint the Day (1 shot)
              </h3>
              <p className="text-xs text-[#8E99B0] mt-0.5">
                Tap the peak day on the calendar. Exact hits max out points; close guesses still score big. Round 5 is a <span className="text-[#FFB020] font-semibold">1,400-pt Boss Round</span>!
              </p>
            </div>
          </div>
        </div>

        {/* Visual Color Legend */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <span className="font-mono-num text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#2EE59D]/15 border border-[#2EE59D]/40 text-[#2EE59D]">
            Mint = First-Try / Exact
          </span>
          <span className="font-mono-num text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FFB020]/15 border border-[#FFB020]/40 text-[#FFB020]">
            Amber = Close / Solved
          </span>
          <span className="font-mono-num text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FF4D6D]/15 border border-[#FF4D6D]/40 text-[#FF4D6D]">
            Coral = Missed
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-[#2EE59D] hover:bg-[#3df0aa] text-[#062B1D] font-display font-bold text-base transition-colors"
        >
          Start Today&apos;s Lock →
        </button>
      </div>
    </div>
  );
}
