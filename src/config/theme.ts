// Seasonal UI feature flag.
// Pre-Christmas baseline UI is also tagged in git as `ui-baseline-pre-christmas`.
export const SEASONAL_CHRISTMAS_MODE = false;

// Global Avengers: Doomsday scheduled takeover window (IST: Dec 17 00:00 -> Dec 19 23:59:59)
export const DOOMSDAY_START_MS = Date.parse('2026-12-17T00:00:00+05:30');
export const DOOMSDAY_END_MS = Date.parse('2026-12-19T23:59:59+05:30');

export function isDoomsdayLiveWindow(nowMs: number = Date.now()): boolean {
  return nowMs >= DOOMSDAY_START_MS && nowMs <= DOOMSDAY_END_MS;
}

// Per-device preview override for Admin / phone testing (?doom=1 / ?doom=0)
const DOOM_PREVIEW_STORAGE_KEY = 'rnsit_doom_preview_v1';
export const DOOM_PREVIEW_EVENT = 'rnsit-doom-preview-change';

export function syncDoomPreviewFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const paramVal = params.get('doom');
    if (paramVal === '1' || paramVal === 'true') {
      localStorage.setItem(DOOM_PREVIEW_STORAGE_KEY, 'true');
      params.delete('doom');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, document.title, nextUrl);
      return true;
    }
    if (paramVal === '0' || paramVal === 'false') {
      if (isDoomsdayLiveWindow()) {
        localStorage.setItem(DOOM_PREVIEW_STORAGE_KEY, 'false');
      } else {
        localStorage.removeItem(DOOM_PREVIEW_STORAGE_KEY);
      }
      params.delete('doom');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, document.title, nextUrl);
      return false;
    }
  } catch { /* ignore storage restrictions */ }
  return isDoomPreviewActive();
}

export function isDoomPreviewActive(): boolean {
  if (typeof window === 'undefined') return isDoomsdayLiveWindow();
  try {
    const override = localStorage.getItem(DOOM_PREVIEW_STORAGE_KEY);
    if (override === 'true') return true;
    if (override === 'false') return false;
  } catch {
    return isDoomsdayLiveWindow();
  }
  return isDoomsdayLiveWindow();
}

export function setDoomPreviewActive(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      localStorage.setItem(DOOM_PREVIEW_STORAGE_KEY, 'true');
    } else if (isDoomsdayLiveWindow()) {
      localStorage.setItem(DOOM_PREVIEW_STORAGE_KEY, 'false');
    } else {
      localStorage.removeItem(DOOM_PREVIEW_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(DOOM_PREVIEW_EVENT, { detail: { enabled } }));
  } catch { /* ignore */ }
}

// Shared Doomsday intro audio instance so tapping Admin DOOM unlocks iOS/Android playback synchronously
export const DOOM_TRACK_ID = 6838484084;
export const DOOM_FALLBACK_AUDIO_URL =
  'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/bb/28/cc/bb28ccf3-af30-9fe2-1f54-07bc990995a2/mzaf_4985907718763684182.plus.aac.p.m4a';

let sharedDoomAudio: HTMLAudioElement | null = null;

export function getSharedDoomAudio(src = DOOM_FALLBACK_AUDIO_URL): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedDoomAudio) {
    const audio = new Audio(src);
    audio.loop = false;
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.crossOrigin = 'anonymous';
    audio.volume = 0.68;
    sharedDoomAudio = audio;
  }
  return sharedDoomAudio;
}

export function primeDoomAudioPlayback(): void {
  const audio = getSharedDoomAudio();
  if (!audio) return;
  try {
    audio.muted = false;
    audio.volume = 0.68;
    if (audio.readyState > 0 && audio.currentTime > 0.05) {
      audio.currentTime = 0;
    }
    void audio.play().catch(() => {});
  } catch { /* ignore */ }
}
