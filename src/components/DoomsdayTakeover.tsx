import React, { useEffect, useRef, useCallback, useState } from 'react';
import { DOOM_TRACK_ID, DOOM_FALLBACK_AUDIO_URL, getSharedDoomAudio } from '../config/theme';

// SIENNA SPIRO — "The End Of The World (From 'Avengers: Doomsday')"
const END_OF_THE_WORLD_TRACK_ID = DOOM_TRACK_ID;
const FALLBACK_PREVIEW_URL = DOOM_FALLBACK_AUDIO_URL;

export type DoomBurnPhase = 'idle' | 'waiting_tap' | 'burning' | 'burned';

interface DoomsdayTakeoverProps {
  active: boolean;
  burnRevealRef: React.RefObject<HTMLDivElement | null>;
  onBurnPhaseChange: (phase: DoomBurnPhase) => void;
}

/**
 * Real-time 3D WebGL Raymarched Ferrofluid + Intermittent Dr. Doom Green Magic Takeover.
 * Drives `burnRevealRef.current.style.clipPath` in lockstep with the 3D GPU ferrofluid front.
 */
export const DoomsdayTakeover: React.FC<DoomsdayTakeoverProps> = ({
  active,
  burnRevealRef,
  onBurnPhaseChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [localPhase, setLocalPhase] = useState<DoomBurnPhase>('idle');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const resolvedUrlRef = useRef<string>(FALLBACK_PREVIEW_URL);
  const playStartedRef = useRef<boolean>(false);
  const playInFlightRef = useRef<boolean>(false);
  const burnActiveRef = useRef<boolean>(false);
  const listenersAttachedRef = useRef<WeakSet<HTMLAudioElement>>(new WeakSet());

  const updatePhase = useCallback(
    (next: DoomBurnPhase) => {
      setLocalPhase(next);
      onBurnPhaseChange(next);
    },
    [onBurnPhaseChange]
  );

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    fetch(`https://itunes.apple.com/lookup?id=${END_OF_THE_WORLD_TRACK_ID}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const match = (data.results || [])[0];
        if (match?.previewUrl && match.previewUrl !== resolvedUrlRef.current) {
          resolvedUrlRef.current = match.previewUrl;
          // Never swap src mid-playback or while buffering an active play() attempt (causes AbortError!)
          if (audioRef.current && audioRef.current.paused && !playInFlightRef.current && !playStartedRef.current) {
            audioRef.current.src = match.previewUrl;
          }
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [active]);

  const BASE_AUDIO_VOLUME = 0.68;

  const applyVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    if (gainNodeRef.current && audioCtxRef.current && audioCtxRef.current.state === 'running') {
      try {
        gainNodeRef.current.gain.setTargetAtTime(clamped, audioCtxRef.current.currentTime, 0.04);
      } catch { /* ignore */ }
    }
  }, []);

  const ensureAudio = useCallback(() => {
    const audio = audioRef.current || getSharedDoomAudio(resolvedUrlRef.current);
    if (!audio) return null;
    if (!listenersAttachedRef.current.has(audio)) {
      listenersAttachedRef.current.add(audio);
      // Smooth exponential fade-out across the final 5.5s so preview never cuts off mid-lyric
      audio.addEventListener('timeupdate', () => {
        const dur = audio.duration;
        if (!Number.isFinite(dur) || dur <= 6) return;
        const remaining = dur - audio.currentTime;
        if (remaining <= 5.5) {
          const k = Math.max(0, remaining / 5.5);
          applyVolume(BASE_AUDIO_VOLUME * k * k);
        } else if (audio.currentTime < 0.8) {
          applyVolume(BASE_AUDIO_VOLUME * Math.min(1, audio.currentTime / 0.8));
        }
      });
      // Retry with fresh lookup stream if cached fallback URL fails
      audio.addEventListener('error', () => {
        if (resolvedUrlRef.current !== audio.src) {
          audio.src = resolvedUrlRef.current;
          if (!playStartedRef.current) {
            void audio.play().catch(() => {});
          }
        }
      });
    }
    audioRef.current = audio;
    return audio;
  }, [applyVolume]);

  const stopAudio = useCallback(() => {
    playStartedRef.current = false;
    playInFlightRef.current = false;
    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      if (audioRef.current.readyState > 0) {
        audioRef.current.currentTime = 0;
      }
    }
  }, []);

  const fadeOutAndStop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audio.paused) {
      stopAudio();
      return;
    }
    if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);
    const startVol = audio.volume;
    const t0 = performance.now();
    const FADE_MS = 550;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / FADE_MS);
      applyVolume(startVol * (1 - k));
      if (k < 1) {
        fadeRafRef.current = requestAnimationFrame(step);
      } else {
        fadeRafRef.current = null;
        stopAudio();
      }
    };
    fadeRafRef.current = requestAnimationFrame(step);
  }, [applyVolume, stopAudio]);

  const startMusic = useCallback(async (): Promise<boolean> => {
    if (playStartedRef.current && audioRef.current && !audioRef.current.paused) {
      return true;
    }
    if (playInFlightRef.current) return false;
    playInFlightRef.current = true;
    try {
      if (fadeRafRef.current) {
        cancelAnimationFrame(fadeRafRef.current);
        fadeRafRef.current = null;
      }
      const audio = ensureAudio();
      if (!audio) return false;
      if (audio.src !== resolvedUrlRef.current && audio.paused) {
        audio.src = resolvedUrlRef.current;
      }

      // If audio is already actively playing from Admin button tap, adopt it immediately!
      if (!audio.paused && audio.currentTime > 0 && !audio.ended) {
        playStartedRef.current = true;
        return true;
      }

      // Attach Web Audio GainNode when AudioContext is unlocked (needed for iOS Safari volume fade)
      if (!audioCtxRef.current && typeof window !== 'undefined') {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          try {
            const ctx = new Ctx();
            if (ctx.state === 'running') {
              const src = ctx.createMediaElementSource(audio);
              const gain = ctx.createGain();
              gain.gain.value = BASE_AUDIO_VOLUME;
              src.connect(gain);
              gain.connect(ctx.destination);
              audioCtxRef.current = ctx;
              gainNodeRef.current = gain;
            } else {
              void ctx.close().catch(() => {});
            }
          } catch { /* fallback to native audio.volume */ }
        }
      }

      audio.muted = false;
      if (audio.readyState > 0 && audio.currentTime > 0.05) {
        audio.currentTime = 0;
      }
      applyVolume(BASE_AUDIO_VOLUME);
      // Invoke play() synchronously before awaiting so mobile gesture tokens stay valid
      const playPromise = audio.play();
      await playPromise;
      playStartedRef.current = true;
      return true;
    } catch {
      return false;
    } finally {
      playInFlightRef.current = false;
    }
  }, [applyVolume, ensureAudio]);

  const runBurnAnimation = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    updatePhase('burning');

    const canvas = canvasRef.current;
    if (!canvas) {
      updatePhase('burned');
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      updatePhase('burned');
      return;
    }

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(480, Math.floor(window.innerHeight * dpr));
    };
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    // Pre-seed deterministic Jack Kirby Krackle clusters & comic bursts along the diagonal sweep
    const krackleSeeds = Array.from({ length: 46 }, (_, idx) => ({
      angleFrac: (idx + 0.5) / 46,
      radialOffset: ((idx * 37) % 100) / 100 - 0.5,
      sizeMul: 0.55 + (((idx * 53) % 100) / 100) * 1.15,
      phase: idx * 0.9,
      isEmerald: idx % 3 === 0,
    }));

    const comicPopWords = [
      { word: 'DOOM!', at: 0.08, angleFrac: 0.34, fill: '#00FF66', rot: -0.14 },
      { word: 'ZAP!', at: 0.22, angleFrac: 0.64, fill: '#FFE600', rot: 0.16 },
      { word: 'KRAK!', at: 0.36, angleFrac: 0.24, fill: '#00FF66', rot: -0.11 },
      { word: 'SHATTER!', at: 0.50, angleFrac: 0.52, fill: '#7C3AED', rot: 0.10 },
      { word: 'THOOM!', at: 0.64, angleFrac: 0.72, fill: '#FF1E6E', rot: -0.13 },
      { word: 'OBEY!', at: 0.78, angleFrac: 0.42, fill: '#00FF66', rot: 0.09 },
    ];

    const speedRays = Array.from({ length: 24 }, (_, idx) => ({
      theta: -Math.PI / 2 + ((idx + 0.3) / 24) * (Math.PI / 2),
      width: 2 + (idx % 3) * 1.8,
      phase: idx * 0.7,
    }));

    const drawComicBurst = (
      cx: number,
      cy: number,
      outerR: number,
      innerR: number,
      points: number,
      fill: string,
      stroke: string,
      lineW: number
    ) => {
      ctx.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / points;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke;
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    const drawLightningBolt = (x1: number, y1: number, x2: number, y2: number, jitter: number, seed: number) => {
      const steps = 7;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let s = 1; s < steps; s++) {
        const frac = s / steps;
        const mx = x1 + (x2 - x1) * frac;
        const my = y1 + (y2 - y1) * frac;
        const off = Math.sin(seed * 4.3 + s * 7.1) * jitter;
        const dx = -(y2 - y1);
        const dy = x2 - x1;
        const len = Math.hypot(dx, dy) || 1;
        ctx.lineTo(mx + (dx / len) * off, my + (dy / len) * off);
      }
      ctx.lineTo(x2, y2);

      // Thick comic ink outline
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0A0A0A';
      ctx.lineWidth = 11;
      ctx.stroke();

      // Neon emerald plasma
      ctx.strokeStyle = '#00FF66';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Razor white hot comic core
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    };

    const BURN_DURATION_MS = 9000;
    let animStartTime: number | null = null;

    const frame = (now: number) => {
      if (animStartTime === null) animStartTime = now;
      const elapsed = Math.max(0, now - animStartTime);
      const rawT = Math.max(0, Math.min(1, elapsed / BURN_DURATION_MS));
      const smooth = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const ease = rawT * 0.72 + smooth * 0.28;
      const timeSec = elapsed * 0.001;

      const w = canvas.width;
      const h = canvas.height;
      const maxDiag = Math.hypot(w, h);
      const frontR = Math.max(0, (-0.04 + ease * 1.15) * maxDiag);
      const fadeAlpha = rawT > 0.88 ? Math.max(0, 1 - (rawT - 0.88) / 0.12) : 1;

      // Sync clipped Doomsday Comic Page reveal right behind the jagged ink wavefront
      if (burnRevealRef.current) {
        const revealR = Math.max(0, frontR - maxDiag * 0.03);
        const pct = Math.min(165, (revealR / maxDiag) * 141.5);
        burnRevealRef.current.style.clipPath = `circle(${pct.toFixed(2)}% at 0% 100%)`;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = fadeAlpha;

      const originX = 0;
      const originY = h;
      const bandWidth = Math.max(60, maxDiag * 0.105);

      // 0. Kinetic Spider-Verse Speed Lines radiating across the wavefront
      for (const ray of speedRays) {
        const rIn = Math.max(20, frontR - bandWidth * 1.4);
        const rOut = frontR + bandWidth * (1.35 + 0.45 * Math.sin(timeSec * 8 + ray.phase));
        ctx.beginPath();
        ctx.moveTo(originX + Math.cos(ray.theta) * rIn, originY + Math.sin(ray.theta) * rIn);
        ctx.lineTo(originX + Math.cos(ray.theta) * rOut, originY + Math.sin(ray.theta) * rOut);
        ctx.strokeStyle = 'rgba(0, 255, 102, 0.35)';
        ctx.lineWidth = ray.width * 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(10, 10, 10, 0.48)';
        ctx.lineWidth = ray.width * 0.9;
        ctx.stroke();
      }

      // 1. 3-Layer Sawtooth Comic Ink & Emerald/Lime Halftone Wavefront Ring
      const spikesCount = 38;
      const drawJaggedBand = (radiusOffset: number, width: number, jitterScale: number, fillStyle: string, strokeStyle?: string, lineWidth = 0) => {
        ctx.beginPath();
        for (let i = 0; i <= spikesCount; i++) {
          const theta = -Math.PI / 2 + (i / spikesCount) * (Math.PI / 2);
          const saw = i % 2 === 0 ? 1 : -0.78;
          const wobble = Math.sin(timeSec * 6.0 + i * 1.8) * jitterScale * 0.42;
          const r = Math.max(0, frontR + radiusOffset + saw * jitterScale + wobble);
          const x = originX + Math.cos(theta) * r;
          const y = originY + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = spikesCount; i >= 0; i--) {
          const theta = -Math.PI / 2 + (i / spikesCount) * (Math.PI / 2);
          const saw = i % 2 === 0 ? -0.62 : 0.84;
          const r = Math.max(0, frontR + radiusOffset - width + saw * jitterScale * 0.6);
          const x = originX + Math.cos(theta) * r;
          const y = originY + Math.sin(theta) * r;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
        if (strokeStyle && lineWidth > 0) {
          ctx.lineWidth = lineWidth;
          ctx.strokeStyle = strokeStyle;
          ctx.stroke();
        }
      };

      // Outer Acid-Lime Halo Flash
      drawJaggedBand(bandWidth * 0.35, bandWidth * 0.7, bandWidth * 0.36, '#A3E635', '#0A0A0A', 4);
      // Neon Latveria Emerald Surge Band
      drawJaggedBand(bandWidth * 0.16, bandWidth * 0.95, bandWidth * 0.30, '#00FF66', '#0A0A0A', 5);
      // Heavy Comic Ink Crest Band
      drawJaggedBand(-bandWidth * 0.04, bandWidth * 0.85, bandWidth * 0.26, '#0A0A0A', '#00FF66', 3.5);

      // 2. Ben-Day Emerald Halftone Dots + Jack Kirby Krackle Clusters
      for (let idx = 0; idx < krackleSeeds.length; idx++) {
        const seed = krackleSeeds[idx];
        const theta = -Math.PI / 2 + seed.angleFrac * (Math.PI / 2);
        const r = frontR + seed.radialOffset * bandWidth * 1.45;
        if (r < 24 || r > maxDiag * 1.15) continue;

        const cx = originX + Math.cos(theta) * r;
        const cy = originY + Math.sin(theta) * r;
        const baseRad = Math.max(6, maxDiag * 0.0155 * seed.sizeMul * (0.75 + 0.38 * Math.sin(timeSec * 6.5 + seed.phase)));

        ctx.beginPath();
        ctx.arc(cx, cy, baseRad, 0, Math.PI * 2);
        ctx.fillStyle = seed.isEmerald ? '#00FF66' : '#0A0A0A';
        ctx.fill();
        ctx.lineWidth = Math.max(2.5, baseRad * 0.28);
        ctx.strokeStyle = seed.isEmerald ? '#0A0A0A' : '#00FF66';
        ctx.stroke();
      }

      // 3. Comic Zig-Zag Emerald Lightning Bolts snapping out from wavefront (with branches)
      for (let b = 0; b < 7; b++) {
        const theta = -Math.PI / 2 + ((b + 0.45 + 0.25 * Math.sin(timeSec * 3.4 + b * 2.1)) / 7) * (Math.PI / 2);
        const rStart = Math.max(0, frontR - bandWidth * 0.3);
        const rEnd = frontR + bandWidth * (1.05 + 0.6 * Math.abs(Math.sin(timeSec * 7.5 + b)));
        drawLightningBolt(
          originX + Math.cos(theta) * rStart,
          originY + Math.sin(theta) * rStart,
          originX + Math.cos(theta) * rEnd,
          originY + Math.sin(theta) * rEnd,
          bandWidth * 0.36,
          Math.floor(timeSec * 14) + b * 17
        );
      }

      // 4. Pop-Art Comic Action Starbursts ("DOOM!", "ZAP!", "KRAK!", "SHATTER!", "THOOM!", "OBEY!")
      for (const pop of comicPopWords) {
        const dt = rawT - pop.at;
        if (dt < 0 || dt > 0.26) continue;
        const life = dt / 0.26;
        const popScale = life < 0.18 ? life / 0.18 : life > 0.78 ? (1 - life) / 0.22 : 1;
        const theta = -Math.PI / 2 + pop.angleFrac * (Math.PI / 2);
        const r = Math.max(bandWidth, frontR - bandWidth * 0.05);
        const px = originX + Math.cos(theta) * r;
        const py = originY + Math.sin(theta) * r;
        const burstR = Math.max(52, maxDiag * 0.074) * popScale;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(pop.rot);
        drawComicBurst(6, 6, burstR, burstR * 0.62, 12, '#0A0A0A', '#0A0A0A', 3);
        drawComicBurst(0, 0, burstR, burstR * 0.62, 12, pop.fill, '#0A0A0A', 4.5);

        ctx.font = `900 ${Math.round(burstR * 0.4)}px "Bangers", "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(3.5, burstR * 0.085);
        ctx.strokeStyle = '#0A0A0A';
        ctx.strokeText(pop.word, 0, 2);
        ctx.fillStyle = pop.fill === '#FFE600' ? '#FF1E6E' : '#FFFFFF';
        ctx.fillText(pop.word, 0, 2);
        ctx.restore();
      }

      ctx.restore();

      if (rawT < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        window.removeEventListener('resize', syncCanvasSize);
        if (burnRevealRef.current) {
          burnRevealRef.current.style.clipPath = '';
        }
        burnActiveRef.current = false;
        updatePhase('burned');
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [burnRevealRef, updatePhase]);

  useEffect(() => {
    if (!active) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopAudio();
      if (burnRevealRef.current) {
        burnRevealRef.current.style.clipPath = '';
      }
      updatePhase('idle');
      return;
    }

    let cancelled = false;
    let pointerCleanup: (() => void) | null = null;
    let burnStarted = false;
    playStartedRef.current = false;
    burnActiveRef.current = true;

    const startBurnOnce = () => {
      if (cancelled || burnStarted) return;
      burnStarted = true;
      runBurnAnimation();
    };

    const audio = ensureAudio();
    if (!audio) {
      startBurnOnce();
      return;
    }

    // If audio starts producing frames (or was already playing from Admin click), sync burn start right with audio!
    const onPlaying = () => {
      playStartedRef.current = true;
      if (pointerCleanup) pointerCleanup();
      startBurnOnce();
    };

    if (!audio.paused && audio.readyState >= 2) {
      playStartedRef.current = true;
      startBurnOnce();
    } else {
      audio.addEventListener('playing', onPlaying, { once: true });
      // Cap buffering wait at 2.2s so slow mobile networks never stall visuals
      const bufferCapTimer = setTimeout(() => {
        startBurnOnce();
      }, 2200);

      (async () => {
        const played = await startMusic();
        clearTimeout(bufferCapTimer);
        if (cancelled) return;
        if (played) {
          startBurnOnce();
          return;
        }
        // Autoplay blocked by OS before first touch: start visuals now and allow tap ONLY DURING transition!
        startBurnOnce();
        const unlockEvents = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'] as const;
        const cleanup = () => {
          unlockEvents.forEach((ev) => window.removeEventListener(ev, unlockOnTouch));
          pointerCleanup = null;
        };
        const unlockOnTouch = () => {
          // Never suddenly burst intro music AFTER the 9s transition has already finished
          if (cancelled || playStartedRef.current || !burnActiveRef.current) {
            cleanup();
            return;
          }
          void startMusic().then((ok) => {
            if (ok || cancelled) cleanup();
          });
        };
        unlockEvents.forEach((ev) => window.addEventListener(ev, unlockOnTouch, { passive: true }));
        pointerCleanup = cleanup;
      })();

      window.addEventListener('rnsit-stop-doom-audio', fadeOutAndStop);

      return () => {
        cancelled = true;
        burnActiveRef.current = false;
        clearTimeout(bufferCapTimer);
        audio.removeEventListener('playing', onPlaying);
        window.removeEventListener('rnsit-stop-doom-audio', fadeOutAndStop);
        if (pointerCleanup) pointerCleanup();
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      };
    }

    window.addEventListener('rnsit-stop-doom-audio', fadeOutAndStop);

    return () => {
      cancelled = true;
      burnActiveRef.current = false;
      audio.removeEventListener('playing', onPlaying);
      window.removeEventListener('rnsit-stop-doom-audio', fadeOutAndStop);
      if (pointerCleanup) pointerCleanup();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [active, burnRevealRef, ensureAudio, fadeOutAndStop, runBurnAnimation, startMusic, stopAudio, updatePhase]);

  if (!active) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-[70]"
      />
      {localPhase === 'burning' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[75] overflow-hidden"
        >
          {/* Top-Left Classic Comic Book Narrator Slam Box */}
          <div className="absolute top-3 left-3 sm:top-5 sm:left-6 -rotate-2 animate-pop-in">
            <div className="bg-[#FFE600] border-[3.5px] border-black px-3 py-1.5 shadow-[5px_5px_0px_#00FF66]">
              <div className="font-mono font-black text-[9px] sm:text-[10px] uppercase tracking-widest text-black leading-none">
                MEANWHILE IN LATVERIA • ISSUE #DOOM
              </div>
              <div
                className="comic-font text-xl sm:text-3xl tracking-wider uppercase leading-none text-[#00FF66] mt-0.5"
                style={{ WebkitTextStroke: '1.5px #0A0A0A', textShadow: '2px 2px 0px #0A0A0A' }}
              >
                ALL BOW TO DOOM!
              </div>
            </div>
          </div>

          {/* Bottom-Right Die-Cut Dr. Doom Mask Sticker + Speech Bubble */}
          <div className="absolute bottom-4 right-3 sm:bottom-6 sm:right-6 flex items-end gap-2 animate-neo-pop">
            <div className="hidden sm:block bg-white border-[3px] border-black px-3 py-1.5 rounded-2xl shadow-[4px_4px_0px_#00FF66] -rotate-2">
              <span className="comic-font text-base tracking-wider text-black uppercase">
                RNSIT IS MINE!
              </span>
            </div>
            <DoomMaskSticker size={76} className="rotate-6" />
          </div>
        </div>
      )}
    </>
  );
};

