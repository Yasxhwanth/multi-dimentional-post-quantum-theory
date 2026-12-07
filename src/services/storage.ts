import type { AISettings, Confession, DeviceTag, DeviceTimeout, ThemeConfig, ThemeStyle } from '../types';

export const THEMES: Record<ThemeStyle, ThemeConfig> = {
  midnight: {
    id: 'midnight',
    name: 'Canary Yellow',
    accent: '#FFE600',
    cardBg: 'bg-[#FFFBEB]',
    glowClass: 'border-3 border-black shadow-[6px_6px_0px_0px_#000]',
    badgeBg: 'bg-[#FFE600] text-black border-2 border-black font-bold shadow-[2px_2px_0px_0px_#000]',
    previewGradient: 'from-amber-300 to-yellow-400',
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Electric Cyan',
    accent: '#00F0FF',
    cardBg: 'bg-[#F0FDFA]',
    glowClass: 'border-3 border-black shadow-[6px_6px_0px_0px_#000]',
    badgeBg: 'bg-[#00F0FF] text-black border-2 border-black font-bold shadow-[2px_2px_0px_0px_#000]',
    previewGradient: 'from-cyan-300 to-teal-400',
  },
  rose: {
    id: 'rose',
    name: 'Bubblegum Pink',
    accent: '#FF70A6',
    cardBg: 'bg-[#FFF1F2]',
    glowClass: 'border-3 border-black shadow-[6px_6px_0px_0px_#000]',
    badgeBg: 'bg-[#FF70A6] text-black border-2 border-black font-bold shadow-[2px_2px_0px_0px_#000]',
    previewGradient: 'from-pink-300 to-rose-400',
  },
  emerald: {
    id: 'emerald',
    name: 'Acid Lime',
    accent: '#CCFF00',
    cardBg: 'bg-[#F7FEE7]',
    glowClass: 'border-3 border-black shadow-[6px_6px_0px_0px_#000]',
    badgeBg: 'bg-[#CCFF00] text-black border-2 border-black font-bold shadow-[2px_2px_0px_0px_#000]',
    previewGradient: 'from-lime-300 to-green-400',
  },
  sunset: {
    id: 'sunset',
    name: 'Warm Tangerine',
    accent: '#FF9F1C',
    cardBg: 'bg-[#FFF7ED]',
    glowClass: 'border-3 border-black shadow-[6px_6px_0px_0px_#000]',
    badgeBg: 'bg-[#FF9F1C] text-black border-2 border-black font-bold shadow-[2px_2px_0px_0px_#000]',
    previewGradient: 'from-orange-300 to-amber-400',
  },
  cosmic: {
    id: 'cosmic',
    name: 'Pastel Lilac',
    accent: '#D8B4FE',
    cardBg: 'bg-[#FAF5FF]',
    glowClass: 'border-3 border-black shadow-[6px_6px_0px_0px_#000]',
    badgeBg: 'bg-[#D8B4FE] text-black border-2 border-black font-bold shadow-[2px_2px_0px_0px_#000]',
    previewGradient: 'from-purple-300 to-fuchsia-400',
  },
};

const SEED_CONFESSIONS: Confession[] = [];

const STORAGE_KEY_CONFESSIONS = 'rnsit_confessions_v1';
const STORAGE_KEY_SETTINGS = 'rnsit_settings_v1';
const STORAGE_KEY_TICKET_COUNTER = 'rnsit_ticket_counter_v1';
export const BASE_TICKET_NUMBER = 1;

export function getNextTicketNumber(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TICKET_COUNTER);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_TICKET_COUNTER, String(BASE_TICKET_NUMBER + 1));
      return BASE_TICKET_NUMBER;
    }
    const current = parseInt(raw, 10);
    const valid = isNaN(current) || current < 1 || current >= 4000 ? BASE_TICKET_NUMBER : current;
    localStorage.setItem(STORAGE_KEY_TICKET_COUNTER, String(valid + 1));
    return valid;
  } catch {
    return BASE_TICKET_NUMBER;
  }
}

export function getCurrentTicketNumber(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TICKET_COUNTER);
    if (!raw) return BASE_TICKET_NUMBER;
    const current = parseInt(raw, 10);
    return isNaN(current) || current < 1 || current >= 4000 ? BASE_TICKET_NUMBER : current;
  } catch {
    return BASE_TICKET_NUMBER;
  }
}

