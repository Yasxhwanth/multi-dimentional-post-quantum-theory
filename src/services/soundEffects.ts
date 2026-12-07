// Procedural ASMR Sound Design Engine using layered Web Audio synthesis.
// Zero network fetches, zero sample latency, soft analog envelopes & organic pitch jitter.

const ASMR_STORAGE_KEY = 'rnsit_asmr_sound_enabled_v1';

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastKeyAt = 0;
  public enabled = true;

  constructor() {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem(ASMR_STORAGE_KEY);
        if (saved === 'false') this.enabled = false;
      }
    } catch { }
  }

  public setEnabled(next: boolean) {
    this.enabled = next;
    try {
      localStorage.setItem(ASMR_STORAGE_KEY, String(next));
    } catch { }
    if (next) {
      this.playPop();
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer) {
        // 1-second pink-tilted tactile noise buffer reused across clicks, thocks, and paper textures
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate;
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.96300 * b1 + white * 0.2965164;
          b2 = 0.57000 * b2 + white * 1.0526913;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.18));
        }
        this.noiseBuffer = buffer;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.004, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    const offset = Math.random() * 0.45;
    src.start(startTime, offset, duration + 0.02);
    src.stop(startTime + duration + 0.025);
  }

  // Creamy water-droplet / buttery UI bubble pop with natural micro-jitter
  public playPop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const jitter = 0.94 + Math.random() * 0.12;

      // Liquid rising bubble core
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(790 * jitter, now + 0.055);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);

      // Soft warm bottom tap
      this.playFilteredNoise(ctx, now, 0.022, 'bandpass', 1100 * jitter, 650, 2.2, 0.07);
    } catch { }
  }

  // Soft wooden marble / matte tactile switch tick
  public playTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const jitter = 0.92 + Math.random() * 0.16;

      this.playFilteredNoise(ctx, now, 0.018, 'bandpass', 2100 * jitter, 1200, 3.0, 0.065);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.022);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    } catch { }
  }

  // Custom lubed mechanical keyboard "thock" (cream/ink switch ASMR) while typing
  public playTypeKey(isDelete = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const perfNow = performance.now();
    if (perfNow - this.lastKeyAt < 24) return;
    this.lastKeyAt = perfNow;

    try {
      const now = ctx.currentTime;
      const jitter = 0.92 + Math.random() * 0.16;

      // 1. Keycap bottom-out creamy bass thud
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      const baseFreq = isDelete ? 132 : 168;
      body.frequency.setValueAtTime(baseFreq * jitter, now);
      body.frequency.exponentialRampToValueAtTime(isDelete ? 52 : 66, now + 0.036);

      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(isDelete ? 0.12 : 0.105, now + 0.003);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

      body.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      body.start(now);
      body.stop(now + 0.048);

      // 2. Crisp PBT keycap click transient
      this.playFilteredNoise(
        ctx,
        now,
        0.022,
        'bandpass',
        (isDelete ? 1250 : 1850) * jitter,
        850,
        2.6,
        isDelete ? 0.10 : 0.09
      );

      // 3. Subtle spring upstroke click ~22ms later
      if (!isDelete) {
        this.playFilteredNoise(ctx, now + 0.022, 0.014, 'highpass', 2600, 2200, 1.5, 0.025);
      }
    } catch { }
  }

  // Heavy card-stock snap & silky paper rustle when switching branches
  public playCardSnap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Heavy stock thump
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(210, now);
      thump.frequency.exponentialRampToValueAtTime(68, now + 0.055);
      thumpGain.gain.setValueAtTime(0.11, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      thump.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.065);

      // Crisp paper snap + slide tail
      this.playFilteredNoise(ctx, now, 0.032, 'bandpass', 2200, 1100, 1.8, 0.12);
      this.playFilteredNoise(ctx, now + 0.028, 0.075, 'bandpass', 1500, 650, 1.2, 0.055);
    } catch { }
  }

  // Tactile vinyl sticker peel micro-crackle + bouncy pop
  public playStickerPeel() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const jitter = 0.94 + Math.random() * 0.12;

      // Sticky micro-peel crackles
      this.playFilteredNoise(ctx, now, 0.018, 'highpass', 3200, 2600, 1.8, 0.055);
      this.playFilteredNoise(ctx, now + 0.018, 0.022, 'bandpass', 2600, 1800, 2.2, 0.06);

      // Bouncy vinyl pop release
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(390 * jitter, now + 0.015);
      osc.frequency.exponentialRampToValueAtTime(720 * jitter, now + 0.065);
      gain.gain.setValueAtTime(0.0001, now + 0.015);
      gain.gain.linearRampToValueAtTime(0.095, now + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.015);
      osc.stop(now + 0.09);
    } catch { }
  }

  // Heavy rubber stamp slam onto paper ticket ("SEALING...")
  public playPunchStamp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Meaty desk thud
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(135, now);
      sub.frequency.exponentialRampToValueAtTime(40, now + 0.11);
      subGain.gain.setValueAtTime(0.22, now);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.14);

      // Rubber ink pad slap
      this.playFilteredNoise(ctx, now, 0.055, 'bandpass', 950, 320, 1.4, 0.16);
    } catch { }
  }

  // Crisp perforated thermal receipt rip + airy eject whoosh ("LAUNCHING...")
  public playReceiptTear() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Serrated perforation zip bursts along tear line
      for (let i = 0; i < 5; i++) {
        const t = now + i * 0.028;
        this.playFilteredNoise(ctx, t, 0.024, 'bandpass', 3200 - i * 240, 1600, 2.4, 0.095);
      }

      // Soft airy paper launch flutter tail
      this.playFilteredNoise(ctx, now + 0.11, 0.16, 'bandpass', 1800, 620, 0.9, 0.075);
    } catch { }
  }

  // Warm shimmering crystal chime for successful post / milestone
  public playChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66]; // Cmaj9 crystal arpeggio
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.048;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, t);

        const overGain = ctx.createGain();
        overGain.gain.setValueAtTime(0.015, t);
        overGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.072, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

        osc.connect(gain);
        overtone.connect(overGain);
        overGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        overtone.start(t);
        osc.stop(t + 0.6);
        overtone.stop(t + 0.6);
      });
    } catch { }
  }

  // Festive metallic sleigh / jingle bell shimmer + clapper rattle on tap or phone shake
  public playJingle(intensity = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') return;

      const now = ctx.currentTime;
      const vol = Math.max(0.15, Math.min(1, intensity));
      const hits = [0, 0.062, 0.128];
      hits.forEach((offset, hitIdx) => {
        // Brass clapper micro-rattle noise
        this.playFilteredNoise(
          ctx,
          now + offset,
          0.016,
          'highpass',
          4600,
          3800,
          1.4,
          0.045 * vol * (1 - hitIdx * 0.22)
        );

        const partials =
          hitIdx === 0
            ? [2637, 3520, 4435, 5588]
            : hitIdx === 1
              ? [2960, 3951, 4978, 6272]
              : [2637, 3951, 5274];

        partials.forEach((freq, pIdx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = pIdx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq * (0.98 + Math.random() * 0.04), now + offset);

          const peak = (0.042 / (pIdx + 1)) * vol * (1 - hitIdx * 0.2);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.linearRampToValueAtTime(peak, now + offset + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.34);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.36);
        });
      });
    } catch { }
  }
}

export const soundFX = new SoundEffectsEngine();