/**
 * Studio Die-Cut Vinyl Dr. Doom Mask + Draped Latverian Hood Sticker
 */
export const DoomMaskSticker: React.FC<{ size?: number; className?: string }> = ({
  size = 64,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`drop-shadow-[3px_3px_0px_rgba(0,0,0,0.92)] ${className}`}
  >
    <defs>
      <linearGradient id="dmHood" x1="15" y1="8" x2="85" y2="92" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#166534" />
        <stop offset="50%" stopColor="#0D3B1E" />
        <stop offset="100%" stopColor="#05160B" />
      </linearGradient>
      <linearGradient id="dmSteel" x1="28" y1="22" x2="72" y2="82" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F1F5F9" />
        <stop offset="28%" stopColor="#94A3B8" />
        <stop offset="68%" stopColor="#475569" />
        <stop offset="100%" stopColor="#1E293B" />
      </linearGradient>
      <radialGradient id="dmEye" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="35%" stopColor="#00FF66" />
        <stop offset="100%" stopColor="#059669" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* Crisp White Die-Cut Vinyl Contour */}
    <path
      d="M14 84C10 52 20 14 50 9C80 14 90 52 86 84L67 90L50 82L33 90L14 84Z"
      fill="#FFFFFF"
      stroke="#FFFFFF"
      strokeWidth="8"
      strokeLinejoin="round"
    />

    {/* Latverian Emerald Cloak Hood */}
    <path
      d="M14 84C10 52 20 14 50 9C80 14 90 52 86 84L67 90L50 82L33 90L14 84Z"
      fill="url(#dmHood)"
      stroke="#0A0A0A"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    {/* Inner Cowl Shadow Fold */}
    <path d="M23 79C21 51 27 25 50 18C73 25 79 51 77 79L50 84L23 79Z" fill="#041008" />
    <path d="M18 68Q26 52 24 34" stroke="#22C55E" strokeOpacity="0.28" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M82 68Q74 52 76 34" stroke="#020B05" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />

    {/* Gold Cloak Clasps */}
    <circle cx="24" cy="80" r="6" fill="#F59E0B" stroke="#0A0A0A" strokeWidth="2.4" />
    <circle cx="24" cy="80" r="2.2" fill="#FEF3C7" />
    <circle cx="76" cy="80" r="6" fill="#F59E0B" stroke="#0A0A0A" strokeWidth="2.4" />
    <circle cx="76" cy="80" r="2.2" fill="#FEF3C7" />

    {/* Sculpted Steel Faceplate */}
    <path
      d="M27 31C27 21 73 21 73 31L70 66L50 81L30 66L27 31Z"
      fill="url(#dmSteel)"
      stroke="#0A0A0A"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Specular Cheek & Nose Ridge Planes */}
    <path d="M50 25L45 52L50 56L55 52L50 25Z" fill="#F8FAFC" opacity="0.72" />
    <path d="M29 44L41 52L39 71L30 65Z" fill="#1E293B" opacity="0.48" />
    <path d="M71 44L59 52L61 71L70 65Z" fill="#0F172A" opacity="0.58" />

    {/* Brow Armor Line + Bolts */}
    <path d="M29 38L50 44L71 38" stroke="#0A0A0A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="33" cy="29" r="1.8" fill="#1E293B" />
    <circle cx="67" cy="29" r="1.8" fill="#1E293B" />
    <circle cx="32" cy="54" r="1.7" fill="#1E293B" />
    <circle cx="68" cy="54" r="1.7" fill="#1E293B" />

    {/* Glowing Scowling Eye Sockets */}
    <path d="M31 41L46 46L43 51L32 47Z" fill="#030704" stroke="#0A0A0A" strokeWidth="1.5" />
    <path d="M69 41L54 46L57 51L68 47Z" fill="#030704" stroke="#0A0A0A" strokeWidth="1.5" />
    <ellipse cx="38.5" cy="46" rx="7" ry="4" fill="url(#dmEye)" />
    <ellipse cx="61.5" cy="46" rx="7" ry="4" fill="url(#dmEye)" />
    <path d="M34 44.5L43 47L42 48.8L34 46.5Z" fill="#ECFDF5" />
    <path d="M66 44.5L57 47L58 48.8L66 46.5Z" fill="#ECFDF5" />

    {/* Battle Scar + Vent Grille */}
    <path d="M33 32L41 39" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M37 60H63L60 72H40L37 60Z" fill="#0F172A" stroke="#0A0A0A" strokeWidth="2.2" strokeLinejoin="round" />
    <line x1="42" y1="60" x2="42" y2="72" stroke="#CBD5E1" strokeWidth="2" />
    <line x1="47" y1="60" x2="47" y2="72" stroke="#CBD5E1" strokeWidth="2" />
    <line x1="53" y1="60" x2="53" y2="72" stroke="#CBD5E1" strokeWidth="2" />
    <line x1="58" y1="60" x2="58" y2="72" stroke="#CBD5E1" strokeWidth="2" />
  </svg>
);

