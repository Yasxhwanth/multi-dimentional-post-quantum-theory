/**
 * Device & Browser Fingerprinting & Poster Intelligence Service for RNSIT Confessions
 * Provides deterministic client fingerprinting, deep hardware/browser forensics,
 * and persistent device tracking for creator admin visibility.
 */

import type { PosterIntelligence } from '../types';

let cachedFingerprint: string | null = null;
let cachedDeviceToken: string | null = null;

/**
 * Returns or generates a persistent device UUID stored in localStorage & cookie.
 * Survives simple cache clears and links confessions from the exact same device.
 */
export function getPersistentDeviceToken(): string {
  if (cachedDeviceToken) return cachedDeviceToken;

  const STORAGE_KEY = 'rnsit_device_token_v1';
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && stored.startsWith('dev_') && stored.length > 15) {
      cachedDeviceToken = stored;
      return stored;
    }
  } catch {}

  // Check cookie as backup
  try {
    const match = document.cookie.match(/(?:^|;\s*)rnsit_dev_tok=([^;]*)/);
    if (match && match[1] && match[1].startsWith('dev_')) {
      cachedDeviceToken = match[1];
      try {
        localStorage.setItem(STORAGE_KEY, match[1]);
      } catch {}
      return match[1];
    }
  } catch {}

  // Generate new UUID-based device token
  const rand = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
  const token = `dev_${Date.now().toString(36)}_${rand}`;
  cachedDeviceToken = token;

  try {
    localStorage.setItem(STORAGE_KEY, token);
    document.cookie = `rnsit_dev_tok=${token}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}

  return token;
}

// Comprehensive Apple Hardware Model Identifier Map (Found in Instagram/FB/TikTok WebViews)
export const APPLE_DEVICE_MAP: Record<string, string> = {
  // iPhone 16 series
  'iPhone17,1': 'Apple iPhone 16 Pro',
  'iPhone17,2': 'Apple iPhone 16 Pro Max',
  'iPhone17,3': 'Apple iPhone 16',
  'iPhone17,4': 'Apple iPhone 16 Plus',
  // iPhone 15 series
  'iPhone16,1': 'Apple iPhone 15 Pro',
  'iPhone16,2': 'Apple iPhone 15 Pro Max',
  'iPhone15,4': 'Apple iPhone 15',
  'iPhone15,5': 'Apple iPhone 15 Plus',
  // iPhone 14 series
  'iPhone15,2': 'Apple iPhone 14 Pro',
  'iPhone15,3': 'Apple iPhone 14 Pro Max',
  'iPhone14,7': 'Apple iPhone 14',
  'iPhone14,8': 'Apple iPhone 14 Plus',
  // iPhone 13 series
  'iPhone14,2': 'Apple iPhone 13 Pro',
  'iPhone14,3': 'Apple iPhone 13 Pro Max',
  'iPhone14,4': 'Apple iPhone 13 mini',
  'iPhone14,5': 'Apple iPhone 13',
  // iPhone 12 series
  'iPhone13,1': 'Apple iPhone 12 mini',
  'iPhone13,2': 'Apple iPhone 12',
  'iPhone13,3': 'Apple iPhone 12 Pro',
  'iPhone13,4': 'Apple iPhone 12 Pro Max',
  // iPhone 11 series
  'iPhone12,1': 'Apple iPhone 11',
  'iPhone12,3': 'Apple iPhone 11 Pro',
  'iPhone12,5': 'Apple iPhone 11 Pro Max',
  // iPhone SE series
  'iPhone14,6': 'Apple iPhone SE (3rd gen)',
  'iPhone12,8': 'Apple iPhone SE (2nd gen)',
  'iPhone8,4': 'Apple iPhone SE (1st gen)',
  // iPhone X / XS / XR
  'iPhone11,2': 'Apple iPhone XS',
  'iPhone11,4': 'Apple iPhone XS Max',
  'iPhone11,6': 'Apple iPhone XS Max',
  'iPhone11,8': 'Apple iPhone XR',
  'iPhone10,3': 'Apple iPhone X',
  'iPhone10,6': 'Apple iPhone X',
  // iPhone 8 & 7
  'iPhone10,1': 'Apple iPhone 8',
  'iPhone10,4': 'Apple iPhone 8',
  'iPhone10,2': 'Apple iPhone 8 Plus',
  'iPhone10,5': 'Apple iPhone 8 Plus',
  'iPhone9,1': 'Apple iPhone 7',
  'iPhone9,3': 'Apple iPhone 7',
  'iPhone9,2': 'Apple iPhone 7 Plus',
  'iPhone9,4': 'Apple iPhone 7 Plus',
};

// Comprehensive Android Hardware Model Identifier Map (College campus student devices)
export const ANDROID_MODEL_MAP: Record<string, string> = {
  // Realme series
  'RMX3660': 'Realme 10 Pro 5G',
  'RMX3663': 'Realme 10 Pro+ 5G',
  'RMX3686': 'Realme 10 Pro+ 5G',
  'RMX3706': 'Realme GT Neo 5',
  'RMX3741': 'Realme 11 Pro 5G',
  'RMX3771': 'Realme 11 Pro+ 5G',
  'RMX3840': 'Realme 12 Pro+ 5G',
  'RMX3842': 'Realme 12 Pro 5G',
  'RMX3999': 'Realme 12 5G',
  'RMX3867': 'Realme P1 5G',
  'RMX3868': 'Realme P1 Pro 5G',
  'RMX3360': 'Realme GT Master Edition',
  'RMX3363': 'Realme GT Master Edition',
  'RMX3370': 'Realme GT Neo 2',
  'RMX3392': 'Realme 9 Pro+ 5G',
  'RMX3471': 'Realme 9 Pro 5G',
  'RMX3472': 'Realme 9 Pro 5G',
  'RMX3561': 'Realme GT Neo 3',
  'RMX3710': 'Realme C55',
  'RMX3760': 'Realme C53',

  // OnePlus series
  'CPH2717': 'OnePlus Nord CE4',
  'CPH2805': 'OnePlus 13R',
  'CPH2569': 'OnePlus Nord CE4',
  'CPH2613': 'OnePlus Nord CE4 Lite',
  'CPH2493': 'OnePlus Nord CE 3',
  'CPH2491': 'OnePlus Nord CE 3',
  'CPH2465': 'OnePlus Nord CE 3 Lite',
  'CPH2467': 'OnePlus Nord CE 3 Lite',
  'CPH2401': 'OnePlus 11R',
  'CPH2381': 'OnePlus 11R',
  'CPH2449': 'OnePlus 11',
  'CPH2581': 'OnePlus 12',
  'CPH2609': 'OnePlus 12R',
  'CPH2487': 'OnePlus Nord 3 5G',
  'CPH2579': 'OnePlus Nord 4',

  // OPPO series
  'CPH2859': 'OPPO Reno 5G (CPH2859)',
  'CPH2607': 'OPPO Reno 12 Pro 5G',
  'CPH2625': 'OPPO Reno 12 5G',
  'CPH2525': 'OPPO Reno 10 Pro 5G',
  'CPH2531': 'OPPO Reno 10 5G',
  'CPH2551': 'OPPO Find N3',
  'CPH2639': 'OPPO F27 Pro+ 5G',
  'CPH2643': 'OPPO F27 5G',
  'CPH2577': 'OPPO F25 Pro 5G',

  // Samsung Galaxy S series
  'SM-G990B2': 'Samsung Galaxy S21 FE 5G',
  'SM-G990B': 'Samsung Galaxy S21 FE 5G',
  'SM-G990E': 'Samsung Galaxy S21 FE 5G',
  'SM-S711B': 'Samsung Galaxy S23 FE',

  // Vivo / iQOO series
  'V2576': 'Vivo V50 5G',
  'V2318': 'Vivo V30 5G',
  'V2327': 'Vivo V30 Pro 5G',
  'V2303': 'Vivo T3 5G',
  'I2220': 'iQOO Neo 9 Pro',
  'I2301': 'iQOO 12 5G',
  'I2208': 'iQOO Z7 Pro 5G',

  // Nothing series
  'A059': 'Nothing Phone (2a) Plus',
  'A065': 'Nothing Phone (2a)',
  'A063': 'Nothing Phone (2)',
  'A056': 'Nothing Phone (1)',

  // Xiaomi / Redmi model numbers
  '25057RN09I': 'Redmi Note 14 5G',
  '24090RA29I': 'Redmi Note 14 Pro 5G',
  '24115RA8EG': 'Redmi Note 14 Pro+ 5G',
  '2312DRA50I': 'Redmi Note 13 Pro 5G',
  '23090RA98I': 'Redmi Note 13 Pro+ 5G',
  '23124RN87I': 'Redmi 13C 5G',
  '22101316I': 'Redmi Note 12 Pro 5G',
  '22101316UP': 'Redmi Note 12 Pro+ 5G',
  '23049PCD8I': 'POCO F5 5G',
  '24069PC21I': 'POCO F6 5G',
  '23122PCD1I': 'POCO X6 Pro 5G',
  '23122PCD1G': 'POCO X6 5G',
};

function parseSamsungModel(code: string): string | null {
  const c = code.toUpperCase();
  if (c.includes('S928')) return 'Samsung Galaxy S24 Ultra';
  if (c.includes('S921') || c.includes('S926')) return 'Samsung Galaxy S24';
  if (c.includes('S918')) return 'Samsung Galaxy S23 Ultra';
  if (c.includes('S911') || c.includes('S916')) return 'Samsung Galaxy S23';
  if (c.includes('S908')) return 'Samsung Galaxy S22 Ultra';
  if (c.includes('S901') || c.includes('S906')) return 'Samsung Galaxy S22';
  if (c.includes('G990')) return 'Samsung Galaxy S21 FE 5G';
  if (c.includes('S711')) return 'Samsung Galaxy S23 FE';
  if (c.includes('A55')) return 'Samsung Galaxy A55 5G';
  if (c.includes('A54')) return 'Samsung Galaxy A54 5G';
  if (c.includes('A35')) return 'Samsung Galaxy A35 5G';
  if (c.includes('A34')) return 'Samsung Galaxy A34 5G';
  if (c.includes('M34')) return 'Samsung Galaxy M34 5G';
  if (c.includes('M14')) return 'Samsung Galaxy M14 5G';
  if (c.includes('F54')) return 'Samsung Galaxy F54 5G';
  return null;
}

function parseAndroidDeviceModel(ua: string): string {
  // 1. Social in-app browser format (Instagram/FB): Android (<api>/<ver>; <dpi>; <res>; <Brand>; <Model>; ...
  const igMatch = ua.match(/Android\s*\([^;]+;[^;]+;[^;]+;\s*([^;]+);\s*([^;]+);/i);
  if (igMatch) {
    const rawBrand = igMatch[1].trim();
    const rawModel = igMatch[2].trim();

    if (ANDROID_MODEL_MAP[rawModel]) {
      return ANDROID_MODEL_MAP[rawModel];
    }

    let cleanBrand = rawBrand;
    if (/realme/i.test(rawBrand)) cleanBrand = 'Realme';
    else if (/oppo/i.test(rawBrand)) cleanBrand = 'OPPO';
    else if (/oneplus/i.test(rawBrand)) cleanBrand = 'OnePlus';
    else if (/xiaomi|redmi/i.test(rawBrand)) cleanBrand = 'Redmi';
    else if (/samsung/i.test(rawBrand)) cleanBrand = 'Samsung';
    else if (/vivo|iqoo/i.test(rawBrand)) cleanBrand = 'Vivo';

    if (rawModel.startsWith('SM-')) {
      const sam = parseSamsungModel(rawModel);
      if (sam) return sam;
    }

    return `${cleanBrand} (${rawModel})`;
  }

  // 2. Standard Android UA: Android <version>; <Model> Build/
  const stdMatch = ua.match(/;\s*Android\s+[^;]+;\s*([^;]+?)\s+Build\//i);
  if (stdMatch) {
    const rawModel = stdMatch[1].trim();
    if (ANDROID_MODEL_MAP[rawModel]) {
      return ANDROID_MODEL_MAP[rawModel];
    }
    if (rawModel.startsWith('SM-')) {
      return parseSamsungModel(rawModel) || `Samsung Galaxy (${rawModel})`;
    }
    if (rawModel.startsWith('CPH')) return `OnePlus/OPPO (${rawModel})`;
    if (rawModel.startsWith('RMX')) return `Realme (${rawModel})`;
    if (/^\d{5,8}$/.test(rawModel)) {
      // It's a build date or number like 250605, not a device model!
      if (/OnePlus/i.test(ua)) return 'OnePlus Phone';
      if (/Samsung/i.test(ua)) return 'Samsung Galaxy';
      if (/Realme/i.test(ua)) return 'Realme Phone';
      if (/Vivo|iQOO/i.test(ua)) return 'Vivo Phone';
      if (/Xiaomi|Redmi/i.test(ua)) return 'Xiaomi / Redmi';
      if (/Nothing/i.test(ua)) return 'Nothing Phone';
      return 'Android Phone';
    }
    return rawModel;
  }

  // Fallback brand scans
  if (/Samsung/i.test(ua)) return 'Samsung Galaxy';
  if (/OnePlus/i.test(ua)) return 'OnePlus Phone';
  if (/Realme/i.test(ua)) return 'Realme Phone';
  if (/Vivo|iQOO/i.test(ua)) return 'Vivo Phone';
  if (/Xiaomi|Redmi|POCO/i.test(ua)) return 'Xiaomi / Redmi';
  if (/Pixel/i.test(ua)) {
    const pxMatch = ua.match(/Pixel\s?([0-9a-zA-Z\s]+?)(?:Build|\)|;)/i);
    return pxMatch ? `Google Pixel ${pxMatch[1].trim()}` : 'Google Pixel';
  }

  return 'Android Phone';
}

/**
 * Parses userAgent, screen dimensions, and devicePixelRatio to identify the exact device model.
 */
export function parseDeviceModel(
  ua: string,
  width: number = window.screen?.width || 0,
  height: number = window.screen?.height || 0,
  dpr: number = window.devicePixelRatio || 1
): string {
  const minDim = Math.min(width, height);
  const maxDim = Math.max(width, height);

  // 1. Apple iPhone: Check exact hardware model from Instagram/Social Webview first
  const appleHwMatch = ua.match(/\b(iPhone\d+,\d+)\b/i);
  if (appleHwMatch && APPLE_DEVICE_MAP[appleHwMatch[1]]) {
    return APPLE_DEVICE_MAP[appleHwMatch[1]];
  }

  // 2. Apple iPhone: Determine model from physical viewport points and DPR (Standard Safari/Chrome)
  if (/iPhone/i.test(ua)) {
    if (minDim === 440 && maxDim === 956 && dpr >= 3) return 'Apple iPhone 16 Pro Max';
    if (minDim === 402 && maxDim === 874 && dpr >= 3) return 'Apple iPhone 16 Pro';
    if (minDim === 430 && maxDim === 932 && dpr >= 3) return 'Apple iPhone 14/15/16 Pro Max / Plus';
    if (minDim === 393 && maxDim === 852 && dpr >= 3) return 'Apple iPhone 14 Pro / 15 / 16';
    if (minDim === 428 && maxDim === 926 && dpr >= 3) return 'Apple iPhone 12/13/14 Pro Max / Plus';
    if (minDim === 390 && maxDim === 844 && dpr >= 3) return 'Apple iPhone 12 / 13 / 14 Base';
    if (minDim === 414 && maxDim === 896) return dpr >= 3 ? 'Apple iPhone XS Max / 11 Pro Max' : 'Apple iPhone XR / 11';
    if (minDim === 375 && maxDim === 812 && dpr >= 3) return 'Apple iPhone X / XS / 11 Pro / 12-13 mini';
    if (minDim === 414 && maxDim === 736 && dpr >= 3) return 'Apple iPhone 7/8 Plus';
    if (minDim === 375 && maxDim === 667) return 'Apple iPhone SE (2nd/3rd gen) / 8 / 7';
    return 'Apple iPhone';
  }

  // 3. Apple iPad
  if (/iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'Apple iPad';
  }

  // 4. Apple Mac
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return 'Apple Mac / MacBook';
  }

  // 5. Android Phone & Tablet Vendor Detection
  if (/Android/i.test(ua)) {
    return parseAndroidDeviceModel(ua);
  }

  // 6. Windows PC
  if (/Windows NT/i.test(ua)) {
    if (/Windows NT 10.0/i.test(ua)) return 'Windows 10/11 PC';
    return 'Windows PC';
  }

  // 7. Linux
  if (/Linux/i.test(ua)) return 'Linux Desktop';

  return 'Unknown Device';
}

/**
 * Parses browser name, version, and detects Instagram / social in-app browsers.
 */
export function parseBrowserInfo(ua: string): {
  browser: string;
  isInstagramBrowser: boolean;
  os: string;
} {
  const isInstagramBrowser = /Instagram/i.test(ua) || /FBAN|FBAV/i.test(ua);

  // OS Detection
  let os = 'Unknown OS';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    const match = ua.match(/OS\s([0-9_]+)/i);
    os = match ? `iOS ${match[1].replace(/_/g, '.')}` : 'iOS';
  } else if (/Android/i.test(ua)) {
    const match = ua.match(/Android\s([0-9.]+)/i);
    os = match ? `Android ${match[1]}` : 'Android';
  } else if (/Mac OS X/i.test(ua)) {
    const match = ua.match(/Mac OS X\s([0-9_]+)/i);
    os = match ? `macOS ${match[1].replace(/_/g, '.')}` : 'macOS';
  } else if (/Windows NT/i.test(ua)) {
    os = 'Windows 11/10';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  // Browser Detection
  let browser = 'Unknown Browser';
  if (isInstagramBrowser) {
    browser = 'Instagram In-App Browser';
  } else if (/WhatsApp/i.test(ua)) {
    browser = 'WhatsApp Webview';
  } else if (/Chrome/i.test(ua) && !/Edg|OPR|Brave/i.test(ua)) {
    const match = ua.match(/Chrome\/([0-9]+)/i);
    browser = match ? `Chrome ${match[1]}` : 'Chrome';
  } else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) {
    const match = ua.match(/Version\/([0-9]+)/i);
    browser = match ? `Safari ${match[1]}` : 'Safari';
  } else if (/Edg/i.test(ua)) {
    browser = 'Microsoft Edge';
  } else if (/Firefox/i.test(ua)) {
    browser = 'Mozilla Firefox';
  }

  return { browser, isInstagramBrowser, os };
}

/**
 * Generates an anonymous, deterministic browser/device fingerprint hash.
 */
export async function getDeviceFingerprint(): Promise<string> {
  if (cachedFingerprint) return cachedFingerprint;

  try {
    const cached = localStorage.getItem('rnsit_device_fp');
    if (cached && cached.startsWith('fp_') && cached.length >= 19) {
      cachedFingerprint = cached;
      return cached;
    }
  } catch {}

  const components: string[] = [];

  // 1. Screen & Display Geometry
  try {
    const screenInfo = [
      window.screen.width,
      window.screen.height,
      window.screen.colorDepth,
      window.devicePixelRatio || 1,
      window.screen.orientation ? window.screen.orientation.type : 'unknown',
    ].join('x');
    components.push(`screen:${screenInfo}`);
  } catch {
    components.push('screen:fallback');
  }

  // 2. Hardware & Platform Characteristics
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const hwInfo = [
      nav.userAgent || '',
      nav.language || '',
      nav.hardwareConcurrency || 2,
      nav.maxTouchPoints || 0,
      nav.deviceMemory || 'unknown',
      nav.platform || '',
    ].join('|');
    components.push(`hw:${hwInfo}`);
  } catch {
    components.push('hw:fallback');
  }

  // 3. Timezone & Locale Formatting
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown';
    const offset = new Date().getTimezoneOffset();
    components.push(`tz:${tz}:${offset}`);
  } catch {
    components.push('tz:fallback');
  }

  // 4. Canvas Fingerprint
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.textBaseline = 'top';
      ctx.font = "14px 'Space Grotesk', Arial, sans-serif";
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#f60';
      ctx.fillRect(125, 1, 62, 20);
      ctx.fillStyle = '#069';
      ctx.fillText('RNSIT Confessions ⚡ Bangalore 2026', 2, 15);
      ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
      ctx.fillText('RNSIT Confessions ⚡ Bangalore 2026', 4, 17);
      components.push(`canvas:${canvas.toDataURL().slice(-64)}`);
    }
  } catch {
    components.push('canvas:unsupported');
  }

  // 5. WebGL GPU / Renderer Signatures
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '';
        const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '';
        components.push(`gpu:${vendor}~${renderer}`);
      } else {
        components.push('gpu:generic_gl');
      }
    } else {
      components.push('gpu:none');
    }
  } catch {
    components.push('gpu:error');
  }

  // 6. Web Audio API Hardware DSP Signature (Sound chip floating-point math hash)
  try {
    const audioFp = await getAudioFingerprint();
    components.push(`audio:${audioFp}`);
  } catch {
    components.push('audio:error');
  }

  // 7. SHA-256 Hash to create a compact, anonymous identifier
  try {
    const raw = components.join('###');
    const msgUint8 = new TextEncoder().encode(raw);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    const fp = `fp_${hex.slice(0, 16)}`;
    cachedFingerprint = fp;
    try {
      localStorage.setItem('rnsit_device_fp', fp);
    } catch {}
    return fp;
  } catch {
    const fallbackFp = `fp_local_${Math.random().toString(36).slice(2, 12)}`;
    cachedFingerprint = fallbackFp;
    return fallbackFp;
  }
}

/**
 * Computes a silent Web Audio API hardware fingerprint.
 * Renders a synthetic waveform through DynamicsCompressor and Oscillator inside an OfflineAudioContext.
 * Microscopic differences in floating-point math on the sound chip DSP produce a unique hardware signature.
 */
export async function getAudioFingerprint(): Promise<string> {
  try {
    const AudioContextClass =
      (window as any).OfflineAudioContext ||
      (window as any).webkitOfflineAudioContext;
    if (!AudioContextClass) return 'audio_unsupported';

    // 1 channel, 5000 frames buffer, 44100 sample rate (~0.11s)
    const context = new AudioContextClass(1, 5000, 44100);

    const oscillator = context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.value = 10000;

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -50;
    compressor.knee.value = 40;
    compressor.ratio.value = 12;
    compressor.reduction.value = -20;
    compressor.attack.value = 0;
    compressor.release.value = 0.25;

    oscillator.connect(compressor);
    compressor.connect(context.destination);

    oscillator.start(0);

    const renderedBuffer: AudioBuffer = await context.startRendering();
    const channelData = renderedBuffer.getChannelData(0);

    // Sum samples with mathematical sensitivity to capture subtle DSP rounding differences
    let sum = 0;
    for (let i = 4500; i < channelData.length; i++) {
      sum += Math.abs(channelData[i]);
    }

    const rawVal = sum.toString();
    let hash = 0;
    for (let i = 0; i < rawVal.length; i++) {
      hash = (hash << 5) - hash + rawVal.charCodeAt(i);
      hash |= 0;
    }
    return `aud_${Math.abs(hash).toString(16).padStart(8, '0')}`;
  } catch {
    return 'audio_fallback';
  }
}

/**
 * Extracts GPU Renderer string safely
 */
function getGpuRendererString(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        return (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'WebGL Renderer').replace(/ANGLE\s\(/g, '').replace(/\)/g, '');
      }
    }
  } catch {}
  return 'Standard GPU';
}

/**
 * Assembles the full forensic PosterIntelligence payload to attach to a confession.
 */
export async function getPosterIntelligence(options?: {
  timeSpentDraftingSec?: number;
  wasPasted?: boolean;
}): Promise<PosterIntelligence> {
  const fp = await getDeviceFingerprint();
  const token = getPersistentDeviceToken();
  const ua = navigator.userAgent || '';
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { effectiveType?: string; type?: string };
  };

  const { browser, isInstagramBrowser, os } = parseBrowserInfo(ua);
  const deviceModel = parseDeviceModel(
    ua,
    window.screen?.width || 0,
    window.screen?.height || 0,
    window.devicePixelRatio || 1
  );

  const screenResolution = `${window.screen?.width || 0}x${window.screen?.height || 0} @ ${window.devicePixelRatio || 1}x`;
  const viewport = `${window.innerWidth || 0}x${window.innerHeight || 0}`;
  const gpuRenderer = getGpuRendererString();
  const audioFingerprint = await getAudioFingerprint();
  const hardwareConcurrency = navigator.hardwareConcurrency || 2;
  const deviceMemoryGB = nav.deviceMemory || undefined;
  const networkType = nav.connection?.effectiveType || nav.connection?.type || 'unknown';
  const networkSpeedMbps = (nav.connection as any)?.downlink;
  const networkRttMs = (nav.connection as any)?.rtt;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  const language = navigator.language || 'en';
  const referrer = document.referrer || (isInstagramBrowser ? 'Instagram App' : 'Direct URL');
  const touchPoints = navigator.maxTouchPoints || 0;
  const colorScheme = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

  // Deep Battery Intelligence (Level & Charging State)
  let batteryLevel: number | undefined;
  let isCharging: boolean | undefined;
  try {
    const navAny = navigator as any;
    if (typeof navAny.getBattery === 'function') {
      const b = await navAny.getBattery();
      if (b) {
        batteryLevel = Math.round((b.level || 0) * 100);
        isCharging = Boolean(b.charging);
      }
    }
  } catch {}

  return {
    fingerprint: fp,
    deviceToken: token,
    deviceModel,
    os,
    browser,
    isInstagramBrowser,
    screenResolution,
    viewport,
    gpuRenderer,
    audioFingerprint,
    hardwareConcurrency,
    deviceMemoryGB,
    networkType,
    networkSpeedMbps,
    networkRttMs,
    batteryLevel,
    isCharging,
    colorScheme,
    touchPoints,
    timezone,
    language,
    referrer,
    timeSpentDraftingSec: options?.timeSpentDraftingSec,
    wasPasted: options?.wasPasted,
    userAgent: ua,
    submissionTimestamp: new Date().toISOString(),
  };
}

/**
 * Checks per-device submission velocity and cooldowns
 */
export function checkDeviceSubmissionVelocity(fingerprint: string): {
  allowed: boolean;
  remainingSeconds: number;
  reason?: string;
} {
  try {
    const storageKey = `rnsit_fp_history_${fingerprint}`;
    const raw = localStorage.getItem(storageKey);
    const now = Date.now();
    let history: number[] = [];

    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          history = parsed.filter((t) => typeof t === 'number' && now - t < 15 * 60 * 1000);
        }
      } catch {}
    }

    if (history.length > 0) {
      const lastTime = history[history.length - 1];
      const elapsedSinceLast = (now - lastTime) / 1000;

      if (elapsedSinceLast < 30) {
        const wait = Math.ceil(30 - elapsedSinceLast);
        return {
          allowed: false,
          remainingSeconds: wait,
          reason: `⏳ Cooldown active: Please wait ${wait}s before dropping another confession.`,
        };
      }

      const last10Min = history.filter((t) => now - t < 10 * 60 * 1000);
      if (last10Min.length >= 4) {
        const oldestInWindow = last10Min[0];
        const waitMin = Math.ceil((10 * 60 * 1000 - (now - oldestInWindow)) / 60000);
        return {
          allowed: false,
          remainingSeconds: waitMin * 60,
          reason: `✋ Device velocity limit reached (4 confessions in 10 mins). Please take a ${waitMin} min breather so other campus voices get heard!`,
        };
      }
    }

    return { allowed: true, remainingSeconds: 0 };
  } catch {
    return { allowed: true, remainingSeconds: 0 };
  }
}

/**
 * Records a successful submission timestamp for this device fingerprint
 */
export function recordDeviceSubmissionSuccess(fingerprint: string): void {
  try {
    const storageKey = `rnsit_fp_history_${fingerprint}`;
    const raw = localStorage.getItem(storageKey);
    const now = Date.now();
    let history: number[] = [];

    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          history = parsed.filter((t) => typeof t === 'number' && now - t < 15 * 60 * 1000);
        }
      } catch {}
    }

    history.push(now);
    localStorage.setItem(storageKey, JSON.stringify(history));
  } catch {}
}