export function parseWebhookPool(input?: string | string[]): string[] {
  if (!input) return [];
  const list: string[] = [];
  if (Array.isArray(input)) {
    list.push(...input);
  } else if (typeof input === 'string') {
    list.push(...input.split(/[,\n;]+/));
  }
  return list.map((s) => s.trim()).filter((s) => s.startsWith('http'));
}

export const DEFAULT_KANNADA_BANNED_WORDS = [
  'sule',
  'sulemaga',
  'soole',
  'bolimaga',
  'bevarsi',
  'bewarsi',
  'thullu',
  'shaata',
  'mundemaga',
  'ninakkan',
  'nin amman',
  'halkat',
  'hadashi',
  'chakka',
  'lavade',
  'ಸೂಳೆ',
  'ಬೇವರ್ಸಿ',
  'ಬೋಳಿ',
  'ತುಳ್ಳು',
  'ಶಾಟ',
];

export const DEFAULT_SETTINGS: AISettings = {
  enableAutoCounsel: true,
  geminiApiKey: '',
  customPersonaStyle: 'savage',
  autoRedactPII: true,
  speechVoiceRate: 0.95,
  instagramHandle: '@rnsit.confessions',
  soundEffectsEnabled: true,
  adminPasscode: '',
  autoPostToInstagram: true,
  curationMode: 'smart_filter',
  minCharacterLength: 15,
  bannedWords: [...DEFAULT_KANNADA_BANNED_WORDS],
  instagramWebhookUrl: '',
  metaGraphApiToken: '',
  instagramAccountId: '',
};

export function getSavedConfessions(): Confession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONFESSIONS);
    let list: Confession[] = SEED_CONFESSIONS;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        list = parsed;
      }
    }
    // Ensure all confessions have an authentic positive ticketNumber and sanitized device models
    let updated = false;
    list = list.map((c, index) => {
      let item = c;
      if (!item.ticketNumber || item.ticketNumber <= 0) {
        updated = true;
        item = { ...item, ticketNumber: index + 1 };
      }
      if (item.posterIntelligence) {
        const model = item.posterIntelligence.deviceModel;
        if (!model || /^\d{5,8}$/.test(model) || model === 'Android Phone' || model === 'Unknown Device' || model === 'Phone / PC') {
          if (item.posterIntelligence.userAgent?.includes('CPH2859')) {
            updated = true;
            item = {
              ...item,
              posterIntelligence: {
                ...item.posterIntelligence,
                deviceModel: 'OPPO Reno 5G (CPH2859)',
              },
            };
          }
        }
      }
      return item;
    });
    if (updated || !raw) {
      saveConfessions(list);
    }
    return list;
  } catch (err) {
    console.error('Failed to load confessions from localStorage:', err);
    return SEED_CONFESSIONS;
  }
}

export function saveConfessions(list: Confession[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_CONFESSIONS, JSON.stringify(list));
  } catch (err) {
    console.error('Failed to save confessions:', err);
  }
}

export function getSavedSettings(): AISettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const settings = { ...DEFAULT_SETTINGS, ...parsed };
    // Auto-migrate placeholder handles to user's real handle
    if (!settings.instagramHandle || settings.instagramHandle.includes('whisper')) {
      settings.instagramHandle = '@rnsit.confessions';
      saveSettings(settings);
    }
    // Auto-seed default Kannada banned words if none exist
    if (!settings.bannedWords || settings.bannedWords.length === 0) {
      settings.bannedWords = [...DEFAULT_KANNADA_BANNED_WORDS];
      saveSettings(settings);
    }
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AISettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save settings:', err);
  }
}

function resolveAdminToken(fallbackPasscode?: string): string {
  const sessionToken =
    typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('aura_admin_session_token') || '' : '';
  return (sessionToken || fallbackPasscode || '').trim();
}

/**
 * Dual Storage Sync: Synchronizes local browser cache with the central server database.
 * 1. Reads local confessions from localStorage.
 * 2. If called by admin, dispatches local confessions to POST /api/confessions/sync to reconcile.
 * 3. Central database returns the authoritative merged & poster-intelligence enriched list.
 * 4. Saves the reconciled list to localStorage and returns it.
 * 5. If server is unreachable or offline, smoothly falls back to localStorage with 0ms downtime.
 */