/**
 * Shattered Captain America Vibranium Shield Die-Cut Sticker (Battle-Damaged / Green-Burned Edge)
 */
export const BrokenCapShieldSticker: React.FC<{ size?: number; className?: string }> = ({
  size = 64,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`drop-shadow-[3px_3px_0px_rgba(0,0,0,0.92)] ${className}`}
  >
    <defs>
      {/* Shattered Shield Silhouette: clean round shield missing a jagged chunk blasted off upper-right */}
      <clipPath id="capShatteredClip">
        <path d="M50 8C26.8 8 8 26.8 8 50C8 73.2 26.8 92 50 92C72.2 92 90.3 74.7 91.9 52.8L76 50L72 42L62 43L59 34L68 25L65 11.2C60.3 9.1 55.3 8 50 8Z" />
      </clipPath>
      <linearGradient id="capSteelSheen" x1="12" y1="12" x2="88" y2="88" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
        <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
        <stop offset="80%" stopColor="#000000" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.52" />
      </linearGradient>
    </defs>

    {/* Crisp White Die-Cut Vinyl Backing matching the shattered outline */}
    <path
      d="M50 8C26.8 8 8 26.8 8 50C8 73.2 26.8 92 50 92C72.2 92 90.3 74.7 91.9 52.8L76 50L72 42L62 43L59 34L68 25L65 11.2C60.3 9.1 55.3 8 50 8Z"
      fill="#FFFFFF"
      stroke="#FFFFFF"
      strokeWidth="8"
      strokeLinejoin="round"
    />

    {/* Concentric Brushed Shield Rings clipped cleanly to shattered boundary */}
    <g clipPath="url(#capShatteredClip)">
      <circle cx="50" cy="50" r="42" fill="#DC2626" />
      <circle cx="50" cy="50" r="32" fill="#F1F5F9" />
      <circle cx="50" cy="50" r="22.5" fill="#B91C1C" />
      <circle cx="50" cy="50" r="14" fill="#1E3A8A" />

      {/* Crisp Titanium 5-Point Star */}
      <polygon
        points="50,36.5 53.3,45.5 62.8,45.8 55.3,51.6 58,60.8 50,55.4 42,60.8 44.7,51.6 37.2,45.8 46.7,45.5"
        fill="#F8FAFC"
        stroke="#0F172A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Concentric Bevel Grooves */}
      <circle cx="50" cy="50" r="32" stroke="#0F172A" strokeWidth="1.2" opacity="0.55" />
      <circle cx="50" cy="50" r="22.5" stroke="#0F172A" strokeWidth="1.2" opacity="0.55" />
      <circle cx="50" cy="50" r="14" stroke="#0F172A" strokeWidth="1.3" opacity="0.7" />

      {/* Metallic Gloss + Soot Shading */}
      <circle cx="50" cy="50" r="42" fill="url(#capSteelSheen)" />

      {/* Deep Jagged Impact Cracks & Burn Scars */}
      <path d="M59 34L48 45L44 55L29 66" stroke="#0A0A0A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M48 45L33 41" stroke="#0A0A0A" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M62 43L52 57L57 74" stroke="#0A0A0A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      {/* Green Doom Energy Scorch along Fracture Edge */}
      <path d="M65 11.2L68 25L59 34L62 43L72 42L76 50L91.9 52.8" stroke="#00FF66" strokeWidth="4.2" opacity="0.7" strokeLinejoin="round" />
      <path d="M22 24L31 32M19 30L25 36" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
    </g>

    {/* Exposed Thick Silver Vibranium Cross-Section Rim + Ink Outline */}
    <path
      d="M50 8C26.8 8 8 26.8 8 50C8 73.2 26.8 92 50 92C72.2 92 90.3 74.7 91.9 52.8L76 50L72 42L62 43L59 34L68 25L65 11.2C60.3 9.1 55.3 8 50 8Z"
      stroke="#0A0A0A"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    <path
      d="M65 12L68 25L59 34L62 43L72 42L76 50L91 52.5"
      stroke="#CBD5E1"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * High-Craft RDJ Stark Mark VI / Doomsday Corrupted Arc Reactor Die-Cut Sticker
 */
export const ArcReactorSticker: React.FC<{ size?: number; className?: string }> = ({
  size = 64,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`drop-shadow-[3px_3px_0px_rgba(0,0,0,0.92)] ${className}`}
  >
    <defs>
      <linearGradient id="arcBezelMetal" x1="14" y1="14" x2="86" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E2E8F0" />
        <stop offset="32%" stopColor="#64748B" />
        <stop offset="68%" stopColor="#334155" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
      <radialGradient id="arcPlasmaBloom" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="26%" stopColor="#BAE6FD" />
        <stop offset="56%" stopColor="#0EA5E9" />
        <stop offset="84%" stopColor="#0369A1" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#0C4A6E" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="arcTriangleGlow" x1="34" y1="36" x2="66" y2="68" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="48%" stopColor="#7DD3FC" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>

    {/* Crisp White Die-Cut Vinyl Border */}
    <circle cx="50" cy="50" r="43" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />

    {/* Outer Beveled Titanium Housing */}
    <circle cx="50" cy="50" r="41" fill="url(#arcBezelMetal)" stroke="#0A0A0A" strokeWidth="3.2" />
    <circle cx="50" cy="50" r="35" fill="#080D0B" stroke="#0F172A" strokeWidth="2.5" />

    {/* 6 Micro-Hex Housing Bolts on Outer Rim */}
    {[0, 60, 120, 180, 240, 300].map((deg) => (
      <circle
        key={`bolt-${deg}`}
        cx={50 + 38 * Math.cos((deg * Math.PI) / 180)}
        cy={50 + 38 * Math.sin((deg * Math.PI) / 180)}
        r="1.9"
        fill="#CBD5E1"
        stroke="#0A0A0A"
        strokeWidth="1.2"
      />
    ))}

    {/* Frosted Energy Chamber Ring Under Coils */}
    <circle cx="50" cy="50" r="30.5" fill="url(#arcPlasmaBloom)" opacity="0.95" />

    {/* 10 Crisp Copper Electromagnetic Coils with Dark Wire Grooves */}
    {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
      <g key={`coil-${deg}`} transform={`rotate(${deg} 50 50)`}>
        <rect
          x="45.8"
          y="16.2"
          width="8.4"
          height="11.5"
          rx="1.6"
          fill={deg === 72 || deg === 252 ? '#92400E' : '#F59E0B'}
          stroke="#0A0A0A"
          strokeWidth="1.5"
        />
        <line x1="46.6" y1="19.2" x2="53.4" y2="19.2" stroke="#FEF3C7" strokeWidth="1.1" opacity="0.85" />
        <line x1="46.6" y1="22" x2="53.4" y2="22" stroke="#78350F" strokeWidth="1.2" />
        <line x1="46.6" y1="24.8" x2="53.4" y2="24.8" stroke="#78350F" strokeWidth="1.2" />
      </g>
    ))}

    {/* Inner Steel Collar + Electric Blue Frosted Core */}
    <circle cx="50" cy="50" r="22.5" fill="#082F49" stroke="#0A0A0A" strokeWidth="2.8" />
    <circle cx="50" cy="50" r="20.5" stroke="#38BDF8" strokeWidth="2.4" opacity="0.95" />

    {/* Inverted Mark VI / LXXXV Glowing Palladium Triangle */}
    <polygon
      points="50,67 33,39 67,39"
      fill="url(#arcTriangleGlow)"
      stroke="#0A0A0A"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <polygon
      points="50,62.5 37.5,41.5 62.5,41.5"
      fill="#F0F9FF"
      stroke="#38BDF8"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <polygon points="50,56.5 42.5,44 57.5,44" fill="#FFFFFF" />

    {/* Battle Scuffs + Glass Highlight Arc */}
    <path d="M21 31L31 38L28 45" stroke="#7DD3FC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M68 62L79 71" stroke="#451A03" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M31 24A28 28 0 0 1 65 21" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
  </svg>
);

