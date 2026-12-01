class PwmBuzzerSynth {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private muted = false;
  private currentFreq = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.silence();
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  public sync(active: boolean, freq: number, duty: number): void {
    if (this.muted || !active || duty <= 0 || freq < 40 || freq > 14000) {
      this.silence();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.osc || !this.gain) {
      this.osc = ctx.createOscillator();
      this.gain = ctx.createGain();
      this.osc.type = 'square';
      this.osc.frequency.setValueAtTime(freq, ctx.currentTime);
      const normDuty = Math.max(0.05, Math.min(1, duty / 1023));
      this.gain.gain.setValueAtTime(0.035 * normDuty, ctx.currentTime);
      this.osc.connect(this.gain);
      this.gain.connect(ctx.destination);
      this.osc.start();
      this.currentFreq = freq;
    } else {
      if (Math.abs(this.currentFreq - freq) > 0.5) {
        this.osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.012);
        this.currentFreq = freq;
      }
      const normDuty = Math.max(0.05, Math.min(1, duty / 1023));
      this.gain.gain.setTargetAtTime(0.035 * normDuty, ctx.currentTime, 0.012);
    }
  }

  public silence(): void {
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.01);
    }
    this.currentFreq = 0;
  }

  public playTestBeep(freq = 880, durationMs = 140): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(0.04, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  }
}

export const pwmBuzzerSynth = new PwmBuzzerSynth();