export async function syncConfessionsDualStorage(adminPasscode?: string): Promise<{
  confessions: Confession[];
  syncedWithServer: boolean;
  total: number;
  isAdmin?: boolean;
}> {
  const localList = getSavedConfessions();
  try {
    const passcode = resolveAdminToken(adminPasscode);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout for resilient mobile sync

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (passcode) {
      headers['x-admin-token'] = passcode;
    }

    const res = await fetch('/api/confessions/sync', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        confessions: passcode ? localList : [],
        adminPasscode: passcode,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data.success) {
        if (data.isAdmin && Array.isArray(data.confessions) && data.confessions.length > 0) {
          const mergedList = data.confessions;
          saveConfessions(mergedList);
          return {
            confessions: mergedList,
            syncedWithServer: true,
            total: typeof data.total === 'number' ? data.total : mergedList.length,
            isAdmin: true,
          };
        }
        return {
          confessions: localList,
          syncedWithServer: true,
          total: typeof data.total === 'number' ? data.total : localList.length,
          isAdmin: false,
        };
      }
    }
  } catch (err) {
    console.warn('[Dual Storage] Sync with server database was offline or timed out; using local cache:', err);
  }
  return { confessions: localList, syncedWithServer: false, total: localList.length, isAdmin: false };
}

/**
 * Fetches live confessions from central backend server with complete poster intelligence.
 * Merges with local storage and returns the synchronized list.
 */
export async function fetchServerConfessions(adminPasscode?: string): Promise<Confession[]> {
  const result = await syncConfessionsDualStorage(adminPasscode);
  return result.confessions;
}

/**
 * Saves a confession to both local storage (offline-first) and the central server database.
 * Updates local storage with enriched server metadata upon successful receipt.
 */
export async function saveConfessionToServer(confession: Confession): Promise<Confession> {
  // 1. Immediately persist locally (offline-first resilience)
  try {
    const local = getSavedConfessions();
    const existingIdx = local.findIndex((c) => c.id === confession.id);
    let updatedLocal: Confession[];
    if (existingIdx >= 0) {
      updatedLocal = [...local];
      updatedLocal[existingIdx] = { ...updatedLocal[existingIdx], ...confession };
    } else {
      updatedLocal = [confession, ...local];
    }
    saveConfessions(updatedLocal);
  } catch (e) {
    console.warn('[Storage] Could not write to local storage before server save:', e);
  }

  // 2. Dispatch to central server database with poster intelligence
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    const res = await fetch('/api/confessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(confession),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeoutId));

    if (res.ok) {
      const data = await res.json();
      if (data.success && data.confession) {
        const enriched: Confession = data.confession;
        // 3. Update local cache with server-enriched data (client IP, carrier, verified ticket)
        try {
          const currentLocal = getSavedConfessions();
          const idx = currentLocal.findIndex((c) => c.id === enriched.id);
          if (idx >= 0) {
            currentLocal[idx] = { ...currentLocal[idx], ...enriched };
            saveConfessions(currentLocal);
          }
        } catch {}
        return enriched;
      }
    } else if (res.status === 400 || res.status === 403 || res.status === 409 || res.status === 429) {
      const errData = await res.json().catch(() => ({}));
      const err = new Error(errData.error || 'Submission blocked by anti-spam protection.') as Error & {
        status?: number;
        retryAfterSec?: number;
      };
      err.status = res.status;
      err.retryAfterSec = errData.retryAfterSec;
      throw err;
    }
  } catch (err: any) {
    if (err?.status) {
      throw err;
    }
    console.warn('[Storage] Failed to send confession to server:', err);
  }
  return confession;
}

/**
 * Saves or updates an admin identity tag for a device on the server
 */
