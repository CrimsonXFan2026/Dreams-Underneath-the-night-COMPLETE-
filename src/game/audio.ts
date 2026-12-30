import { ASSETS, AnimatronicId } from './types';

class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private humGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private jumpscareEl: HTMLAudioElement | null = null;
  private lockerEl: HTMLAudioElement | null = null;
  private windUpEl: HTMLAudioElement | null = null;
  private nightClearEl: HTMLAudioElement | null = null;
  private powerdownEl: HTMLAudioElement | null = null;
  private musicBoxEl: HTMLAudioElement | null = null;
  private muted = false;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.jumpscareEl) {
      this.jumpscareEl = new Audio(ASSETS.jumpscareSfx);
      this.jumpscareEl.preload = 'auto';
    }
    if (!this.lockerEl) {
      this.lockerEl = new Audio(ASSETS.lockerSfx);
      this.lockerEl.preload = 'auto';
    }
    if (!this.windUpEl) {
      this.windUpEl = new Audio(ASSETS.windUpSfx);
      this.windUpEl.preload = 'auto';
      this.windUpEl.loop = true;
    }
    if (!this.nightClearEl) {
      this.nightClearEl = new Audio(ASSETS.nightClearSfx);
      this.nightClearEl.preload = 'auto';
    }
    if (!this.powerdownEl) {
      this.powerdownEl = new Audio(ASSETS.powerdownSfx);
      this.powerdownEl.preload = 'auto';
    }
    if (!this.musicBoxEl) {
      this.musicBoxEl = new Audio(ASSETS.freddyMusicBoxSfx);
      this.musicBoxEl.preload = 'auto';
      this.musicBoxEl.loop = true;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.humGain && this.ctx) {
      this.humGain.gain.setTargetAtTime(muted ? 0 : 0.04, this.ctx.currentTime, 0.08);
    }
    if (muted) {
      this.jumpscareEl?.pause();
      this.lockerEl?.pause();
      this.windUpEl?.pause();
      this.nightClearEl?.pause();
      this.powerdownEl?.pause();
      this.musicBoxEl?.pause();
    }
  }

  public startAmbience() {
    this.unlock();
    if (!this.ctx || this.humOsc) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    filter.type = 'lowpass';
    filter.frequency.value = 110;
    gain.gain.value = this.muted ? 0 : 0.04;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.humOsc = osc;
    this.humGain = gain;
  }

  public stopAmbience() {
    if (this.humOsc) {
      try {
        this.humOsc.stop();
        this.humOsc.disconnect();
      } catch {
        // ignore already stopped
      }
      this.humOsc = null;
      this.humGain = null;
    }
    this.stopWindUpLoop();
  }

  public startWindUpLoop() {
    if (this.muted) return;
    this.unlock();
    if (!this.windUpEl) {
      this.windUpEl = new Audio(ASSETS.windUpSfx);
      this.windUpEl.loop = true;
    }
    if (this.windUpEl.paused) {
      this.windUpEl.currentTime = 0;
      this.windUpEl.volume = 0.72;
      void this.windUpEl.play().catch(() => {});
    }
  }

  public stopWindUpLoop() {
    if (this.windUpEl && !this.windUpEl.paused) {
      this.windUpEl.pause();
      this.windUpEl.currentTime = 0;
    }
  }

  public playJumpscare() {
    if (this.muted) return;
    this.unlock();
    if (!this.jumpscareEl) {
      this.jumpscareEl = new Audio(ASSETS.jumpscareSfx);
    }
    this.jumpscareEl.currentTime = 0;
    this.jumpscareEl.volume = 0.85;
    void this.jumpscareEl.play().catch(() => {});
  }

  public playLocker() {
    if (this.muted) return;
    this.unlock();
    if (!this.lockerEl) {
      this.lockerEl = new Audio(ASSETS.lockerSfx);
    }
    this.lockerEl.currentTime = 0;
    this.lockerEl.volume = 0.8;
    void this.lockerEl.play().catch(() => {});
  }

  public playClick(freq = 640, dur = 0.045, vol = 0.08) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.45), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  public playFlashStun() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.24);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.27);
  }

  public playFootstep() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playMaskToggle(puttingOn: boolean) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(puttingOn ? 220 : 340, t);
    osc.frequency.exponentialRampToValueAtTime(puttingOn ? 110 : 210, t + 0.18);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  public playCameraStatic() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.11;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.09;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(t);
  }

  public playNightClear(onEnded?: () => void): () => void {
    let finished = false;
    let fallbackTimer = 0;
    const done = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(fallbackTimer);
      if (onEnded) onEnded();
    };

    if (this.muted) {
      // Short pause when muted so 8:00 AM title still presents cleanly
      fallbackTimer = window.setTimeout(done, 1200);
      return () => {
        finished = true;
        window.clearTimeout(fallbackTimer);
      };
    }

    this.unlock();
    if (!this.nightClearEl) {
      this.nightClearEl = new Audio(ASSETS.nightClearSfx);
    }
    const el = this.nightClearEl;
    el.pause();
    el.currentTime = 0;
    el.volume = 0.88;

    const handleEnded = () => done();
    el.addEventListener('ended', handleEnded, { once: true });

    // Safety fallback in case browser blocks autoplay or metadata delays (~8.5s for the 7.8s WAV)
    fallbackTimer = window.setTimeout(done, 8600);

    void el.play().catch(() => {
      // If autoplay was blocked, reveal buttons quickly instead of stalling forever
      window.clearTimeout(fallbackTimer);
      fallbackTimer = window.setTimeout(done, 1600);
    });

    return () => {
      finished = true;
      window.clearTimeout(fallbackTimer);
      el.removeEventListener('ended', handleEnded);
      el.pause();
    };
  }

  public stopNightClear() {
    if (this.nightClearEl && !this.nightClearEl.paused) {
      this.nightClearEl.pause();
      this.nightClearEl.currentTime = 0;
    }
  }

  public playSixAmChime() {
    this.playNightClear();
  }

  public playPowerdown(onEnded?: () => void): () => void {
    let finished = false;
    let fallbackTimer = 0;
    const done = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(fallbackTimer);
      if (onEnded) onEnded();
    };

    if (this.muted) {
      fallbackTimer = window.setTimeout(done, 1600);
      return () => {
        finished = true;
        window.clearTimeout(fallbackTimer);
      };
    }

    this.unlock();
    if (!this.powerdownEl) {
      this.powerdownEl = new Audio(ASSETS.powerdownSfx);
    }
    const el = this.powerdownEl;
    el.pause();
    el.currentTime = 0;
    el.volume = 0.92;

    const handleEnded = () => done();
    el.addEventListener('ended', handleEnded, { once: true });
    fallbackTimer = window.setTimeout(done, 4200);

    void el.play().catch(() => {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = window.setTimeout(done, 1800);
    });

    return () => {
      finished = true;
      window.clearTimeout(fallbackTimer);
      el.removeEventListener('ended', handleEnded);
      el.pause();
      el.currentTime = 0;
    };
  }

  public startFreddyMusicBox() {
    if (this.muted) return;
    this.unlock();
    if (!this.musicBoxEl) {
      this.musicBoxEl = new Audio(ASSETS.freddyMusicBoxSfx);
      this.musicBoxEl.loop = true;
    }
    this.musicBoxEl.currentTime = 0;
    this.musicBoxEl.volume = 0.85;
    void this.musicBoxEl.play().catch(() => {});
  }

  public stopFreddyMusicBox() {
    if (this.musicBoxEl) {
      this.musicBoxEl.pause();
      this.musicBoxEl.currentTime = 0;
    }
  }

  public stopPowerOutageAudio() {
    if (this.powerdownEl) {
      this.powerdownEl.pause();
      this.powerdownEl.currentTime = 0;
    }
    this.stopFreddyMusicBox();
  }

  public playGrateScrape() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(420, t + 0.14);
    osc.frequency.linearRampToValueAtTime(95, t + 0.32);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  public playVentZap() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.18);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  public playVentDoor(closing: boolean) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(closing ? 140 : 90, t);
    osc.frequency.exponentialRampToValueAtTime(closing ? 46 : 165, t + 0.16);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playJump() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.12);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playAnkleBreak() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Crisp snap + heavy thud drop
    const snap = this.ctx.createOscillator();
    const snapGain = this.ctx.createGain();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(520, t);
    snap.frequency.exponentialRampToValueAtTime(68, t + 0.14);
    snapGain.gain.setValueAtTime(0.24, t);
    snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    snap.connect(snapGain);
    snapGain.connect(this.ctx.destination);
    snap.start(t);
    snap.stop(t + 0.17);

    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(115, t + 0.08);
    thud.frequency.exponentialRampToValueAtTime(36, t + 0.34);
    thudGain.gain.setValueAtTime(0.3, t + 0.08);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    thud.connect(thudGain);
    thudGain.connect(this.ctx.destination);
    thud.start(t + 0.08);
    thud.stop(t + 0.38);
  }

  /** Double low-frequency "lub-dub" heartbeat pulse scaled by danger proximity (0.1..1). */
  public playHeartbeat(intensity = 0.6) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const vol = Math.max(0.05, Math.min(0.45, intensity * 0.42));
    const t = this.ctx.currentTime;
    const playBeat = (offset: number, startFreq: number, peakVol: number) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(32, t + offset + 0.14);
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(peakVol, t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.17);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.18);
    };
    playBeat(0, 74, vol);
    playBeat(0.18, 62, vol * 0.72);
  }

  /** Filtered white-noise gasp when breath gauge runs out inside a locker. */
  public playBreathGasp() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = 0.42;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, t);
    filter.frequency.exponentialRampToValueAtTime(1450, t + 0.14);
    filter.frequency.exponentialRampToValueAtTime(520, t + dur);
    filter.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + dur + 0.02);
  }

  /** Heavy resonant metallic pound when an animatronic bangs on the locker door. */
  public playLockerBang() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'square';
    body.frequency.setValueAtTime(135, t);
    body.frequency.exponentialRampToValueAtTime(42, t + 0.19);
    bodyGain.gain.setValueAtTime(0.32, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    const lowPass = this.ctx.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.setValueAtTime(680, t);
    body.connect(lowPass);
    lowPass.connect(bodyGain);
    bodyGain.connect(this.ctx.destination);
    body.start(t);
    body.stop(t + 0.24);

    // Metallic ring clang
    const ring = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(340, t);
    ring.frequency.exponentialRampToValueAtTime(180, t + 0.16);
    ringGain.gain.setValueAtTime(0.16, t);
    ringGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    ring.connect(ringGain);
    ringGain.connect(this.ctx.destination);
    ring.start(t);
    ring.stop(t + 0.2);
  }

  /** Loud metallic slam + echo when sprinting into a hiding locker. */
  public playLockerSlamLoud() {
    this.playLockerBang();
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.06;
    const echo = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    echo.type = 'sawtooth';
    echo.frequency.setValueAtTime(210, t);
    echo.frequency.exponentialRampToValueAtTime(52, t + 0.34);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, t);
    echo.connect(lp);
    lp.connect(gain);
    gain.connect(this.ctx.destination);
    echo.start(t);
    echo.stop(t + 0.38);
  }

  /** Short double security camera motion alert chirp. */
  public playCameraMotionBeep() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const ping = (offset: number, freq: number) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      gain.gain.setValueAtTime(0.08, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.1);
    };
    ping(0, 1080);
    ping(0.11, 860);
  }

  /** Distance-attenuated footstep tuned per animatronic silhouette. */
  public playCharacterFootstep(id: AnimatronicId, dist: number) {
    if (this.muted || dist > 26) return;
    this.unlock();
    if (!this.ctx) return;
    const atten = Math.max(0.04, Math.min(1, 1 - dist / 26));
    const vol = atten * atten * 0.28;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (id === 'foxy') {
      // Fast metallic pirate-hook clack
      osc.type = 'square';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.065);
      gain.gain.setValueAtTime(vol * 0.9, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    } else if (id === 'freddy') {
      // Heavy booming low stomp
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(86, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.16);
      gain.gain.setValueAtTime(vol * 1.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    } else if (id === 'springtrap') {
      // Eerie metallic creak
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, t);
      osc.frequency.linearRampToValueAtTime(140, t + 0.12);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(380, t);
      gain.gain.setValueAtTime(vol * 0.72, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    } else {
      // Bonnie / Chica / default hollow servo thud
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.11);
      gain.gain.setValueAtTime(vol * 0.9, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    }
  }

  /** Realistic player footstep sound tuned by ground material. */
  public playPlayerStep(surface: 'asphalt' | 'tile' | 'grass' | 'wood' = 'asphalt') {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    if (surface === 'grass') {
      // Short filtered rustle noise burst
      const dur = 0.09;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        ch[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1250;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.08;
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = surface === 'tile' ? 'triangle' : 'sine';
    const baseFreq = surface === 'tile' ? 165 : surface === 'wood' ? 130 : 108;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 16, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.08);
    gain.gain.setValueAtTime(surface === 'tile' ? 0.075 : 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /** Rolling low thunder rumble during storms. */
  public playThunderRumble() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = 1.65;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, 1.4);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(210, t);
    lp.frequency.exponentialRampToValueAtTime(65, t + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  /** Tactical walkie-talkie radio squelch + double chirp. */
  public playRadioChirp() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const beep = (off: number, f: number, d: number) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t + off);
      g.gain.setValueAtTime(0.055, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + d);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + off);
      osc.stop(t + off + d + 0.01);
    };
    beep(0, 1420, 0.045);
    beep(0.06, 1860, 0.055);
  }

  /** Heist vault drill burst & security klaxon. */
  public playHeistAlarm() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.linearRampToValueAtTime(880, t + 0.16);
    osc.frequency.linearRampToValueAtTime(620, t + 0.32);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.35);
  }

  /** Warm retro synth chord for Hotel Suite Jukebox. */
  public playJukeboxChord() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [261.63, 329.63, 392.0, 493.88].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      g.gain.setValueAtTime(0.07, t + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.42);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.44);
    });
  }
}

export const audioEngine = new HorrorAudioEngine();
