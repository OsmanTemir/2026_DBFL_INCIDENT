import type { EmotionMode, SpeakerId } from '../types/game';

/**
 * 100% Web Audio API Procedural Horror & Undertale Speech Engine
 * Zero external MP3 files required.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastBlipTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay policy will unlock on first pointer gesture
      });
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /** Telsiz açılma cızırtısı + roger chirp */
  public playRadioOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, now);
    filter.Q.setValueAtTime(2.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(1640, now + 0.09);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.07, now + 0.03);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now + 0.03);
    osc.stop(now + 0.12);
  }

  /** Telsiz kapanma cızırtısı */
  public playRadioClose(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(3.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.12, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.07);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.06, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Undertale tarzı karaktere özel harf harf konuşma bip sesi */
  public playSpeechBlip(
    speaker: SpeakerId,
    emotion: EmotionMode = 'normal',
    isMimic = false
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBlipTime < 0.026) return;
    this.lastBlipTime = now;

    const baseFreqMap: Record<SpeakerId, number> = {
      osman: 215,
      kerem: 285,
      ebubekir: 180,
      sefa: 325,
      afsin: 112,
      sistem: 440,
      telsiz: 250,
    };

    const waveMap: Record<SpeakerId, OscillatorType> = {
      osman: 'square',
      kerem: 'triangle',
      ebubekir: 'sawtooth',
      sefa: 'triangle',
      afsin: 'sawtooth',
      sistem: 'sine',
      telsiz: 'square',
    };

    let freq = baseFreqMap[speaker] ?? 220;
    const jitter = (Math.random() - 0.5) * 14;
    freq += jitter;

    if (emotion === 'tremble') {
      freq += (Math.random() - 0.5) * 28;
    } else if (emotion === 'panic') {
      freq *= 1.12 + (Math.random() - 0.5) * 0.22;
    } else if (emotion === 'glitch') {
      freq *= 0.65 + Math.random() * 0.85;
    }

    const osc = ctx.createOscillator();
    osc.type = isMimic || speaker === 'afsin' ? 'sawtooth' : waveMap[speaker];
    osc.frequency.setValueAtTime(Math.max(65, freq), now);

    // Afşin taklitçisi için hafif detone/bozuk frekans kayması
    if (isMimic || speaker === 'afsin') {
      const detuneDrift = (Math.random() > 0.5 ? 1 : -1) * (35 + Math.random() * 45);
      osc.detune.setValueAtTime(detuneDrift, now);
      osc.frequency.linearRampToValueAtTime(
        Math.max(55, freq * (0.88 + Math.random() * 0.14)),
        now + 0.048
      );
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isMimic ? 980 : 1850, now);

    const gain = ctx.createGain();
    const peak = speaker === 'sistem' ? 0.035 : 0.055;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Kalp atışı (lub-dub) */
  public playHeartbeat(intensity = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.32, 0.16 * intensity);

    const beat = (offset: number, startHz: number, endHz: number, amp: number) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endHz, now + offset + 0.14);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(amp, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    };

    beat(0, 72, 34, vol);
    beat(0.18, 60, 30, vol * 0.72);
  }

  /** Kilitli / sürgülü kapı metalik sesi */
  public playLockedDoor(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const clank = (offset: number, pitch: number) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now + offset);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + offset + 0.09);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    };

    clank(0, 175);
    clank(0.11, 240);
    clank(0.22, 130);
  }

  /** Kamera / El feneri flaş patlama sesi */
  public playFlashBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Transient bright snap
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.25);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1600, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // High-voltage capacitor recharge whine
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(4200, now + 0.55);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.001, now + 0.04);
    oGain.gain.linearRampToValueAtTime(0.06, now + 0.14);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now + 0.04);
    osc.stop(now + 0.6);
  }

  /** Sabah 06:00 okul zili */
  public playMorningBell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const partials = [784, 1568, 2349, 3136];
    for (let strike = 0; strike < 6; strike++) {
      const t = now + strike * 0.26;
      partials.forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(hz, t);

        const gain = ctx.createGain();
        const amp = 0.09 / (idx + 1);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(amp, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    }
  }

  /** Jumpscare ses patlaması */
  public playJumpscare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Harsh dissonant cluster
    const freqs = [142, 211, 389, 733, 1187];
    freqs.forEach((hz) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.linearRampToValueAtTime(hz * 0.82, now + 0.72);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.8);
    });

    // Roaring distorted white noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.8);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.Q.setValueAtTime(0.8, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.38, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  /** Kırmızı glitch statik kesilme sesi (taklitçi deşifre olduğunda) */
  public playStaticGlitch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.42);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Creepy descending mimic chuckle pulses
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340 - i * 48, t);
      osc.frequency.linearRampToValueAtTime(240 - i * 35, t + 0.07);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }

  /** Eşya / Kara Kutu alma sesi */
  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [520, 740].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now + idx * 0.07);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, now + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.16);
    });
  }

  /** Fener aç/kapa mekanik tık sesi */
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }
}

export const audioEngine = new AudioEngine();