export async function saveDeviceTagOnServer(
  tag: DeviceTag,
  adminPasscode: string
): Promise<boolean> {
  try {
    const token = resolveAdminToken(adminPasscode);
    const res = await fetch('/api/admin/device-tag', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': token,
      },
      body: JSON.stringify({
        ...tag,
        adminPasscode: token,
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('[Storage] Failed to save device tag on server:', err);
    return false;
  }
}

/**
 * Deletes a confession permanently from the central server database
 */
export async function deleteConfessionOnServer(
  id: string,
  adminPasscode: string
): Promise<boolean> {
  try {
    const token = resolveAdminToken(adminPasscode);
    const res = await fetch('/api/confessions/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': token,
      },
      body: JSON.stringify({
        id,
        adminPasscode: token,
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('[Storage] Failed to delete confession on server:', err);
    return false;
  }
}

/**
 * Issues a hardware timeout / ban for a suspect device on the server
 */
export async function applyDeviceTimeoutOnServer(
  timeoutData: {
    fingerprint?: string;
    deviceToken?: string;
    ip?: string;
    taggedName?: string;
    deviceModel?: string;
    durationMinutes: number;
    reason: string;
    mode: 'hard' | 'shadow';
  },
  adminPasscode: string
): Promise<{ success: boolean; timeout?: DeviceTimeout; error?: string }> {
  try {
    const token = resolveAdminToken(adminPasscode);
    const res = await fetch('/api/admin/timeout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': token,
      },
      body: JSON.stringify({
        ...timeoutData,
        adminPasscode: token,
      }),
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    console.warn('[Storage] Failed to apply device timeout on server:', err);
    return { success: false, error: err.message || 'Network error' };
  }
}

/**
 * Revokes an active timeout / unbans a device
 */
export async function revokeDeviceTimeoutOnServer(
  params: {
    timeoutId?: string;
    fingerprint?: string;
    deviceToken?: string;
    ip?: string;
  },
  adminPasscode: string
): Promise<boolean> {
  try {
    const token = resolveAdminToken(adminPasscode);
    const res = await fetch('/api/admin/timeout/revoke', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': token,
      },
      body: JSON.stringify({
        ...params,
        adminPasscode: token,
      }),
    });
    const data = await res.json();
    return Boolean(data.success);
  } catch (err) {
    console.warn('[Storage] Failed to revoke device timeout on server:', err);
    return false;
  }
}

/**
 * Revokes all active timeouts / unbans all devices on the server
 */
export async function revokeAllDeviceTimeoutsOnServer(
  adminPasscode: string
): Promise<{ success: boolean; revokedCount?: number; scrubbedCount?: number }> {
  try {
    const token = resolveAdminToken(adminPasscode);
    const res = await fetch('/api/admin/timeout/revoke-all', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': token,
      },
      body: JSON.stringify({ adminPasscode: token }),
    });
    const data = await res.json();
    return {
      success: Boolean(data.success),
      revokedCount: data.revokedCount || 0,
      scrubbedCount: data.scrubbedCount || 0,
    };
  } catch (err) {
    console.warn('[Storage] Failed to revoke all device timeouts:', err);
    return { success: false };
  }
}

/**
 * Fetches all active and recent device timeouts from server
 */
export async function fetchActiveTimeoutsFromServer(
  adminPasscode: string
): Promise<DeviceTimeout[]> {
  try {
    const token = resolveAdminToken(adminPasscode);
    const res = await fetch(`/api/admin/timeouts?adminToken=${encodeURIComponent(token)}`, {
      headers: { 'x-admin-token': token },
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.timeouts)) {
        return data.timeouts;
      }
    }
  } catch (err) {
    console.warn('[Storage] Failed to fetch active timeouts from server:', err);
  }
  return [];
}

/**
 * Checks if current browser device is under an active timeout
 */
export async function checkClientDeviceTimeoutStatus(
  deviceToken: string,
  fingerprint: string
): Promise<{ timedOut: boolean; timeout?: DeviceTimeout; remainingMinutes?: number }> {
  try {
    const res = await fetch(`/api/device/timeout-status?deviceToken=${encodeURIComponent(deviceToken)}&fingerprint=${encodeURIComponent(fingerprint)}`);
    if (res.ok) {
      const data = await res.json();
      return {
        timedOut: Boolean(data.timedOut),
        timeout: data.timeout,
        remainingMinutes: data.remainingMinutes,
      };
    }
  } catch (err) {
    console.warn('[Storage] Could not check device timeout status:', err);
  }
  return { timedOut: false };
}
