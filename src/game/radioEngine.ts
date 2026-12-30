import { HornStyle, RadioStationId } from './megaPack';

const STATIONS: Record<
  Exclude<RadioStationId, 'off'>,
  { bpm: number; wave: OscillatorType; bassWave: OscillatorType; melody: number[]; bass: number[]; gain: number }
> = {
  arcade: {
    bpm: 146,
    wave: 'square',
    bassWave: 'triangle',
    melody: [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33],
    bass: [130.81, 130.81, 164.81, 164.81, 174.61, 174.61, 196.0, 146.83],
    gain: 0.08,
  },
  lofi: {
    bpm: 84,
    wave: 'sine',
    bassWave: 'sine',
    melody: [329.63, 392.0, 493.88, 392.0, 293.66, 369.99, 440.0, 369.99],
    bass: [110.0, 110.0, 130.81, 130.81, 98.0, 98.0, 123.47, 123.47],
    gain: 0.14,
  },
  spooky: {
    bpm: 96,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [523.25, 493.88, 440.0, 392.0, 349.23, 392.0, 329.63, 261.63],
    bass: [130.81, 0, 123.47, 0, 110.0, 0, 98.0, 0],
    gain: 0.12,
  },
  synthwave: {
    bpm: 122,
    wave: 'sawtooth',
    bassWave: 'sawtooth',
    melody: [440, 523.25, 659.25, 523.25, 440, 392, 329.63, 392],
    bass: [110, 110, 110, 110, 87.31, 87.31, 98, 98],
    gain: 0.065,
  },
};

class RadioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private station: RadioStationId = 'off';
  private volume = 0.45;
  private step = 0;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setStation(next: RadioStationId, vol?: number): void {
    if (vol !== undefined) this.volume = Math.max(0, Math.min(1, vol));
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.station = next;
    this.step = 0;
    if (next === 'off') return;

    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;
    this.masterGain.gain.value = this.volume;
    const cfg = STATIONS[next];
    const intervalMs = Math.max(180, Math.round((60_000 / cfg.bpm) * 0.5));

    const playNote = () => {
      if (this.station === 'off' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const idx = this.step % cfg.melody.length;
      const freq = cfg.melody[idx];
      const bFreq = cfg.bass[idx];

      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = cfg.wave;
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(cfg.gain, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + intervalMs / 1000 * 0.92);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + intervalMs / 1000);
      }

      if (bFreq > 0 && idx % 2 === 0) {
        const bOsc = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bOsc.type = cfg.bassWave;
        bOsc.frequency.setValueAtTime(bFreq, now);
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.exponentialRampToValueAtTime(cfg.gain * 0.9, now + 0.025);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + (intervalMs / 1000) * 1.85);
        bOsc.connect(bg);
        bg.connect(this.masterGain);
        bOsc.start(now);
        bOsc.stop(now + (intervalMs / 1000) * 1.9);
      }

      this.step += 1;
    };

    playNote();
    this.timer = window.setInterval(playNote, intervalMs);
  }

  public stop(): void {
    this.setStation('off');
  }

  public playCarHorn(style: HornStyle): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const playTone = (f1: number, f2: number, dur: number, type: OscillatorType, vol: number, delay = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now + delay);
      if (f2 !== f1) osc.frequency.linearRampToValueAtTime(f2, now + delay + dur);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.exponentialRampToValueAtTime(vol, now + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };
    if (style === 'dual') {
      playTone(440, 440, 0.24, 'sawtooth', 0.1);
      playTone(554.37, 554.37, 0.24, 'sawtooth', 0.09);
    } else if (style === 'air') {
      playTone(175, 170, 0.55, 'sawtooth', 0.14);
      playTone(220, 214, 0.55, 'square', 0.07);
    } else if (style === 'siren') {
      playTone(620, 920, 0.22, 'triangle', 0.13);
      playTone(920, 620, 0.22, 'triangle', 0.13, 0.23);
    } else {
      playTone(392, 392, 0.18, 'triangle', 0.13);
    }
  }
}

export const radioEngine = new RadioEngine();
