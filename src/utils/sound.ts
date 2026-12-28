class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.playTone(680, 0.045, 'triangle', 0.06, 0, 520);
  }

  tick() {
    this.playTone(920, 0.03, 'square', 0.035);
  }

  step() {
    this.playTone(140, 0.035, 'triangle', 0.03, 0, 90);
  }

  hit() {
    this.playTone(620, 0.08, 'triangle', 0.09, 0, 980);
  }

  success() {
    this.playTone(523.25, 0.11, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.11, 'triangle', 0.09, 0.08);
    this.playTone(783.99, 0.16, 'triangle', 0.1, 0.16);
    this.playTone(1046.5, 0.24, 'sine', 0.11, 0.24);
  }

  fail() {
    this.playTone(240, 0.15, 'sawtooth', 0.09, 0, 180);
    this.playTone(170, 0.25, 'sawtooth', 0.09, 0.14, 110);
  }

  loot() {
    this.playTone(880, 0.07, 'sine', 0.08, 0);
    this.playTone(1318.5, 0.14, 'sine', 0.09, 0.06);
  }

  alarm() {
    this.playTone(720, 0.16, 'sawtooth', 0.07, 0, 540);
    this.playTone(540, 0.16, 'sawtooth', 0.07, 0.18, 720);
  }

  missionPassed() {
    // GTA-inspired dramatic brass/synth chord progression
    this.playTone(261.63, 0.35, 'triangle', 0.1, 0);
    this.playTone(329.63, 0.35, 'triangle', 0.09, 0.12);
    this.playTone(392.0, 0.4, 'triangle', 0.09, 0.24);
    this.playTone(523.25, 0.65, 'sine', 0.12, 0.36);
    this.playTone(659.25, 0.65, 'triangle', 0.08, 0.36);
  }

  busted() {
    this.playTone(220, 0.3, 'sawtooth', 0.09, 0, 190);
    this.playTone(185, 0.35, 'sawtooth', 0.09, 0.28, 145);
    this.playTone(130, 0.6, 'sawtooth', 0.1, 0.56, 92);
  }
}

export const sound = new SoundEngine();
