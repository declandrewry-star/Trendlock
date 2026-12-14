import type { TumblerTone } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors on locked browsers
    }
  }

  playTap() {
    this.tone(420, 0.045, 'sine', 0.04);
  }

  playLock(toneType: TumblerTone) {
    if (toneType === 'mint') {
      this.tone(523.25, 0.11, 'triangle', 0.08, 0);
      this.tone(659.25, 0.12, 'triangle', 0.08, 0.06);
      this.tone(783.99, 0.18, 'triangle', 0.09, 0.12);
    } else if (toneType === 'amber') {
      this.tone(440, 0.1, 'triangle', 0.07, 0);
      this.tone(554.37, 0.14, 'triangle', 0.07, 0.06);
    } else {
      this.tone(240, 0.14, 'sawtooth', 0.04, 0);
      this.tone(190, 0.18, 'sawtooth', 0.04, 0.08);
    }
  }

  playNearMiss() {
    this.tone(392, 0.08, 'triangle', 0.07, 0);
    this.tone(493.88, 0.14, 'triangle', 0.075, 0.06);
  }

  playMiss() {
    this.tone(260, 0.09, 'sine', 0.05, 0);
    this.tone(215, 0.12, 'sine', 0.05, 0.05);
  }

  playComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.08, i * 0.075));
  }
}

export const soundEngine = new SoundEngine();
