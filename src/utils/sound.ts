// Lightweight Web Audio API sound synthesizer — 100% offline, zero external files
// Safely unlocks AudioContext on first mobile/WebView user gesture without throwing.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlockBound = false;

  constructor() {
    this.bindFirstGestureUnlock();
  }

  private bindFirstGestureUnlock() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const unlock = () => {
      if (this.muted) return;
      try {
        const ctx = this.ensureContext();
        if (ctx && ctx.state === 'suspended') {
          void ctx.resume().catch(() => {
            // Ignore autoplay restriction errors cleanly
          });
        }
      } catch {
        // Ignore
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (this.ctx && this.ctx.state === 'closed') {
        this.ctx = null;
      }
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private scheduleOscillator(
    ctx: AudioContext,
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay: number,
    endFreq?: number
  ) {
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.max(0.001, volume), now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore cleanup errors
        }
      };

      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Never crash UI on WebView audio quirks
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (!this.muted) {
            this.scheduleOscillator(ctx, freq, duration, type, volume, delay, endFreq);
          }
        })
        .catch(() => {
          // Ignore suspended resume rejection silently
        });
      return;
    }

    this.scheduleOscillator(ctx, freq, duration, type, volume, delay, endFreq);
  }

  public playFlip() {
    this.playTone(320, 0.075, 'triangle', 0.06, 0, 520);
  }

  public playClick() {
    this.playTone(540, 0.04, 'sine', 0.035, 0, 620);
  }

  public playCorrect() {
    this.playTone(523.25, 0.12, 'sine', 0.08, 0); // C5
    this.playTone(659.25, 0.18, 'sine', 0.085, 0.09); // E5
  }

  public playWrong() {
    this.playTone(260, 0.14, 'triangle', 0.06, 0, 210);
    this.playTone(195, 0.18, 'triangle', 0.055, 0.11, 175);
  }

  public playLevelUp() {
    this.playTone(523.25, 0.12, 'sine', 0.08, 0); // C5
    this.playTone(659.25, 0.12, 'sine', 0.08, 0.09); // E5
    this.playTone(783.99, 0.14, 'sine', 0.09, 0.18); // G5
    this.playTone(1046.5, 0.28, 'sine', 0.095, 0.27); // C6
  }
}

export const soundEngine = new SoundEngine();