/**
 * Glowing Latverian Arcane Rune Mandala Seal Sticker
 */
export const LatveriaSigilSticker: React.FC<{ size?: number; className?: string }> = ({
  size = 56,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`drop-shadow-[3px_3px_0px_rgba(0,0,0,0.92)] ${className}`}
  >
    <circle cx="40" cy="40" r="34" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" />
    <circle cx="40" cy="40" r="32" fill="#06140C" stroke="#0A0A0A" strokeWidth="3" />
    <circle cx="40" cy="40" r="26.5" stroke="#00FF66" strokeWidth="2.2" />
    <circle cx="40" cy="40" r="21" stroke="#34D399" strokeWidth="1.4" strokeDasharray="4 3" />
    <polygon points="40,14 63,54 17,54" stroke="#00FF66" strokeWidth="2.4" fill="none" strokeLinejoin="round" />
    <polygon points="40,66 17,26 63,26" stroke="#6EE7B7" strokeWidth="2" fill="none" strokeLinejoin="round" opacity="0.9" />
    <circle cx="40" cy="40" r="7.5" fill="#00FF66" stroke="#0A0A0A" strokeWidth="2" />
    <circle cx="40" cy="40" r="3" fill="#FFFFFF" />
  </svg>
);

/**
 * Shattered / Battle-Damaged Uru Hammer (Mjolnir) Die-Cut Sticker with Glowing Green Energy Fractures
 */
