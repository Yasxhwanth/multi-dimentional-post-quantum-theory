// Procedural Web Audio API sound generator for late-night ambient confession vibes
class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private masterGain: GainNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private currentMode: 'rain' | 'space' | 'drone' = 'rain';

  public init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
  }

  public async start(mode: 'rain' | 'space' | 'drone' = 'rain', volume = 0.3) {
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    if (this.isPlaying) {
      this.stop();
    }

    this.currentMode = mode;
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.01, this.ctx.currentTime);
    this.masterGain.gain.exponentialRampToValueAtTime(volume, this.ctx.currentTime + 1.5);
    this.masterGain.connect(this.ctx.destination);

    // Create 5-second buffer of pink/brown noise
    const bufferSize = this.ctx.sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Brown/Pink filter for soothing rain or ambient drone
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.5; // Gain compensation
    }

    this.noiseNode = this.ctx.createBufferSource();
    this.noiseNode.buffer = buffer;
    this.noiseNode.loop = true;

    this.filterNode = this.ctx.createBiquadFilter();
    if (mode === 'rain') {
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.setValueAtTime(800, this.ctx.currentTime);
      this.filterNode.Q.setValueAtTime(1.0, this.ctx.currentTime);
    } else if (mode === 'space') {
      this.filterNode.type = 'bandpass';
      this.filterNode.frequency.setValueAtTime(320, this.ctx.currentTime);
      this.filterNode.Q.setValueAtTime(3.0, this.ctx.currentTime);
    } else {
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.setValueAtTime(450, this.ctx.currentTime);
    }

    this.noiseNode.connect(this.filterNode);
    this.filterNode.connect(this.masterGain);
    this.noiseNode.start();
    this.isPlaying = true;
  }

  public stop() {
    if (!this.ctx || !this.isPlaying) return;

    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.ctx.currentTime);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.8);
      setTimeout(() => {
        try {
          this.noiseNode?.stop();
          this.noiseNode?.disconnect();
          this.filterNode?.disconnect();
          this.masterGain?.disconnect();
        } catch {
          // ignore
        }
        this.isPlaying = false;
      }, 800);
    } else {
      this.isPlaying = false;
    }
  }

  public toggle(mode: 'rain' | 'space' | 'drone' = 'rain'): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      this.start(mode);
      return true;
    }
  }

  public setVolume(vol: number) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(vol, this.ctx.currentTime);
    }
  }

  public stopImmediate() {
    if (!this.isPlaying) return;
    try {
      this.noiseNode?.stop();
      this.noiseNode?.disconnect();
      this.filterNode?.disconnect();
      this.masterGain?.disconnect();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } catch {
      // ignore
    }
    this.isPlaying = false;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('rnsit-ambient-stopped'));
    }
  }

  public getStatus() {
    return {
      isPlaying: this.isPlaying,
      currentMode: this.currentMode,
    };
  }
}

export const ambientAudio = new AmbientSoundEngine();

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const stopOnLeave = () => ambientAudio.stopImmediate();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopOnLeave();
  });
  window.addEventListener('pagehide', stopOnLeave);
  window.addEventListener('beforeunload', stopOnLeave);
}