export const CrackedMjolnirSticker: React.FC<{ size?: number; className?: string }> = ({
  size = 56,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 90 90"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`drop-shadow-[3px_3px_0px_rgba(0,0,0,0.92)] ${className}`}
  >
    <defs>
      <linearGradient id="uruMetalGrad" x1="18" y1="16" x2="72" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E2E8F0" />
        <stop offset="40%" stopColor="#94A3B8" />
        <stop offset="80%" stopColor="#475569" />
        <stop offset="100%" stopColor="#1E293B" />
      </linearGradient>
      <linearGradient id="hammerHandleGrad" x1="41" y1="48" x2="49" y2="82" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#92400E" />
        <stop offset="100%" stopColor="#451A03" />
      </linearGradient>
    </defs>

    {/* Crisp White Die-Cut Vinyl Contour */}
    <path
      d="M20 22L28 16H64L72 24V44L64 51H50V76C50 79.5 47.5 82 44.5 82C41.5 82 39 79.5 39 76V51H26L18 43V25L20 22Z"
      fill="#FFFFFF"
      stroke="#FFFFFF"
      strokeWidth="7"
      strokeLinejoin="round"
    />

    {/* Leather-Wrapped Handle + Pommel Loop */}
    <rect x="39.5" y="48" width="10" height="31" rx="4" fill="url(#hammerHandleGrad)" stroke="#0A0A0A" strokeWidth="2.6" />
    <line x1="39.5" y1="56" x2="49.5" y2="59" stroke="#1C1917" strokeWidth="2" />
    <line x1="39.5" y1="64" x2="49.5" y2="67" stroke="#1C1917" strokeWidth="2" />
    <line x1="39.5" y1="72" x2="49.5" y2="75" stroke="#1C1917" strokeWidth="2" />

    {/* Chiseled Uru Hammer Head (fractured diagonally by green Doom energy) */}
    <path
      d="M21 23L28 17H63L71 25V43L63 50H27L19 42V25L21 23Z"
      fill="url(#uruMetalGrad)"
      stroke="#0A0A0A"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    {/* Chamfered Steel Face Planes */}
    <polygon points="28,17 63,17 58,24 33,24" fill="#F8FAFC" opacity="0.65" />
    <polygon points="63,17 71,25 71,43 63,50 58,43 58,24" fill="#334155" opacity="0.7" />
    <rect x="28" y="26" width="30" height="16" rx="2" stroke="#1E293B" strokeWidth="1.4" opacity="0.65" />

    {/* Norse Knotwork Accent + Glowing Green Doom Shatter Cracks */}
    <path d="M51 17L45 31L53 38L41 50" stroke="#0A0A0A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M51 17L45 31L53 38L41 50" stroke="#00FF66" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M45 31L31 28L23 33" stroke="#00FF66" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M53 38L66 36" stroke="#A7F3D0" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
