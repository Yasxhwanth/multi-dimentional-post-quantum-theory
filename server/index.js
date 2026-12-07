import http from 'http';
import https from 'https';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { instagramService } from './instagramService.js';
import { convertSvgToJpegBuffer, uploadJpegToPublicCdn } from './imageRenderer.js';
import { db } from './db.js';
import { deepNormalizeModerationText, runAutonomousModeration, runRuleBasedModeration } from './moderator.js';

// Load environment variables
const ENV_PATH = path.resolve('.env');
if (fs.existsSync(ENV_PATH)) {
  dotenv.config({ path: ENV_PATH });
}

const PORT = parseInt(process.env.PORT || '5001', 10);
const RNSIT_HANDSHAKE_SECRET = 'rnsit-comic-sig-9x42k8';

// Persistent Server-Authoritative Ticket Counter & Central Storage
const COUNTER_FILE = path.resolve('server/data/ticketCounter.json');
const CONFESSIONS_FILE = path.resolve('server/data/confessions.json');
const DEVICE_TAGS_FILE = path.resolve('server/data/deviceTags.json');
const TIMEOUTS_FILE = path.resolve('server/data/timeouts.json');
const INTRUSIONS_FILE = path.resolve('server/data/intrusionLogs.json');
const SECURITY_SETTINGS_FILE = path.resolve('server/data/security_settings.json');
const IP_CARRIER_CACHE_FILE = path.resolve('server/data/ipCarrierCache.json');

// -------------------------------------------------------------
// TOR EXIT NODE & PROXY DEFENSE ENGINE
// -------------------------------------------------------------
const KNOWN_TOR_PREFIXES = [
  '185.220.100.',
  '185.220.101.', // Berlin Artikel10 Tor Exit Relays (e.g. 185.220.101.15)
  '185.220.102.',
  '185.220.103.',
  '185.195.237.',
  '185.234.218.',
  '185.234.219.',
  '195.176.3.',
  '109.70.100.',
  '171.25.193.',
  '178.17.170.',
  '178.17.171.',
  '198.98.50.',
  '198.98.51.',
  '199.249.230.',
  '204.85.191.',
  '23.129.64.',
];

const torExitIpsSet = new Set();
let lastTorFetchTimestamp = null;

function fetchTorBulkExitList() {
  const url = 'https://check.torproject.org/torbulkexitlist';
  https.get(url, (res) => {
    if (res.statusCode !== 200) {
      console.warn(`[Tor Defense] Could not fetch Tor bulk exit list (HTTP ${res.statusCode}). Relying on static subnet definitions.`);
      return;
    }
    let data = '';
    res.on('data', chunk => { data += chunk; });
    res.on('end', () => {
      const lines = data.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
      torExitIpsSet.clear();
      for (const ip of lines) {
        torExitIpsSet.add(ip);
      }
      lastTorFetchTimestamp = new Date().toISOString();
      console.log(`[Tor Defense] Successfully loaded ${torExitIpsSet.size} verified Tor exit nodes into memory cache.`);
    });
  }).on('error', (err) => {
    console.warn(`[Tor Defense] Network error fetching Tor bulk exit list: ${err.message}. Static subnet filters remain 100% active.`);
  });
}

// Fetch immediately on startup
fetchTorBulkExitList();
// Schedule refresh every 6 hours
setInterval(fetchTorBulkExitList, 6 * 60 * 60 * 1000);

function isTorExitNode(ip) {
  if (!ip || typeof ip !== 'string') return false;
  const cleanIp = ip.trim();
  if (torExitIpsSet.has(cleanIp)) return true;
  return KNOWN_TOR_PREFIXES.some(prefix => cleanIp.startsWith(prefix));
}

// Known Datacenter / Cloud Proxy ranges (AWS, DigitalOcean, Hetzner, OVH, Linode)
const DATACENTER_PREFIXES = [
  '3.5.', '3.6.', '13.126.', '13.127.', '13.232.', '13.233.', '13.234.', '13.235.', '15.206.', '15.207.',
  '139.59.', '143.110.', '159.65.', '165.22.', '167.71.', '178.128.', '206.189.',
  '144.76.', '148.251.', '136.243.', '176.9.', '188.40.', '195.201.', '213.133.',
  '51.68.', '51.75.', '51.77.', '51.89.', '51.91.', '54.36.', '54.37.', '54.38.',
  '45.33.', '45.56.', '45.79.', '50.116.', '66.175.', '69.164.', '72.14.', '74.207.', '96.126.', '139.162.', '172.104.',
];

function isDatacenterProxy(ip) {
  if (!ip || typeof ip !== 'string') return false;
  const cleanIp = ip.trim();
  return DATACENTER_PREFIXES.some(prefix => cleanIp.startsWith(prefix));
}

// -------------------------------------------------------------
// PERSISTENT SECURITY SETTINGS
// -------------------------------------------------------------
function getSecuritySettings() {
  const data = db.getSecuritySettings();
  return {
    blockTor: data?.blockTor !== false,
    blockProxies: data?.blockProxies !== false,
    requireCampusNetwork: !!data?.requireCampusNetwork,
    maxFailedAttempts: data?.maxFailedAttempts || 5,
    lockoutMinutes: data?.lockoutMinutes || 15,
  };
}

function saveSecuritySettings(settings) {
  db.saveSecuritySettings(settings);
}

// -------------------------------------------------------------
// ADMIN SESSIONS & BRUTE-FORCE LOCKOUT PROTECTION
// -------------------------------------------------------------
const adminLoginAttempts = new Map(); // ip -> { count: number, lockedUntil: number }
const adminSessions = new Map(); // token -> { createdAt: number, ip: string }

function checkAdminLockout(ip) {
  const record = adminLoginAttempts.get(ip);
  if (!record) return { locked: false };
  if (record.lockedUntil && Date.now() < record.lockedUntil) {
    const remainingSec = Math.ceil((record.lockedUntil - Date.now()) / 1000);
    return { locked: true, remainingSec };
  }
  return { locked: false };
}

function recordAdminFailure(ip) {
  const record = adminLoginAttempts.get(ip) || { count: 0, lockedUntil: 0 };
  record.count += 1;
  const maxAttempts = 3; // Strict: max 3 attempts to prevent brute force
  const lockoutMs = 60 * 60 * 1000; // 60 minutes lockout

  if (record.count >= maxAttempts) {
    record.lockedUntil = Date.now() + lockoutMs;
    console.warn(`[Security Alert] IP ${ip} exceeded ${maxAttempts} failed admin attempts. Locked out for 60 minutes.`);
  }
  adminLoginAttempts.set(ip, record);
  return {
    locked: record.count >= maxAttempts,
    remainingAttempts: Math.max(0, maxAttempts - record.count),
    remainingSec: record.count >= maxAttempts ? 3600 : 0,
  };
}

function recordAdminSuccess(ip) {
  adminLoginAttempts.delete(ip);
}

function getStoredConfessions() {
  return db.getConfessions();
}

function saveStoredConfessions(list) {
  db.saveConfessions(list);
}

function getStoredDeviceTags() {
  return db.getDeviceTags();
}

function saveStoredDeviceTags(tags) {
  db.saveDeviceTags(tags);
}

function getStoredTimeouts() {
  return db.getTimeouts();
}

function saveStoredTimeouts(timeouts) {
  db.saveTimeouts(timeouts);
}

function scrubExpiredTimeoutsAndConfessions() {
  const timeouts = getStoredTimeouts();
  const now = Date.now();
  let timeoutsChanged = false;
  const activeIdSet = new Set();

  for (const t of timeouts) {
    if (!t.active) continue;
    const exp = new Date(t.expiresAt).getTime();
    if (isNaN(exp) || exp <= now) {
      t.active = false;
      timeoutsChanged = true;
    } else if (t.id) {
      activeIdSet.add(t.id);
    }
  }

  if (timeoutsChanged) {
    saveStoredTimeouts(timeouts);
  }

  // Also clear any expired or revoked deviceTimeout badges stored directly on confession rows
  const confessions = getStoredConfessions();
  let confessionsChanged = false;
  for (let i = 0; i < confessions.length; i++) {
    const dt = confessions[i]?.deviceTimeout;
    if (!dt) continue;
    const dtExp = new Date(dt.expiresAt || 0).getTime();
    const expiredByTime = !dt.expiresAt || isNaN(dtExp) || dtExp <= now;
    const inactiveById = dt.id ? !activeIdSet.has(dt.id) : false;
    if (expiredByTime || inactiveById) {
      delete confessions[i].deviceTimeout;
      confessionsChanged = true;
    }
  }
  if (confessionsChanged) {
    saveStoredConfessions(confessions);
  }

  return timeouts;
}

function doesDeviceMatchTimeout(timeoutRecord, deviceToken, fingerprint, clientIp) {
  if (!timeoutRecord) return false;
  const tToken = timeoutRecord.deviceToken || '';
  const cToken = deviceToken || '';
  const tFp = timeoutRecord.fingerprint && timeoutRecord.fingerprint !== 'fp_unknown' ? timeoutRecord.fingerprint : '';
  const cFp = fingerprint && fingerprint !== 'fp_unknown' ? fingerprint : '';
  const tIp = timeoutRecord.ip && timeoutRecord.ip !== '127.0.0.1' && timeoutRecord.ip !== 'unknown' ? timeoutRecord.ip : '';
  const cIp = clientIp && clientIp !== '127.0.0.1' && clientIp !== 'unknown' ? clientIp : '';

  // 1. Authoritative hardware UUID match: if both sides have a deviceToken, ONLY match exact deviceToken
  //    (prevents collateral bans on shared campus Wi-Fi, Jio/Airtel CGNAT, or identical iPhone models)
  if (tToken && cToken) {
    return tToken === cToken;
  }

  // 2. Legacy / storage-disabled fallback: require exact hardware fingerprint (never match by IP alone)
  if (tFp && cFp) {
    if (tFp !== cFp) return false;
    // If both IPs exist and differ wildly, still protect against identical phone hardware models across users
    return tIp && cIp ? tIp === cIp : true;
  }

  // 3. Automated XSS/exploit scanner quarantine only (mode === 'block' with no token/fp on scanner)
  if (timeoutRecord.mode === 'block' && !tToken && !tFp && !cToken && tIp && cIp) {
    return tIp === cIp;
  }

  return false;
}

function checkActiveDeviceTimeout(deviceToken, fingerprint, clientIp) {
  const timeouts = scrubExpiredTimeoutsAndConfessions();
  const now = Date.now();

  for (const t of timeouts) {
    if (!t.active) continue;
    const exp = new Date(t.expiresAt).getTime();
    if (isNaN(exp) || exp <= now) continue;

    if (doesDeviceMatchTimeout(t, deviceToken, fingerprint, clientIp)) {
      const remainingMinutes = Math.max(1, Math.ceil((exp - now) / 60000));
      return {
        timedOut: true,
        timeout: { ...t, remainingMinutes },
        remainingMinutes,
      };
    }
  }

  return { timedOut: false };
}

// =============================================================
// INDIAN TELECOM SIM & ISP CARRIER INTELLIGENCE + DISK CACHE
// =============================================================
const ipCarrierCache = new Map();
const inFlightCarrierLookups = new Map();
let ipCarrierCacheLoaded = false;
let carrierEnrichRunning = false;

function loadIpCarrierCache() {
  if (ipCarrierCacheLoaded) return;
  ipCarrierCacheLoaded = true;
  const cachedMap = db.getIpCarrierMap();
  if (cachedMap && typeof cachedMap === 'object') {
    for (const [k, v] of Object.entries(cachedMap)) {
      if (v && typeof v === 'object') ipCarrierCache.set(k, v);
    }
  }
}

function saveIpCarrierCache(singleIp, entry) {
  if (singleIp && entry) {
    db.saveIpCarrierEntry(singleIp, entry);
  }
}

function classifySimCarrier(rawIsp = '', rawOrg = '', rawAsn = '', networkType = '', isMobileHint = false) {
  const combined = `${rawIsp} ${rawOrg} ${rawAsn}`.toLowerCase();
  const net = String(networkType || '').toLowerCase();
  const asnStr = String(rawAsn || '').toUpperCase();

  if (/\b55836\b/.test(asnStr) || /reliance jio|jio infocomm|\bjio\b/.test(combined)) {
    const isFiber = /jiofiber|ftth|broadband/.test(combined) && !isMobileHint && net !== '4g' && net !== '5g';
    return {
      simCarrier: isFiber ? 'JioFiber Wi-Fi' : 'Jio SIM',
      isp: rawIsp || 'Reliance Jio Infocomm Limited',
    };
  }
  if (/\b45609\b/.test(asnStr) || (/\b(bharti airtel|airtel)\b/.test(combined) && (/gprs|mobile|cellular|4g|5g/.test(combined) || isMobileHint || net === '4g' || net === '5g'))) {
    return {
      simCarrier: 'Airtel SIM',
      isp: rawIsp || 'Bharti Airtel Limited',
    };
  }
  if (/\b(24560|9498)\b/.test(asnStr) || /bharti airtel|airtel/.test(combined)) {
    const isBroadband = /broadband|telemedia|xstream|fiber|ftth/.test(combined) && !isMobileHint;
    return {
      simCarrier: isBroadband ? 'Airtel Xstream Wi-Fi' : 'Airtel SIM',
      isp: rawIsp || 'Bharti Airtel Limited',
    };
  }
  if (/\b(45271|38266|45528)\b/.test(asnStr) || /vodafone|idea cellular|vodafone idea|\bvil\b/.test(combined)) {
    return {
      simCarrier: 'Vi (Vodafone Idea) SIM',
      isp: rawIsp || 'Vodafone Idea Ltd. (Vi)',
    };
  }
  if (/\b(9829|132215)\b/.test(asnStr) || /\bbsnl\b|bharat sanchar/.test(combined)) {
    const isFiber = /fiber|ftth|broadband/.test(combined) && !isMobileHint && net !== '4g';
    return {
      simCarrier: isFiber ? 'BSNL Fiber Wi-Fi' : 'BSNL SIM',
      isp: rawIsp || 'BSNL (Bharat Sanchar Nigam Ltd.)',
    };
  }
  if (/\b24309\b/.test(asnStr) || /atria convergence|act fibernet/.test(combined)) {
    return {
      simCarrier: 'ACT Fibernet Wi-Fi',
      isp: rawIsp || 'ACT Fibernet (Atria Convergence)',
    };
  }
  if (/hathway|excitel|spectra|futurenet|you broadband|tata play|tata teleservices|bbnl|tikona|railtel|d-vois/.test(combined)) {
    const brand =
      (/hathway/i.test(combined) && 'Hathway') ||
      (/excitel/i.test(combined) && 'Excitel') ||
      (/spectra/i.test(combined) && 'Spectra') ||
      (/futurenet/i.test(combined) && 'Futurenet') ||
      (/you broadband/i.test(combined) && 'YOU Broadband') ||
      (/tata play/i.test(combined) && 'Tata Play') ||
      (/tata teleservices/i.test(combined) && 'Tata Fiber') ||
      (/bbnl/i.test(combined) && 'BBNL') ||
      (/railtel/i.test(combined) && 'RailWire') ||
      (/tikona/i.test(combined) && 'Tikona') ||
      'Broadband';
    return {
      simCarrier: `${brand} Wi-Fi`,
      isp: rawIsp || rawOrg || brand,
    };
  }
  const fallbackLabel = rawIsp && rawIsp !== 'NIXI' ? rawIsp : (rawOrg || 'Campus / Regional ISP');
  return {
    simCarrier: /mobile|cellular|4g|5g|gprs/i.test(combined) || isMobileHint || net === '4g' || net === '5g'
      ? `${fallbackLabel.split(' ')[0]} Mobile SIM`
      : `${fallbackLabel.slice(0, 22)} Wi-Fi`,
    isp: fallbackLabel,
  };
}

function getCachedCarrierSync(ip, userAgent, networkType) {
  loadIpCarrierCache();
  if (!ip) return { isp: 'Campus / Regional ISP', simCarrier: 'Unknown Network' };
  if (isTorExitNode(ip)) return { isp: 'Tor Exit Relay (Darknet)', simCarrier: 'Tor Darknet' };
  if (isDatacenterProxy(ip)) return { isp: 'Datacenter / Cloud Proxy', simCarrier: 'Cloud / VPN' };
  if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return { isp: 'Localhost / Internal Dev Network', simCarrier: 'Local Dev' };
  }

  const cached = ipCarrierCache.get(ip);
  if (cached && cached.simCarrier) {
    return cached;
  }

  const fallbackIsp = inferCarrierFromIpAndUa(ip, userAgent, networkType);
  const classified = classifySimCarrier(fallbackIsp, '', '', networkType, networkType === '4g' || networkType === '5g');
  return {
    isp: fallbackIsp,
    simCarrier: fallbackIsp === 'Campus / Regional ISP' ? undefined : classified.simCarrier,
  };
}

async function resolveIpCarrierAsync(ip, userAgent = '', networkType = '') {
  const syncInfo = getCachedCarrierSync(ip, userAgent, networkType);
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') || isTorExitNode(ip) || isDatacenterProxy(ip)) {
    return syncInfo;
  }
  loadIpCarrierCache();
  const existing = ipCarrierCache.get(ip);
  if (existing && Date.now() - (existing.updatedAt || 0) < 7 * 86400 * 1000) {
    return existing;
  }
  if (inFlightCarrierLookups.has(ip)) {
    return inFlightCarrierLookups.get(ip);
  }

  const promise = (async () => {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 2200);
      let resolved = null;

      try {
        const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: controller.signal });
        clearTimeout(t);
        if (res.ok) {
          const data = await res.json();
          if (data && data.success !== false && data.connection) {
            const rawIsp = data.connection.isp || '';
            const rawOrg = data.connection.org || '';
            const rawAsn = data.connection.asn ? `AS${data.connection.asn}` : '';
            const { simCarrier, isp } = classifySimCarrier(rawIsp, rawOrg, rawAsn, networkType, false);
            resolved = {
              isp,
              simCarrier,
              asn: rawAsn || undefined,
              city: data.city || undefined,
              updatedAt: Date.now(),
            };
          }
        }
      } catch {
        clearTimeout(t);
      }

      if (!resolved) {
        const c2 = new AbortController();
        const t2 = setTimeout(() => c2.abort(), 2200);
        try {
          const r2 = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,isp,org,as,city,mobile`, { signal: c2.signal });
          clearTimeout(t2);
          if (r2.ok) {
            const d2 = await r2.json();
            if (d2 && d2.status === 'success') {
              const rawAsn = d2.as ? String(d2.as).split(' ')[0] : '';
              const { simCarrier, isp } = classifySimCarrier(d2.isp || '', d2.org || '', rawAsn, networkType, Boolean(d2.mobile));
              resolved = {
                isp,
                simCarrier,
                asn: rawAsn || undefined,
                city: d2.city || undefined,
                updatedAt: Date.now(),
              };
            }
          }
        } catch {
          clearTimeout(t2);
        }
      }

      if (resolved) {
        ipCarrierCache.set(ip, resolved);
        saveIpCarrierCache(ip, resolved);
        return resolved;
      }
    } catch { }
    return syncInfo;
  })().finally(() => {
    inFlightCarrierLookups.delete(ip);
  });

  inFlightCarrierLookups.set(ip, promise);
  return promise;
}

function scheduleBackgroundCarrierEnrichment(confessionsList) {
  if (carrierEnrichRunning || !Array.isArray(confessionsList)) return;
  loadIpCarrierCache();
  const missingIps = [];
  const seen = new Set();
  for (const c of confessionsList) {
    const ip = c?.posterIntelligence?.ip;
    if (!ip || seen.has(ip)) continue;
    if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') || isTorExitNode(ip) || isDatacenterProxy(ip)) continue;
    if (!ipCarrierCache.has(ip)) {
      seen.add(ip);
      missingIps.push({ ip, networkType: c?.posterIntelligence?.networkType || '' });
      if (missingIps.length >= 12) break;
    }
  }
  if (missingIps.length === 0) return;

  carrierEnrichRunning = true;
  (async () => {
    try {
      for (const item of missingIps) {
        await resolveIpCarrierAsync(item.ip, '', item.networkType);
        await new Promise((r) => setTimeout(r, 180));
      }
      const stored = getStoredConfessions();
      let changed = false;
      for (const c of stored) {
        const ip = c?.posterIntelligence?.ip;
        if (!ip) continue;
        const cached = ipCarrierCache.get(ip);
        if (cached && cached.simCarrier && (c.posterIntelligence.simCarrier !== cached.simCarrier || !c.posterIntelligence.asn)) {
          c.posterIntelligence.simCarrier = cached.simCarrier;
          if (cached.isp) c.posterIntelligence.isp = cached.isp;
          if (cached.asn) c.posterIntelligence.asn = cached.asn;
          if (cached.city && (!c.posterIntelligence.city || c.posterIntelligence.city === 'Bangalore')) {
            c.posterIntelligence.city = cached.city;
          }
          changed = true;
        }
      }
      if (changed) {
        saveStoredConfessions(stored);
      }
    } catch { }
    finally {
      carrierEnrichRunning = false;
    }
  })();
}

function inferCarrierFromIpAndUa(ip, userAgent, networkType) {
  if (isTorExitNode(ip)) {
    return 'Tor Exit Relay (Darknet)';
  }
  if (isDatacenterProxy(ip)) {
    return 'Datacenter / Cloud Proxy';
  }
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return 'Localhost / Internal Dev Network';
  }
  if (ip.startsWith('49.37.') || ip.startsWith('49.36.') || ip.startsWith('49.35.') || ip.startsWith('49.32.') || ip.startsWith('152.57.') || ip.startsWith('152.58.') || ip.startsWith('157.50.')) {
    return 'Reliance Jio Infocomm (Mobile 5G/4G)';
  }
  if (ip.startsWith('106.192.') || ip.startsWith('106.193.') || ip.startsWith('106.195.') || ip.startsWith('106.198.') || ip.startsWith('223.238.') || ip.startsWith('223.231.') || ip.startsWith('27.61.') || ip.startsWith('27.63.')) {
    return 'Bharti Airtel Limited (Mobile)';
  }
  if (ip.startsWith('106.77.') || ip.startsWith('106.76.') || ip.startsWith('106.78.')) {
    return 'Vodafone Idea Ltd. (Vi)';
  }
  if (ip.startsWith('182.72.') || ip.startsWith('182.73.') || ip.startsWith('182.74.')) {
    return 'Airtel Broadband';
  }
  if (ip.startsWith('106.51.') || ip.startsWith('103.21.') || ip.startsWith('103.14.') || ip.startsWith('103.11.')) {
    return 'ACT Fibernet (Bangalore)';
  }
  if (ip.startsWith('117.192.') || ip.startsWith('117.193.')) {
    return 'BSNL Fiber / Broadband';
  }
  if (networkType === '4g' || networkType === '5g') {
    return `Cellular Mobile Data (${networkType.toUpperCase()})`;
  }
  if (networkType === 'wifi') {
    return 'Campus Wi-Fi / Local Broadband';
  }
  return 'Campus / Regional ISP';
}

function getNextServerTicketNumber(clientCandidate) {
  try {
    const candidateNum = parseInt(clientCandidate, 10);
    // If client provided a specific ticket number (e.g. Ticket #1), honor it directly
    if (!isNaN(candidateNum) && candidateNum > 0 && candidateNum < 50000) {
      return candidateNum;
    }

    let current = 1;
    const data = db.getTicketCounter();
    if (data && typeof data.lastTicket === 'number' && data.lastTicket >= 0) {
      current = data.lastTicket + 1;
    }

    db.saveTicketCounter({ lastTicket: current, updatedAt: new Date().toISOString() });
    return current;
  } catch (err) {
    console.warn('[Server] Ticket counter error:', err.message);
    const candidateNum = parseInt(clientCandidate, 10);
    return (!isNaN(candidateNum) && candidateNum > 0) ? candidateNum : 1;
  }
}

function verifyClientSignature(req, content) {
  const signature = req.headers['x-rnsit-signature'] || req.headers['x-jit-signature'];
  const timestampStr = req.headers['x-rnsit-timestamp'] || req.headers['x-jit-timestamp'];
  if (!signature || !timestampStr) return false;

  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) return false;

  const now = Date.now();
  // Reject requests older than 2 minutes
  if (Math.abs(now - timestamp) > 120000) return false;

  const expected = crypto
    .createHash('sha256')
    .update(`${content}:${timestamp}:${RNSIT_HANDSHAKE_SECRET}`)
    .digest('hex');

  return signature === expected;
}

// In-memory IP rate limiter
const ipRateLimits = new Map();

// In-memory Device Fingerprint rate limiter (Max 4 confessions per 5 minutes per device)
const deviceRateLimits = new Map();

function checkDeviceRateLimit(fingerprint, maxRequests = 3, windowMs = 600000, minCooldownMs = 45000, maxDaily = 6) {
  if (!fingerprint || fingerprint === 'fp_unknown' || fingerprint.length < 8) return { allowed: true, retryAfterSec: 0 };
  const now = Date.now();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const timestamps = deviceRateLimits.get(fingerprint) || [];
  const dailyTimestamps = timestamps.filter(t => now - t < DAY_MS);
  const windowTimestamps = dailyTimestamps.filter(t => now - t < windowMs);

  // 1. Enforce strict minimum cooldown between consecutive submissions
  if (dailyTimestamps.length > 0) {
    const lastTs = dailyTimestamps[dailyTimestamps.length - 1];
    const elapsed = now - lastTs;
    if (elapsed < minCooldownMs) {
      return { allowed: false, retryAfterSec: Math.ceil((minCooldownMs - elapsed) / 1000) };
    }
  }

  // 2. Enforce max submissions within rolling 10-min window (default: max 3 per 10 minutes)
  if (windowTimestamps.length >= maxRequests) {
    const oldest = windowTimestamps[0];
    return { allowed: false, retryAfterSec: Math.max(30, Math.ceil((windowMs - (now - oldest)) / 1000)) };
  }

  // 3. Enforce 24-hour device cap (max 6 confessions per day to stop slow-drip spammers)
  if (dailyTimestamps.length >= maxDaily) {
    const oldestDaily = dailyTimestamps[0];
    return { allowed: false, retryAfterSec: Math.max(60, Math.ceil((DAY_MS - (now - oldestDaily)) / 1000)) };
  }

  dailyTimestamps.push(now);
  deviceRateLimits.set(fingerprint, dailyTimestamps);
  return { allowed: true, retryAfterSec: 0 };
}

const SCRIPTURE_COPYPASTA_PATTERNS_SERVER = [
  /(?:bhagavad|bhagwat|bhagvat|srimad|shrimad)\s*(?:gita|geeta)/i,
  /\b(?:chapter|adhyaya|ch\.?)\s*\d+\s*[,:\-–]?\s*(?:verse|shloka|sloka|text|v\.?)\s*\d+/i,
  /\b(?:bg|gita|geeta)\s*\d+[.:]\d+\b/i,
  /\b(?:shri\s+krishna|sanjaya|arjuna|dhritarashtra)\s+uvacha\b/i,
  /\b(?:karmanye\s+vadhikaraste|yada\s+yada\s+hi\s+dharmasya|paritranaya\s+sadhunam|om\s+tat\s+sat|karma\s+yoga|bhakti\s+yoga)\b/i,
  /[\u0900-\u097F]{12,}/,
  /\b(?:john|genesis|psalm|matthew|romans|corinthians|surah|ayat|hadith)\s+\d+:\d+\b/i,
];

/**
 * Detects repetitive character floods, word spam, scripture/copypasta spam, and low-effort junk.
 */
function isSpamContentServer(text) {
  if (!text || typeof text !== 'string') return { isSpam: true, reason: 'Empty confession.' };
  const trimmed = text.trim();
  const alnum = trimmed.replace(/[^a-zA-Z0-9\u0C80-\u0CFF]/g, '');
  if (alnum.length < 10) {
    return { isSpam: true, reason: 'Too short or lacks readable content (min 10 letters/digits).' };
  }
  // 6+ identical characters repeated in a row (e.g. "aaaaaaa", "111111")
  if (/(.)\1{6,}/i.test(trimmed)) {
    return { isSpam: true, reason: 'Spam detected: excessive repeated characters.' };
  }
  // Scripture / Gita / Copypasta spam
  if (SCRIPTURE_COPYPASTA_PATTERNS_SERVER.some(p => p.test(trimmed))) {
    return { isSpam: true, reason: 'Off-topic scripture/copypasta spam is not allowed. Please submit an actual campus confession.' };
  }
  // Single word repeated over and over (e.g. "hi hi hi hi hi")
  const words = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 4) {
    const uniqueWords = new Set(words);
    if (uniqueWords.size <= 2 && words.length >= 5) {
      return { isSpam: true, reason: 'Spam detected: repetitive word flooding.' };
    }
  }
  return { isSpam: false };
}

// In-memory Idempotency & Deduplication Cache to prevent double-posting
const publishedConfessions = new Map(); // key -> timestamp

// Phone number regex patterns (Indian 10-digit mobile with optional spaces/dashes, +91, US formats)
const PHONE_DETECTION_PATTERNS = [
  /(?:\+?91[-\s]?)?[6-9]\d{4}[-\s]?\d{5}\b/,
  /(?:\+?91[-\s]?)?[6-9]\d{9}\b/,
  /(?:\+?91[-\s]?)?[6-9](?:[\s\-.]{0,2}\d){9}\b/,
  /\b\d{3}[\s\-.]{1,2}\d{3}[\s\-.]{1,2}\d{4}\b/,
  /\b(?:call|phone|mobile|whatsapp|wp|ping|contact|msg|text)\s*(?:me|on|at|num|no)?[:\s-]*[0-9\s-+()]{8,16}\b/i,
];

function hasProhibitedPhoneNumber(text) {
  if (!text || typeof text !== 'string') return false;
  const digitsOnly = text.replace(/[^0-9]/g, '');
  if (digitsOnly.length === 10 && /^[6-9]/.test(digitsOnly)) return true;
  if (/[6-9]\d{9}/.test(digitsOnly)) return true;
  return PHONE_DETECTION_PATTERNS.some(p => p.test(text));
}

// Explicit adult solicitation spam (Hookup, FWB, and sexting drama are permitted as campus confessions)
const EXPLICIT_SOLICITATION_PATTERNS = [
  /\bnaughty\s*(?:talks?|chats?|calls?|dm|text|convos?|stuff)\b/i,
  /\bdirty\s*(?:talks?|chats?|calls?|dm|text)\b/i,
  /\bhot\s*(?:talks?|chats?|calls?)\b/i,
  /\b(?:call|talk|chat)\s*(?:me|with\s*me)\s*for\s*(?:fun|timepass|naughty|pleasure|dirty)\b/i,
  /\b(?:sex\s*chat|cam\s*show|cyber\s*sex)\b/i,
  /\b(?:send\s*nudes?|trading\s*nudes?|share\s*nudes?)\b/i,
  /\b(?:paid\s*(?:fun|service|calls?|talks?|escort))\b/i,
  /\b(?:sugar\s*daddy|sugar\s*mommy|sugar\s*baby)\b/i,
  /\b(?:escort|call\s*girl|call\s*boy)\b/i,
];

// Disabled campus-specific moratorium for RNSIT
function checkPavanSaiRestrictionServer() {
  return false;
}

// Admin threats, targeted sexual harassment, faculty/family abuse & extreme profanity
const ADMIN_THREAT_PATTERNS = [
  /\badmin\s+(?:i\s+know\s+who\s+you\s+are|reveal|doxx|watch\s+out)|expose\s+(?:the\s+)?admin\b/i,
  /\b(?:fuck\s+you|fuck\s+off|who\s+the\s+fuck\s+(?:are\s+)?(?:you|your))\b/i,
  /\bfuck\s+(?:the\s+)?admin\b/i,
  /\badmin\s+(?:die|dead|kill|square\s+up|come\s+outside)\b/i,
  /\badmin\s+reveal\s+yoursel(?:f)?\b/i,
  /\b(?:fuck(?:ing)?|fck(?:ing)?|fuk(?:ing)?|fvck(?:ing)?|phuck(?:ing)?|bang(?:ing)?|smash(?:ing)?|rail(?:ing)?|rape|raping|molest(?:ing)?|grope|groping|chod(?:na|unga|u)?|chud)\s+(?:your|his|her|their|the|a)?\s*(?:wife|husband|mom|mother|mum|mommy|dad|father|sis|sister|bro|brother|daughter|son|gf|girlfriend|bf|boyfriend|family|aunt|aunty|cousin|sir|madam|mam|maam|prof|professor|teacher|lecturer|hod|principal|dean|faculty)\b/i,
  /\b(?:fuck|fck|fuk|fvck|phuck|rape|molest|suck|lick)\s+(?:your|his|her)\b/i,
  /\b(?:i\s+(?:will|am\s+going\s+to|going\s+to|want\s+to|might|should|can)\s+)(?:fuck|fck|fuk|fvck|phuck|rape|molest|kill|stab|shoot|murder|assault)\b/i,
  /\b(?:madarchod|madarchoth|maderchod|bhenchod|behenchod|bhosdike|bhosdi|bhosdk|bsdk|chutiya|chutiye|chut|lund|lodu|lauda|laude|gandu|gaand|randi|kamine|harami|saale)\b/i,
];

const FACULTY_TITLE_REGEX_SERVER = /\b(?:sir|madam|ma'?am|mam|prof|professor|lecturer|teacher|hod|principal|dean|faculty)\b/i;
const FACULTY_SEVERE_ABUSE_REGEX_SERVER = /\b(?:fuck\w*|fck|fuk|fvck|phuck|rape|raping|molest\w*|bitch\w*|whore|slut|prostitute|randi|madarchod|bhenchod|chutiya|bhosdike|gandu|lodu|kill|die|murder|assault|nude|nudes|sex|dick|dicks|dich|dik|dikk|dyck|dickhead\w*|cock|cocks|cockhead\w*|cocksuck\w*|puss(?:y|ies)|boob(?:s|ies)?|tits?)\b/i;
const ADMIN_TITLE_REGEX_SERVER = /\badmins?\b/i;
const ADMIN_SEVERE_ABUSE_REGEX_SERVER = /\b(?:fuck\w*|fck|fuk|fvck|phuck|bitch\w*|dick|dicks|dich|dik|dikk|dyck|dhick|dickhead\w*|dickface\w*|cock|cocks|cockhead\w*|cocksuck\w*|suck(?:s|ed|ing)?\s+(?:my|his|her|their|off|a\s+dick|dick|dich|dik|cock|it\s+up)|whore|slut|bastard\w*|asshole\w*|cunt(?:s)?|madarchod|madarchoth|bhenchod|chutiya|bhosdike|gandu|lodu|lauda|randi|kamine|harami|sule|bolimaga|bewarsi|bevarsi|die|dead|kill|doxx|expose|rape|molest)\b/i;

function normalizeForModerationServer(text) {
  if (!text || typeof text !== 'string') return '';
  return deepNormalizeModerationText(text)
    .replace(/\bi['’]?ll\b/g, 'i will')
    .replace(/\bimma\b|\bima\b/g, 'i am going to')
    .replace(/\bgonna\b/g, 'going to')
    .replace(/\bwanna\b/g, 'want to')
    .replace(/\bur\b/g, 'your')
    .replace(/\bu\b/g, 'you')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAdminThreatOrHarassmentServer(text) {
  if (!text || typeof text !== 'string') return false;
  const normalized = normalizeForModerationServer(text);
  if (ADMIN_THREAT_PATTERNS.some(p => p.test(text) || p.test(normalized))) {
    return true;
  }
  if (FACULTY_TITLE_REGEX_SERVER.test(normalized) && FACULTY_SEVERE_ABUSE_REGEX_SERVER.test(normalized)) {
    return true;
  }
  if (ADMIN_TITLE_REGEX_SERVER.test(normalized) && ADMIN_SEVERE_ABUSE_REGEX_SERVER.test(normalized)) {
    return true;
  }
  return false;
}

// ============================================================================
// ★ COMPREHENSIVE KANNADA SLUR & PROFANITY BLOCKLIST (SERVER)
// ============================================================================
const KANNADA_SLUR_WORDS = [
  'sule', 'soole', 'sulle', 'soolle', 'sulemaga', 'soolemaga', 'sulemagane', 'soolemagane',
  'sulemagla', 'soolemagla', 'sulemaglu', 'soolemaglu', 'sulemunde', 'soolemunde',
  'sulegane', 'soolegane', 'sulemakla', 'sulemaklu', 'soolemaklu',
  'ಸೂಳೆ', 'ಸೂಳೆಮಗ', 'ಸೂಳೆಮಗನೆ', 'ಸೂಳೆಮಗಳು', 'ಸೂಳೆಮುಂಡೆ', 'ಸೂಳೆಮಕ್ಕಳು', 'ಸೂಳೆಗನೆ',
  'boli', 'bolimaga', 'bolimagane', 'bolimunde', 'bolimaklu', 'bolimaglu', 'bolinanmaga',
  'ಬೋಳಿ', 'ಬೋಳಿಮಗ', 'ಬೋಳಿಮಗನೆ', 'ಬೋಳಿಮುಂಡೆ', 'ಬೋಳಿಮಕ್ಕಳು',
  'shaata', 'shata', 'saata', 'shaatamaga', 'shatamaga', 'shaatagalu', 'shatagalu',
  'shaatakithko', 'shatakithko', 'shaatamagane', 'shatamagane',
  'ಶಾಟ', 'ಶಾತ', 'ಶಾಟಮಗ', 'ಶಾಟಮಗನೆ', 'ಶಾಟಕಿತ್ಕೋ',
  'bevarsi', 'bewarsi', 'byvarsi', 'bywarsi', 'bevarsimaga', 'bewarsimaga',
  'bevarsimagane', 'bewarsimagane', 'bevarsigala', 'bewarsigala',
  'ಬೇವರ್ಸಿ', 'ಬೇವಾರ್ಸಿ', 'ಬೇವರ್ಸಿಮಗ', 'ಬೇವರ್ಸಿಮಗನೆ',
  'munde', 'mundemaga', 'mundemagane', 'mundegala', 'mundenanmaga', 'mundenanmagane',
  'ಮುಂಡೆ', 'ಮುಂಡೇಮಗ', 'ಮುಂಡೇಮಗನೆ', 'ಮುಂಡೆಗಳು',
  'thullu', 'tullu', 'thul', 'tul', 'thullina', 'tullina', 'thulmaga', 'tulmaga',
  'thulmagane', 'tulmagane', 'thullukadi', 'thulnakku',
  'ತುಳ್ಳು', 'ತುಳ್', 'ತುಳ್ಳಿನ', 'ತುಳ್ಳುಮಗ',
  'kotte', 'kotthe', 'kotteya', 'kottenanmaga', 'kottenanmagane',
  'ಕೊತ್ತೆ', 'ಕೊತ್ತೆಯ',
  'gootha', 'gutha', 'goothe', 'goothadavan', 'goothadavale',
  'ಗೂಥ', 'ಗೂತ',
  'halkat', 'halcat', 'halcut', 'halka', 'halkath',
  'ಹಲ್ಕಟ್', 'ಹಲ್ಕಾ',
  'hadashi', 'hadasi', 'hadashimaga', 'hadasimaga',
  'ಹಡಸಿ', 'ಹಡಶಿ',
  'chakka', 'chakke', 'ಚಕ್ಕ', 'ಚಕ್ಕೆ',
  'keyyo', 'keyya', 'keyyoke', 'keykobeku',
  'ಕೆಯ್ಯೋ', 'ಕೆಯ್ಯ',
  'lavada', 'lavade', 'lavadakebal', 'lovda', 'lawada',
  'ಲವಡ', 'ಲವಡೆ',
];

const KANNADA_SLUR_PHRASE_PATTERNS = [
  /\b(?:nin|ninna|ninag|thu\s*nin|thuu\s*nin)\s*(?:amman|ammang|amma\s*na|akkan|akkang|akka\s*na|ajji|ayyan|appan|thangi\s*na)\b/i,
  /\b(?:nin\s*amman|ninakkan|ninammang|ninakkang|ninajji|ninappan)\b/i,
  /\b(?:ನಿನ್ನಮ್ಮನ್|ನಿನ್ನಕ್ಕನ್|ನಿನ್ನಜ್ಜಿ|ನಿನ್ನಪ್ಪನ್|ನಿನ್ನವ್ವನ್)\b/,
  /\b(?:sule|soole|boli|bevarsi|bewarsi|munde|thullu|kotte|huch|naayi)\s*(?:nan\s*maga|nan\s*magane|nanmagane|nanmaga|maga|magane|gala)\b/i,
  /\b(?:ನಾಯಿ|ಹುಚ್ಚ|ಬೋಳಿ|ಸೂಳೆ|ಬೇವರ್ಸಿ|ಮುಂಡೆ)\s*(?:ನನ್\s*ಮಗ|ನನ್\s*ಮಗನೆ|ಮಗನೆ|ಮಗ)\b/,
  /\b(?:guu|gu)\s*(?:thinnu|thinno)\b/i,
  /\b(?:shaata|shata|saata)\s*(?:kithko|kithkollo|bidi)\b/i,
];

function hasKannadaSlurServer(text) {
  if (!text || typeof text !== 'string') return false;
  for (const pattern of KANNADA_SLUR_PHRASE_PATTERNS) {
    if (pattern.test(text)) return true;
  }
  for (const word of KANNADA_SLUR_WORDS) {
    const w = word.trim().toLowerCase();
    if (!w) continue;
    const isAscii = /^[a-z0-9]+$/i.test(w);
    if (isAscii) {
      const reg = new RegExp(`(^|[^a-zA-Z0-9])${w}($|[^a-zA-Z0-9])`, 'i');
      if (reg.test(text)) return true;
    } else {
      if (text.includes(w)) return true;
    }
  }
  return false;
}

function hasExplicitSolicitation(text) {
  if (!text || typeof text !== 'string') return false;
  return EXPLICIT_SOLICITATION_PATTERNS.some(p => p.test(text));
}

const DEFAULT_SAMPLE_PROMPTS = [
  'i told everyone i was sick but i was just playing video games all weekend',
  'i stole 4 extra samosas from the canteen during the rush hour',
  'i have been pretending to understand the professor for 3 semesters',
  'i said i had to work on a project but i was taking a 4 hour nap',
  'i accidentally dropped the prod database and blamed the cloud provider',
  'i copied my entire final year project from a 6-year-old github repo',
  'i use chatgpt to write all my commits and code reviews',
  'i told my team i was sick but i was competing in a valorant tournament',
  'my model is just 400 nested if-else statements and a random seed',
  'i trained the model on 10 data points and overfitted 100% accuracy',
  'i have no idea what backpropagation does but my code runs',
  'i blame hallucinations whenever i make a stupid coding mistake',
  'i reversed the polarity on the breadboard and blamed the multimeter',
  'i accidentally melted the soldering station tip and put it back',
  'i still do not know how a transistor actually works',
  'i told everyone my circuit was oscillating but it was just 50hz hum',
  'i wrote a sql query with zero where clause and wiped the mock data',
  'i copied my data warehouse schema directly from a stackoverflow post',
  'i cannot write a regex to save my life so i hardcode everything',
  'i accidentally leaked my test api key in a public repository',
  'i cracked the lathe tool bit and hid it under the scrap metal pile',
  'i told my professor my gear ratio was calculated but i guessed it',
  'i used wd-40 on a squeaky cnc machine and ran for my life',
  'i pretend to know cad but i just download step files online',
  'i miscalculated the beam bending moment and prayed for concrete magic',
  'i still use a level app on my phone instead of a real theodolite',
  'i dropped my tape measure into wet cement and left it there',
  'i have never actually seen m40 concrete cure for 28 days',
  "i've been secretly fixing all my senior colleague's broken production code at 3 am",
  'every tuesday in the campus library you sit at table 4 wearing that green oversized corduroy jacket',
  'my roommate kept eating all my expensive artisanal sourdough bread and swearing it was mice',
  "i submitted my final architecture project with a render file named final_v2_definitely_final_real_killme.psd",
];

function isSamplePrompt(text) {
  if (!text || typeof text !== 'string') return false;
  const norm = text.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
  return DEFAULT_SAMPLE_PROMPTS.some(sample => {
    const sNorm = sample.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
    return norm === sNorm;
  });
}

function checkCustomBannedWords(text, bannedWords) {
  if (!bannedWords || !Array.isArray(bannedWords) || bannedWords.length === 0) return { found: false };
  const lower = text.toLowerCase();
  for (const raw of bannedWords) {
    const w = raw.trim().toLowerCase();
    if (!w) continue;
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-zA-Z0-9])`, 'i');
    if (regex.test(text) || lower.includes(w)) {
      return { found: true, word: raw.trim() };
    }
  }
  return { found: false };
}

function looksLikeConfession(text) {
  if (!text || typeof text !== 'string' || text.trim().length < 15) return false;
  const lower = text.toLowerCase();
  const branchSemPattern = /\b(?:cse|aiml|ece|ise|mech|civil|mtech|mca|mba|btech|be)\b.*\b(?:sem|semester|year|class|section)\b|\b(?:1st|2nd|3rd|4th|5th|6th|7th|8th)\s*(?:sem|semester|year)\b|\b(?:freshers?|seniors?|juniors?|super\s*seniors?)\b/i;
  if (branchSemPattern.test(lower)) return true;
  const dramaPatterns = [
    /\b(?:crush\s*on|have\s*a\s*crush|secret\s*crush)\b/i,
    /\b(?:in\s*love\s*with|fell\s*in\s*love)\b/i,
    /\b(?:likes?\s*(?:him|her|them)|dating|cheated|situationship|breakup|confessed\s*to)\b/i,
    /\b(?:ex-boyfriend|ex-girlfriend|ex\s*bf|ex\s*gf|my\s*ex)\b/i,
    /\b(?:canteen|library\s*benches?|hostel\s*room|mass\s*bunk|bunking\s*classes?)\b/i,
    /\b(?:prof|professor|hod|faculty|warden)\b/i,
    /\b(?:who\s*sits\s*in|girl\s*in|boy\s*in|wearing\s*(?:black|blue|red|green|white|yellow))\b/i,
    /\b(?:he\s*is\s*so|she\s*is\s*so|they\s*r\s*in|desparate|desperate)\b/i,
    /\bconfession[:\s]/i,
  ];
  return dramaPatterns.some(p => p.test(lower));
}

function checkAndMarkDuplicateConfession(confessionId, content) {
  const now = Date.now();
  const DEDUP_WINDOW_MS = 30 * 60 * 1000; // 30 minutes anti-spam dedup window
  for (const [key, timestamp] of publishedConfessions.entries()) {
    if (now - timestamp > DEDUP_WINDOW_MS) publishedConfessions.delete(key);
  }

  const keys = [];
  if (confessionId) keys.push(`id:${confessionId}`);
  if (content && typeof content === 'string') {
    const snippet = content.trim().toLowerCase().slice(0, 120);
    // Normalized stem strips numbers/punctuation so "spam 1", "spam 2", "spam!!!" collide
    const stem = content.toLowerCase().replace(/[^a-z\u0C80-\u0CFF]/g, '').slice(0, 80);
    keys.push(`text:${snippet}`);
    if (stem.length >= 8) {
      keys.push(`stem:${stem}`);
    }
  }

  for (const k of keys) {
    if (publishedConfessions.has(k)) {
      return true; // Duplicate or near-duplicate spam submission
    }
  }

  for (const k of keys) {
    publishedConfessions.set(k, now);
  }
  return false;
}

function checkRateLimit(ip, limit = 60, windowMs = 60000) {
  const now = Date.now();
  const record = ipRateLimits.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > record.resetAt) {
    record.count = 1;
    record.resetAt = now + windowMs;
  } else {
    record.count += 1;
  }
  ipRateLimits.set(ip, record);
  return record.count <= limit;
}

// Clean up stale rate limit entries every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of ipRateLimits.entries()) {
    if (now > record.resetAt) ipRateLimits.delete(ip);
  }
}, 10 * 60 * 1000);

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      // Protect against overly large payloads (> 15MB)
      if (data.length > 15 * 1024 * 1024) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

const ATTACK_PAYLOAD_PATTERNS = [
  /<\s*\/?\s*(?:script|iframe|object|embed|svg|img|body|style|link|meta)\b/i,
  /\bon(?:error|load|click|mouseover|focus|input|submit)\s*=/i,
  /\bjavascript\s*:/i,
  /\b(?:alert|prompt|confirm|eval)\s*\(/i,
  /\bdocument\s*\.\s*(?:cookie|domain|write|location)\b/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\bdrop\s+table\b/i,
  /\.\.[\/\\]{1,2}(?:etc|windows|proc|var)\b/i,
  /\{\{\s*7\s*\*\s*7\s*\}\}|\$\{\s*7\s*\*\s*7\s*\}/,
];

function detectAttackPayload(text) {
  if (!text || typeof text !== 'string') return false;
  return ATTACK_PAYLOAD_PATTERNS.some((p) => p.test(text));
}

function getTrustedClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  const raw = (typeof xff === 'string' && xff.split(',')[0].trim()) || req.socket?.remoteAddress || '127.0.0.1';
  return raw.replace(/^::ffff:/i, '');
}

function getStoredIntrusions() {
  return db.getIntrusions();
}

function recordIntrusionTrap({ type, target, payload, ip, userAgent, fingerprint, deviceToken, autoBlockedMinutes = 60 }) {
  try {
    const logs = [...getStoredIntrusions()];
    const validFp = fingerprint && fingerprint !== 'fp_unknown' ? fingerprint : undefined;
    logs.unshift({
      id: `trap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: type || 'EXPLOIT_PROBE',
      target: target || '/',
      payload: typeof payload === 'string' ? payload.slice(0, 220) : '',
      ip: ip || 'unknown',
      isp: inferCarrierFromIpAndUa(ip || '', userAgent || '', ''),
      deviceModel: inferDeviceModelFromUa(userAgent || '', '') || 'Unknown Device',
      fingerprint: validFp,
      deviceToken: deviceToken || undefined,
      userAgent: (userAgent || '').slice(0, 220),
      autoBlockedMinutes,
      timestamp: new Date().toISOString(),
    });
    db.saveIntrusions(logs);
  } catch (e) {
    console.warn('[Security Trap] Failed to save intrusion log:', e.message);
  }
}

function autoQuarantineAttacker(clientIp, fingerprint, deviceToken, userAgent, reason = 'Auto-blocked: Active XSS / Exploit Probe', target = '', payload = '') {
  try {
    recordIntrusionTrap({
      type: reason.includes('Honeypot') ? 'HONEYPOT_PROBE' : 'XSS_EXPLOIT_PROBE',
      target: target || '/api',
      payload,
      ip: clientIp,
      userAgent,
      fingerprint,
      deviceToken,
      autoBlockedMinutes: 60,
    });
    const timeouts = getStoredTimeouts();
    const validFp = fingerprint && fingerprint !== 'fp_unknown' ? fingerprint : undefined;
    const now = Date.now();
    const alreadyActive = timeouts.some(
      (t) =>
        t.active &&
        new Date(t.expiresAt).getTime() > now &&
        ((clientIp && t.ip === clientIp) || (validFp && t.fingerprint === validFp) || (deviceToken && t.deviceToken === deviceToken))
    );
    if (alreadyActive) return;

    timeouts.unshift({
      id: `to-sec-${now}`,
      fingerprint: validFp,
      deviceToken: deviceToken || undefined,
      ip: clientIp || undefined,
      taggedName: 'Intrusion Probe',
      deviceModel: inferDeviceModelFromUa(userAgent || '', '') || 'Unknown Device',
      durationMinutes: 60,
      reason,
      mode: 'block',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 60 * 60 * 1000).toISOString(),
      active: true,
    });
    saveStoredTimeouts(timeouts);
    console.warn(`[Security Intrusion Blocked] Auto-quarantined ${clientIp} (${validFp || 'no-fp'}) for 60m: ${reason}`);
  } catch (e) {
    console.warn('[Security] Failed to record auto-quarantine:', e.message);
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-admin-token, x-rnsit-signature, x-rnsit-timestamp, x-rnsit-device-fingerprint, x-jit-signature, x-jit-timestamp, x-jit-device-fingerprint, *',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(JSON.stringify(payload));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
};

// Comprehensive Apple Hardware Model Identifier Map (Found in Instagram/FB/TikTok WebViews)
const APPLE_DEVICE_MAP = {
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
const ANDROID_MODEL_MAP = {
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

function parseSamsungModel(code) {
  const c = String(code).toUpperCase();
  if (c.includes('S928')) return 'Samsung Galaxy S24 Ultra';
  if (c.includes('S921') || c.includes('S926')) return 'Samsung Galaxy S24';
  if (c.includes('S918')) return 'Samsung Galaxy S23 Ultra';
  if (c.includes('S911') || c.includes('S916')) return 'Samsung Galaxy S23';
  if (c.includes('A55')) return 'Samsung Galaxy A55 5G';
  if (c.includes('A54')) return 'Samsung Galaxy A54 5G';
  if (c.includes('A35')) return 'Samsung Galaxy A35 5G';
  if (c.includes('A34')) return 'Samsung Galaxy A34 5G';
  if (c.includes('M34')) return 'Samsung Galaxy M34 5G';
  if (c.includes('M14')) return 'Samsung Galaxy M14 5G';
  if (c.includes('F54')) return 'Samsung Galaxy F54 5G';
  return null;
}

function parseAndroidDeviceModel(ua) {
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

function inferDeviceModelFromUa(ua, fallbackModel = '') {
  if (!ua || typeof ua !== 'string') return fallbackModel || 'Unknown Device';

  // 1. Apple Hardware ID from Instagram/TikTok/Social In-App WebViews
  const appleHwMatch = ua.match(/\b(iPhone\d+,\d+)\b/i);
  if (appleHwMatch && APPLE_DEVICE_MAP[appleHwMatch[1]]) {
    return APPLE_DEVICE_MAP[appleHwMatch[1]];
  }

  // 2. Android Brand & Model Detection
  if (/Android/i.test(ua)) {
    return parseAndroidDeviceModel(ua);
  }

  // 3. Apple iPhone (outside Instagram, via generic UA)
  if (/iPhone/i.test(ua)) {
    if (fallbackModel && fallbackModel !== 'Unknown Device' && fallbackModel !== 'Phone / PC') {
      return fallbackModel;
    }
    return 'Apple iPhone';
  }

  return fallbackModel || 'Unknown Device';
}

function createAdminSessionToken(clientIp) {
  const secret = (process.env.ADMIN_PASSCODE || 'rnsit2026').trim();
  const timestamp = Date.now();
  const sig = crypto.createHmac('sha256', secret).update(`admin:${timestamp}`).digest('hex');
  const token = `adm_${timestamp}_${sig}`;
  adminSessions.set(token, { createdAt: timestamp, ip: clientIp });
  return token;
}

function verifyAdminSessionToken(token) {
  if (!token || typeof token !== 'string') return false;
  // 1. In-memory check
  if (adminSessions.has(token)) {
    const session = adminSessions.get(token);
    if (Date.now() - session.createdAt < 7 * 24 * 60 * 60 * 1000) {
      return true;
    } else {
      adminSessions.delete(token);
    }
  }
  // 2. Stateless HMAC check (survives container restarts)
  if (token.startsWith('adm_')) {
    const parts = token.split('_');
    if (parts.length === 3) {
      const timestamp = parseInt(parts[1], 10);
      const sig = parts[2];
      if (!isNaN(timestamp) && (Date.now() - timestamp < 7 * 24 * 60 * 60 * 1000)) {
        const secret = (process.env.ADMIN_PASSCODE || 'rnsit2026').trim();
        const expectedSig = crypto.createHmac('sha256', secret).update(`admin:${timestamp}`).digest('hex');
        try {
          if (crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expectedSig, 'hex'))) {
            adminSessions.set(token, { createdAt: timestamp, ip: 'verified' });
            return true;
          }
        } catch {}
      }
    }
  }
  return false;
}

function safeSecretEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const da = crypto.createHash('sha256').update(a).digest();
  const dbHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, dbHash);
}

function isAuthorizedAdmin(req, body = {}) {
  const clientIp = getTrustedClientIp(req);
  const lockout = checkAdminLockout(clientIp);
  if (lockout.locked) {
    return false;
  }

  const expectedPasscode = (process.env.ADMIN_PASSCODE || 'rnsit2026').trim();
  const authHeader = (req.headers['authorization'] || req.headers['x-admin-token'] || '').replace(/^Bearer\s+/i, '').trim();
  const bodyPasscode = (body.adminPasscode || body.adminToken || '').trim();

  // 1. Constant-time master passcode check
  if (safeSecretEqual(authHeader, expectedPasscode) || safeSecretEqual(bodyPasscode, expectedPasscode)) {
    recordAdminSuccess(clientIp);
    return true;
  }

  // 2. Active in-memory or cryptographically signed HMAC session token
  const tokenCandidate = authHeader || bodyPasscode;
  if (verifyAdminSessionToken(tokenCandidate)) {
    recordAdminSuccess(clientIp);
    return true;
  }

  // 3. Enforce lockout + intrusion log when invalid non-empty admin credentials are supplied
  if (tokenCandidate) {
    recordAdminFailure(clientIp);
    recordIntrusionTrap({
      type: 'ADMIN_TOKEN_BRUTEFORCE',
      target: req.url ? req.url.split('?')[0] : '/api',
      payload: `Invalid admin credential attempt (${tokenCandidate.length} chars)`,
      ip: clientIp,
      userAgent: req.headers['user-agent'] || '',
      autoBlockedMinutes: 0,
    });
  }

  return false;
}

function serveStatic(res, pathname) {
  const distDir = path.resolve('dist');
  if (!fs.existsSync(distDir)) {
    return sendJson(res, 404, { error: 'dist directory not found. Run npm run build first.' });
  }

  // Prevent path traversal attacks (strictly confine file path inside distDir)
  let cleanPath = pathname.replace(/^\/+/, '');
  let resolvedPath = path.resolve(distDir, cleanPath || 'index.html');

  if (!resolvedPath.startsWith(distDir + path.sep) && resolvedPath !== distDir) {
    return sendJson(res, 403, { error: 'Forbidden' });
  }

  let filePath = resolvedPath;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // Never serve index.html for missing hashed JS/CSS bundles (causes MIME-type crash & white screen after deploys)
    if (cleanPath.startsWith('assets/') || /\.(?:js|mjs|css|map|png|jpg|jpeg|svg|webp|ico|woff2?)$/i.test(cleanPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end('Not found');
    }
    filePath = path.join(distDir, 'index.html'); // SPA client-side routing fallback
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = ext === '.html'
    ? 'no-cache, no-store, must-revalidate'
    : cleanPath.startsWith('assets/')
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=300';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  fs.createReadStream(filePath).pipe(res);
}

// Multi-Webhook Failover Pool configuration (RNSIT Make.com webhook default; overridden when env/Admin HQ webhook is set)
const DEFAULT_WEBHOOK_POOL = [
  'https://hook.eu1.make.com/rajbxlc8ya0rq88jjkkf2uomoyhv9u9g',
];

function parseWebhookPool(input) {
  if (!input) return [...DEFAULT_WEBHOOK_POOL];
  const list = [];
  if (Array.isArray(input)) {
    list.push(...input);
  } else if (typeof input === 'string') {
    list.push(...input.split(/[,\n;]+/));
  }
  const cleaned = list.map(s => s.trim()).filter(s => s.startsWith('http'));
  return cleaned.length > 0 ? cleaned : [...DEFAULT_WEBHOOK_POOL];
}

function postJsonToUrl(targetUrl, jsonPayload, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    try {
      const urlObj = new URL(targetUrl);
      const isHttps = urlObj.protocol === 'https:';
      const client = isHttps ? https : http;
      const req = client.request({
        hostname: urlObj.hostname,
        port: urlObj.port || (isHttps ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(jsonPayload),
        },
        timeout: timeoutMs,
      }, (res) => {
        let body = '';
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => {
          resolve({ statusCode: res.statusCode, body });
        });
      });
      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Timeout after ${timeoutMs}ms`));
      });
      req.on('error', (err) => reject(err));
      req.write(jsonPayload);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

async function dispatchWebhookPoolWithFailover(webhookPool, forwardPayload) {
  for (let i = 0; i < webhookPool.length; i++) {
    const url = webhookPool[i];
    try {
      console.log(`[Webhook Pool] Attempting delivery ${i + 1}/${webhookPool.length}: ${url.substring(0, 42)}...`);
      const result = await postJsonToUrl(url, forwardPayload, 8000);
      if (result.statusCode >= 200 && result.statusCode < 300) {
        console.log(`[Webhook Pool] Webhook #${i + 1} succeeded with HTTP ${result.statusCode}! Delivery complete.`);
        return { success: true, webhookUsed: url, attempt: i + 1, statusCode: result.statusCode };
      }
      console.warn(`[Webhook Pool] Webhook #${i + 1} returned HTTP ${result.statusCode} (likely quota expired or inactive). Failing over to next webhook...`);
    } catch (err) {
      console.warn(`[Webhook Pool] Webhook #${i + 1} network error: ${err.message}. Failing over to next webhook...`);
    }
  }
  return { success: false, error: 'All webhooks in failover pool exhausted or failed.' };
}

const server = http.createServer(async (req, res) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-admin-token, x-rnsit-signature, x-rnsit-timestamp, x-rnsit-device-fingerprint, x-jit-signature, x-jit-timestamp, x-jit-device-fingerprint, *',
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  // 0. Lightweight Keep-Awake & Health Check (minimal unauthenticated surface; full telemetry for Admin)
  if ((req.method === 'GET' || req.method === 'HEAD') && (url.pathname === '/api/health' || url.pathname === '/health')) {
    const dbStatus = db.getStatus();
    const adminToken = url.searchParams.get('adminToken') || '';
    const isAdmin = (req.headers['x-admin-token'] || req.headers['authorization'] || adminToken)
      ? isAuthorizedAdmin(req, { adminPasscode: adminToken })
      : false;

    if (isAdmin) {
      return sendJson(res, 200, {
        status: 'ok',
        service: 'rnsit-confessions',
        uptime: Math.round(process.uptime()),
        db: dbStatus,
        aiModerator: {
          mode: 'two_stage_autonomous',
          llmEnabled: Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY),
        },
        timestamp: new Date().toISOString(),
      });
    }

    return sendJson(res, 200, {
      status: 'ok',
      service: 'rnsit-confessions',
      uptime: Math.round(process.uptime()),
      db: {
        driver: dbStatus.driver,
        ready: dbStatus.ready,
      },
      timestamp: new Date().toISOString(),
    });
  }

  // 1. Health & Status Check (Admin protected so attackers cannot probe IG handle/session state)
  if (req.method === 'GET' && url.pathname === '/api/instagram/status') {
    const adminToken = url.searchParams.get('adminToken') || '';
    if (!isAuthorizedAdmin(req, { adminPasscode: adminToken })) {
      return sendJson(res, 401, { online: true, error: 'Unauthorized: Admin authentication required' });
    }
    const creds = instagramService.getCredentials();
    const hasPassword = Boolean(creds.password);
    const hasSession = fs.existsSync(path.resolve('server/.ig_session.json'));

    return sendJson(res, 200, {
      online: true,
      username: creds.username,
      isConfigured: hasPassword,
      hasSavedSession: hasSession,
      timestamp: new Date().toISOString(),
    });
  }

  // 2. Test Connection / Credentials (Admin protected)
  if (req.method === 'POST' && url.pathname === '/api/instagram/test-login') {
    const body = await parseJsonBody(req);
    if (!isAuthorizedAdmin(req, body)) {
      return sendJson(res, 401, { authenticated: false, error: 'Unauthorized: Admin authentication required' });
    }
    try {
      const result = await instagramService.testConnection();
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 500, {
        authenticated: false,
        error: err.message,
      });
    }
  }

  // 3. Save / Update Credentials from Admin UI (Admin protected)
  if (req.method === 'POST' && url.pathname === '/api/instagram/credentials') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin authentication required' });
      }
      const username = (body.username || 'rnsit.confessions').trim().replace('@', '');
      const password = (body.password || '').trim();
      const sessionId = (body.sessionId || '').trim();

      if (!password && !sessionId) {
        return sendJson(res, 400, { success: false, error: 'Either Password or Session ID must be provided' });
      }

      // Update process.env in memory
      process.env.IG_USERNAME = username;
      if (password) process.env.IG_PASSWORD = password;
      if (sessionId) process.env.IG_SESSION_ID = sessionId;

      // Update .env file on disk
      let envContent = '';
      if (fs.existsSync(ENV_PATH)) {
        envContent = fs.readFileSync(ENV_PATH, 'utf8');
      }

      const lines = envContent.split('\n').filter(Boolean);
      const updatedLines = [];
      let foundUser = false;
      let foundPass = false;
      let foundSession = false;

      for (const line of lines) {
        if (line.startsWith('IG_USERNAME=')) {
          updatedLines.push(`IG_USERNAME=${username}`);
          foundUser = true;
        } else if (line.startsWith('IG_PASSWORD=')) {
          if (password) updatedLines.push(`IG_PASSWORD=${password}`);
          else updatedLines.push(line);
          foundPass = true;
        } else if (line.startsWith('IG_SESSION_ID=')) {
          if (sessionId) updatedLines.push(`IG_SESSION_ID=${sessionId}`);
          else updatedLines.push(line);
          foundSession = true;
        } else {
          updatedLines.push(line);
        }
      }

      if (!foundUser) updatedLines.push(`IG_USERNAME=${username}`);
      if (!foundPass && password) updatedLines.push(`IG_PASSWORD=${password}`);
      if (!foundSession && sessionId) updatedLines.push(`IG_SESSION_ID=${sessionId}`);
      if (!updatedLines.some(l => l.startsWith('PORT='))) updatedLines.push(`PORT=5001`);

      fs.writeFileSync(ENV_PATH, updatedLines.join('\n') + '\n', 'utf8');

      // Clear existing session to trigger fresh login with new credentials
      instagramService.clearSession();

      return sendJson(res, 200, {
        success: true,
        message: `Credentials saved for @${username}!`,
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.5 Feature Suggestions API
  if (req.method === 'POST' && url.pathname === '/api/suggestions') {
    try {
      const clientIp = getTrustedClientIp(req);
      if (!checkRateLimit(`sug:${clientIp}`, 4, 300000)) {
        return sendJson(res, 429, { success: false, error: 'Too many requests. Please wait a few minutes.' });
      }
      const body = await parseJsonBody(req);
      const rawContent = (body.content || '').trim();
      if (!rawContent) {
        return sendJson(res, 400, { success: false, error: 'Content is required' });
      }
      if (detectAttackPayload(rawContent)) {
        autoQuarantineAttacker(clientIp, body.deviceFingerprint, body.deviceToken, req.headers['user-agent'], 'Auto-blocked: XSS/Exploit probe on suggestions');
        return sendJson(res, 403, { success: false, blocked: true, error: '🛡️ Security Firewall: Malicious payload blocked.' });
      }

      // Strictly prohibit dropped phone numbers in suggestions
      if (hasProhibitedPhoneNumber(rawContent)) {
        return sendJson(res, 400, { success: false, error: 'Prohibited: Dropping phone numbers is strictly forbidden.' });
      }

      // Strictly prohibit naughty talks / adult solicitations in suggestions
      if (hasExplicitSolicitation(rawContent)) {
        return sendJson(res, 400, { success: false, error: 'Prohibited: Explicit solicitations and adult spam are forbidden.' });
      }

      // Reject confessions mistaken for website feature suggestions
      if (looksLikeConfession(rawContent)) {
        return sendJson(res, 400, { success: false, error: 'This box is for website feedback only. Please submit your confession on the main screen.' });
      }

      let list = [...db.getSuggestions()];

      const newSuggestion = {
        id: body.id || `sug-${Date.now()}`,
        content: rawContent.slice(0, 1000),
        handle: (body.handle || '').trim().slice(0, 50),
        createdAt: body.createdAt || new Date().toISOString(),
      };

      list.unshift(newSuggestion);
      db.saveSuggestions(list);
      console.log(`[Server] Saved feature suggestion: "${newSuggestion.content.slice(0, 50)}..."`);

      return sendJson(res, 200, { success: true, suggestion: newSuggestion });
    } catch (e) {
      return sendJson(res, 500, { success: false, error: e.message });
    }
  }

  // 3.6 Delete Feature Suggestion (Admin protected)
  if (req.method === 'POST' && url.pathname === '/api/suggestions/delete') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
      }
      const targetId = body.id;
      if (!targetId) {
        return sendJson(res, 400, { success: false, error: 'Suggestion id is required' });
      }
      const list = db.getSuggestions().filter(s => s.id !== targetId);
      db.saveSuggestions(list);
      return sendJson(res, 200, { success: true, suggestions: list });
    } catch (e) {
      return sendJson(res, 500, { success: false, error: e.message });
    }
  }

  if (req.method === 'GET' && url.pathname === '/api/suggestions') {
    const adminToken = url.searchParams.get('adminToken') || '';
    const isAdmin = (req.headers['x-admin-token'] || req.headers['authorization'] || adminToken)
      ? isAuthorizedAdmin(req, { adminPasscode: adminToken })
      : false;
    const list = db
      .getSuggestions()
      .filter(s => !hasProhibitedPhoneNumber(s.content) && !hasExplicitSolicitation(s.content))
      .map(s => (isAdmin ? s : { id: s.id, content: s.content, createdAt: s.createdAt }));
    return sendJson(res, 200, { success: true, suggestions: list });
  }

  // 3.7 Synchronize Ticket Counter with Client Terminal
  if (req.method === 'GET' && url.pathname === '/api/ticket/current') {
    try {
      let current = 1;
      const data = db.getTicketCounter();
      if (data && typeof data.lastTicket === 'number' && data.lastTicket >= 0) {
        current = data.lastTicket + 1;
      }
      return sendJson(res, 200, { currentTicket: current });
    } catch {
      return sendJson(res, 200, { currentTicket: 1 });
    }
  }

  // 3.8 Admin Endpoint to Update / Reset Authoritative Ticket Counter
  if (req.method === 'POST' && url.pathname === '/api/ticket/set') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required.' });
      }
      const newTicket = parseInt(body.ticketNumber, 10);
      if (isNaN(newTicket) || newTicket < 1 || newTicket > 50000) {
        return sendJson(res, 400, { success: false, error: 'Invalid ticket number. Must be between 1 and 50000.' });
      }
      db.saveTicketCounter({ lastTicket: newTicket - 1, updatedAt: new Date().toISOString() });
      console.log(`[Server] Admin updated authoritative ticket counter to #${newTicket}`);
      return sendJson(res, 200, { success: true, currentTicket: newTicket });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.8.5 Server Admin Verification API with IP Lockout & Session Tokens
  if (req.method === 'POST' && url.pathname === '/api/admin/verify') {
    try {
      const clientIp = getTrustedClientIp(req);
      const lockout = checkAdminLockout(clientIp);
      if (lockout.locked) {
        return sendJson(res, 429, {
          success: false,
          locked: true,
          error: `🚫 Security Lockout: Too many failed passcode attempts from this IP. Please wait ${lockout.remainingSec} seconds before retrying.`,
          remainingSec: lockout.remainingSec,
        });
      }

      const body = await parseJsonBody(req);
      const passcode = (body.passcode || body.adminPasscode || '').trim();
      const expected = (process.env.ADMIN_PASSCODE || 'rnsit2026').trim();

      if (safeSecretEqual(passcode, expected)) {
        recordAdminSuccess(clientIp);
        const token = createAdminSessionToken(clientIp);
        console.log(`[Admin Auth] Successful admin authentication from IP ${clientIp}. Issued HMAC session token.`);
        return sendJson(res, 200, {
          success: true,
          token,
          expiresIn: 7 * 86400,
          settings: getSecuritySettings(),
        });
      } else {
        recordIntrusionTrap({
          type: 'ADMIN_BRUTEFORCE',
          target: '/api/admin/verify',
          payload: `Failed passcode attempt (${passcode.length} chars)`,
          ip: clientIp,
          userAgent: req.headers['user-agent'] || '',
          autoBlockedMinutes: 0,
        });
        const failure = recordAdminFailure(clientIp);
        return sendJson(res, 401, {
          success: false,
          error: failure.locked
            ? '🚫 Security Lockout: Max failed passcode attempts reached. IP locked out for 15 minutes.'
            : `Incorrect admin passcode. ${failure.remainingAttempts} attempts remaining before IP lockout.`,
          remainingAttempts: failure.remainingAttempts,
          locked: failure.locked,
          remainingSec: failure.remainingSec,
        });
      }
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.8.6 Admin Security Settings API (GET / POST)
  if (req.method === 'GET' && url.pathname === '/api/admin/security-settings') {
    const adminToken = url.searchParams.get('adminToken') || '';
    if (!isAuthorizedAdmin(req, { adminPasscode: adminToken })) {
      return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin authentication required' });
    }
    return sendJson(res, 200, {
      success: true,
      settings: getSecuritySettings(),
      stats: {
        torExitsCached: torExitIpsSet.size,
        lastTorFetch: lastTorFetchTimestamp,
      },
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/admin/security-settings') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin authentication required' });
      }
      const current = getSecuritySettings();
      const updated = {
        ...current,
        blockTor: typeof body.blockTor === 'boolean' ? body.blockTor : current.blockTor,
        blockProxies: typeof body.blockProxies === 'boolean' ? body.blockProxies : current.blockProxies,
        requireCampusNetwork: typeof body.requireCampusNetwork === 'boolean' ? body.requireCampusNetwork : current.requireCampusNetwork,
      };
      saveSecuritySettings(updated);
      console.log(`[Security] Updated security settings: blockTor=${updated.blockTor}, blockProxies=${updated.blockProxies}`);
      return sendJson(res, 200, { success: true, settings: updated });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.9 Central Confessions API - List Confessions with Poster Forensics
  if (req.method === 'GET' && url.pathname === '/api/confessions') {
    try {
      const adminToken = url.searchParams.get('adminToken') || '';
      const isAdmin = isAuthorizedAdmin(req, { adminPasscode: adminToken });
      const rawList = getStoredConfessions();

      if (!isAdmin) {
        return sendJson(res, 200, {
          success: true,
          confessions: [],
          total: rawList.length,
          isAdmin: false,
        });
      }

      const deviceTags = getStoredDeviceTags();

      // Build device tag map by fingerprint & deviceToken
      const tagMap = new Map();
      for (const t of deviceTags) {
        if (t.fingerprint) tagMap.set(t.fingerprint, t);
        if (t.deviceToken) tagMap.set(t.deviceToken, t);
      }

      // Compute total submissions count and other ticket numbers per device
      const devicePostMap = new Map();
      for (const c of rawList) {
        const devKey = c.posterIntelligence?.deviceToken || c.posterIntelligence?.fingerprint || c.deviceFingerprint;
        if (devKey && devKey !== 'fp_unknown') {
          const list = devicePostMap.get(devKey) || [];
          if (c.ticketNumber && !list.includes(c.ticketNumber)) {
            list.push(c.ticketNumber);
          }
          devicePostMap.set(devKey, list);
        }
      }

      if (isAdmin) {
        scheduleBackgroundCarrierEnrichment(rawList);
      }

      // Enrich confessions with cross-device stats and tags
      const enriched = rawList.map(c => {
        const devKey = c.posterIntelligence?.deviceToken || c.posterIntelligence?.fingerprint || c.deviceFingerprint;
        const otherTickets = (devKey && devKey !== 'fp_unknown') ? (devicePostMap.get(devKey) || []) : [];
        const matchingTag = (devKey && devKey !== 'fp_unknown') ? tagMap.get(devKey) : undefined;

        const copy = { ...c };
        if (matchingTag) {
          copy.deviceTag = matchingTag;
        }

        if (copy.posterIntelligence) {
          const isTor = isTorExitNode(copy.posterIntelligence.ip);
          const isProxy = isTor || isDatacenterProxy(copy.posterIntelligence.ip);
          const osStr = copy.posterIntelligence.os || '';
          const gpuStr = copy.posterIntelligence.gpuRenderer || '';
          const resStr = copy.posterIntelligence.screenResolution || '';
          const uaStr = copy.posterIntelligence.userAgent || '';
          const uaContradictsOs =
            (/iOS|macOS|Windows/i.test(osStr) && /Android/i.test(uaStr)) ||
            (/Android/i.test(osStr) && /iPhone|Macintosh|Windows/i.test(uaStr));
          let refinedModel = uaContradictsOs
            ? (/iOS/i.test(osStr) ? 'Apple iPhone' : /macOS/i.test(osStr) ? 'Apple Mac / MacBook' : 'Windows PC')
            : inferDeviceModelFromUa(uaStr, copy.posterIntelligence.deviceModel);
          if (/Realme/i.test(refinedModel) && /Apple M/i.test(gpuStr)) {
            refinedModel = 'Apple Mac / MacBook (DevTools)';
          } else if (refinedModel === 'Realme 10 Pro 5G' && /Mali-G52/i.test(gpuStr)) {
            refinedModel = 'Realme C55';
          } else if (refinedModel === 'Realme 10 Pro 5G' && resStr.startsWith('358x794')) {
            refinedModel = 'Vivo (V2422)';
          }
          const carrierSync = getCachedCarrierSync(copy.posterIntelligence.ip, uaStr, copy.posterIntelligence.networkType);
          const resolvedSim = carrierSync.simCarrier || copy.posterIntelligence.simCarrier || classifySimCarrier(copy.posterIntelligence.isp || '', '', copy.posterIntelligence.asn || '', copy.posterIntelligence.networkType || '').simCarrier;
          copy.posterIntelligence = {
            ...copy.posterIntelligence,
            isp: (carrierSync.isp && carrierSync.isp !== 'Campus / Regional ISP') ? carrierSync.isp : copy.posterIntelligence.isp,
            simCarrier: resolvedSim,
            asn: carrierSync.asn || copy.posterIntelligence.asn,
            city: (carrierSync.city && (!copy.posterIntelligence.city || copy.posterIntelligence.city === 'Bangalore')) ? carrierSync.city : copy.posterIntelligence.city,
            deviceModel: refinedModel,
            submissionCountFromDevice: otherTickets.length || 1,
            otherTicketNumbers: otherTickets.filter(t => t !== copy.ticketNumber),
            isTor,
            isProxy,
            riskScore: isTor ? 95 : (isProxy ? 75 : 0),
          };

            if (isAdmin) {
              const timeoutCheck = checkActiveDeviceTimeout(copy.posterIntelligence.deviceToken, copy.posterIntelligence.fingerprint || copy.deviceFingerprint, copy.posterIntelligence.ip);
              if (timeoutCheck.timedOut) {
                copy.deviceTimeout = timeoutCheck.timeout;
              } else {
                delete copy.deviceTimeout;
              }
            }
        } else if (isAdmin) {
          const timeoutCheck = checkActiveDeviceTimeout(undefined, copy.deviceFingerprint, undefined);
          if (timeoutCheck.timedOut) {
            copy.deviceTimeout = timeoutCheck.timeout;
          } else {
            delete copy.deviceTimeout;
          }
        }

        // If NOT admin, completely strip all poster telemetry, hardware specs, and fingerprints to protect anonymity
        if (!isAdmin) {
          delete copy.posterIntelligence;
          delete copy.deviceFingerprint;
          delete copy.deviceTag;
          delete copy.deviceTimeout;
        }

        return copy;
      });

      const activeTimeouts = getStoredTimeouts().filter(t => t.active && new Date(t.expiresAt).getTime() > Date.now());

      return sendJson(res, 200, {
        success: true,
        confessions: enriched,
        total: enriched.length,
        isAdmin: true,
        timeouts: activeTimeouts,
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.10 Save / Submit Confession to Central Database with Forensics & Tor Blocking
  if (req.method === 'POST' && url.pathname === '/api/confessions') {
    try {
      const clientIp = getTrustedClientIp(req);
      const userAgent = req.headers['user-agent'] || '';
      const body = await parseJsonBody(req);

      const content = (body.content || '').trim();
      if (!content || content.length < 5) {
        return sendJson(res, 400, { success: false, error: 'Confession content is required' });
      }

      // Active Attack Payload Firewall (auto-quarantines XSS/SQLi/traversal probes for 60m)
      if (detectAttackPayload(content)) {
        autoQuarantineAttacker(
          clientIp,
          body.posterIntelligence?.fingerprint || body.deviceFingerprint,
          body.posterIntelligence?.deviceToken || body.deviceToken,
          userAgent,
          'Auto-blocked: Active XSS / Exploit Probe',
          '/api/confessions',
          content
        );
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          error: '🛡️ Security Firewall: Malicious payload detected. Device temporarily blocked.',
        });
      }

      // Tor & Darknet Proxy Firewall Check
      const secSettings = getSecuritySettings();
      if (secSettings.blockTor && isTorExitNode(clientIp)) {
        console.warn(`[Security Alert] Blocked confession submission from Tor exit relay ${clientIp}`);
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          reason: 'tor_blocked',
          error: '🛡️ Access Denied: Submissions through Tor or darknet exit relays are restricted to prevent automated spam and preserve campus authenticity. Please connect using your standard mobile network (Jio / Airtel / Vi) or campus Wi-Fi.'
        });
      }

      if (secSettings.blockProxies && isDatacenterProxy(clientIp)) {
        console.warn(`[Security Alert] Blocked confession submission from Datacenter/Proxy IP ${clientIp}`);
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          reason: 'proxy_blocked',
          error: '🛡️ Access Denied: Submissions through cloud/datacenter proxies are restricted. Please use your authentic mobile or campus network.'
        });
      }

      const preExistingList = getStoredConfessions();
      const isStatusUpdate = Boolean(body.id && preExistingList.some(c => c.id === body.id));

      // Autonomous Two-Stage AI Moderator (Deterministic Rules v2 + Optional LLM Semantic Gatekeeper)
      let aiModVerdict = null;
      if (!isStatusUpdate) {
        aiModVerdict = await runAutonomousModeration(content, {
          recentConfessions: preExistingList,
          hasExplicitSolicitation,
          hasProhibitedPhoneNumber,
          hasAdminThreatOrHarassmentServer,
          hasKannadaSlurServer,
          isSpamContentServer,
        });
        if (!aiModVerdict.allowed) {
          console.warn(`[AI Moderator] Blocked confession (${aiModVerdict.moderationSource}/${aiModVerdict.category}): ${aiModVerdict.reason}`);
          return sendJson(res, 400, {
            success: false,
            category: aiModVerdict.category,
            error: `🤖 ${aiModVerdict.reason}`,
          });
        }
        body.curationScore = body.curationScore ?? aiModVerdict.score;
        body.curationReason = aiModVerdict.reason || body.curationReason;
        if (!body.curationDecision || aiModVerdict.decision === 'HOLD_FOR_APPROVAL') {
          body.curationDecision = aiModVerdict.decision;
        }
        if (body.curationDecision === 'HOLD_FOR_APPROVAL') {
          body.isQueuedForInsta = true;
          body.isPostedToInsta = false;
          body.instagramPostStatus = 'queued';
        }
      }

      const devKeyForTimeout = (body.posterIntelligence?.deviceToken) || body.deviceToken;
      const fpForTimeout = (body.posterIntelligence?.fingerprint) || body.deviceFingerprint;

      // Check active device timeout BEFORE consuming IP/device rate limits
      const timeoutCheck = checkActiveDeviceTimeout(devKeyForTimeout, fpForTimeout, clientIp);
      if (timeoutCheck.timedOut) {
        const { timeout, remainingMinutes } = timeoutCheck;
        const timeDisplay = remainingMinutes >= 60
          ? `${Math.floor(remainingMinutes / 60)}h ${remainingMinutes % 60}m`
          : `${remainingMinutes}m`;

        if (timeout.mode === 'shadow') {
          console.warn(`[Security Alert] Poster ${clientIp} / ${devKeyForTimeout || fpForTimeout} is SHADOWBANNED. Silently quarantining confession.`);
          body.isShadowbanned = true;
          body.isQueuedForInsta = false;
          body.isPostedToInsta = false;
          body.curationDecision = 'REJECT';
          body.curationReason = `⛔ Shadowbanned suspect on cooldown (${timeDisplay} remaining). Reason: ${timeout.reason || 'Conduct cooldown'}.`;
        } else if (!isStatusUpdate) {
          console.warn(`[Security Alert] Blocked submission from timed-out device ${clientIp} (${timeDisplay} remaining)`);
          return sendJson(res, 403, {
            success: false,
            blocked: true,
            reason: 'device_timeout',
            remainingMinutes,
            error: `⛔ Campus Cooldown Active: Your device has been placed on timeout by campus moderators (${timeDisplay} remaining). Reason: ${timeout.reason || 'Campus conduct cooldown'}.`,
          });
        }
      }

      if (!isStatusUpdate) {
        // IP Rate Limiting: max 8 new submissions per 5 minutes per IP (safe for shared campus Wi-Fi)
        if (!checkRateLimit(`save:${clientIp}`, 8, 300000)) {
          return sendJson(res, 429, {
            success: false,
            retryAfterSec: 60,
            error: '⏳ Too many submissions from this network right now. Please wait 1 minute and try again.',
          });
        }

        // Device Cooldown & Burst Protection: 45s cooldown, max 3 per 10 minutes per device
        const devKey = devKeyForTimeout || fpForTimeout || 'fp_unknown';
        const devLimit = checkDeviceRateLimit(`save:${devKey}`, 3, 600000, 45000);
        if (!devLimit.allowed) {
          return sendJson(res, 429, {
            success: false,
            retryAfterSec: devLimit.retryAfterSec,
            error: `⏳ Slow down! Please wait ${devLimit.retryAfterSec}s before dropping another confession.`,
          });
        }
      }

      const list = getStoredConfessions();
      const deviceTags = getStoredDeviceTags();

      // Ensure ticket number
      let ticketNum = body.ticketNumber;
      if (!ticketNum || ticketNum <= 0) {
        ticketNum = getNextServerTicketNumber(25);
      }

      // Enhance poster intelligence with server-detected IP, SIM/carrier, and user-agent
      const pi = body.posterIntelligence || {};
      const isTor = isTorExitNode(clientIp);
      const isProxy = isTor || isDatacenterProxy(clientIp);
      const resolvedCarrier = await Promise.race([
        resolveIpCarrierAsync(clientIp, userAgent, pi.networkType),
        new Promise((r) => setTimeout(() => r(getCachedCarrierSync(clientIp, userAgent, pi.networkType)), 1600)),
      ]);
      pi.ip = clientIp;
      pi.isp = resolvedCarrier?.isp || pi.isp || inferCarrierFromIpAndUa(clientIp, userAgent, pi.networkType);
      pi.simCarrier = resolvedCarrier?.simCarrier || classifySimCarrier(pi.isp || '', '', pi.asn || '', pi.networkType || '').simCarrier;
      if (resolvedCarrier?.asn) pi.asn = resolvedCarrier.asn;
      pi.city = resolvedCarrier?.city || pi.city || (clientIp.startsWith('127.') || clientIp === '::1' ? 'Localhost' : 'Bangalore');
      pi.country = pi.country || 'India';
      pi.userAgent = pi.userAgent || userAgent;
      pi.deviceModel = inferDeviceModelFromUa(pi.userAgent, pi.deviceModel);
      pi.submissionTimestamp = pi.submissionTimestamp || new Date().toISOString();
      pi.isTor = isTor;
      pi.isProxy = isProxy;
      pi.riskScore = isTor ? 95 : (isProxy ? 75 : 0);

      const devKey = pi.deviceToken || pi.fingerprint || body.deviceFingerprint;
      const matchingTag = (devKey && devKey !== 'fp_unknown') ? deviceTags.find(t => t.fingerprint === devKey || t.deviceToken === devKey) : undefined;

      const newConfession = {
        alias: 'Anonymous Soul',
        avatarEmoji: 'CAMPUS',
        targetBranch: 'CAMPUS',
        branchName: 'General Campus & All Branches',
        theme: 'midnight',
        tags: ['#CAMPUS', '#CampusTea'],
        mood: {
          label: 'Campus Tea',
          emoji: '☕',
          spiceLevel: 50,
          vulnerability: 50,
          dominantEmotion: 'chaos',
        },
        safety: {
          cleared: true,
          score: 1.0,
          piiRedactedCount: 0,
        },
        reactions: { fahhhh: 1, cooked: 0, downbad: 0, real: 1, redflag: 0, spilled: 1 },
        userReactions: {},
        aiComments: [],
        whispers: [],
        views: 1,
        isQueuedForInsta: true,
        isPostedToInsta: false,
        instagramPostStatus: 'queued',
        ...body,
        id: body.id || `c-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        ticketNumber: ticketNum,
        content,
        createdAt: body.createdAt || new Date().toISOString(),
        posterIntelligence: pi,
        deviceFingerprint: pi.fingerprint || body.deviceFingerprint || 'fp_unknown',
        deviceTag: matchingTag,
        deviceTimeout: timeoutCheck.timedOut ? timeoutCheck.timeout : undefined,
      };

      // Check if confession already exists by id to update instead of duplicate
      const existingIdx = list.findIndex(c => c.id === newConfession.id || (c.ticketNumber === ticketNum && c.content === content));
      if (existingIdx >= 0) {
        const currentRec = list[existingIdx];
        list[existingIdx] = {
          ...currentRec,
          ...newConfession,
          posterIntelligence: currentRec.posterIntelligence || newConfession.posterIntelligence,
          deviceFingerprint: currentRec.deviceFingerprint || newConfession.deviceFingerprint,
          publicImageUrl: newConfession.publicImageUrl || currentRec.publicImageUrl,
          isPostedToInsta: newConfession.isPostedToInsta ?? currentRec.isPostedToInsta,
          instagramPostStatus: newConfession.instagramPostStatus || currentRec.instagramPostStatus,
          instagramPostId: newConfession.instagramPostId || currentRec.instagramPostId,
        };
      } else {
        list.unshift(newConfession);
      }

      saveStoredConfessions(list);
      console.log(`[Server] Saved confession #${ticketNum} with poster IP ${clientIp} (${pi.deviceModel || 'Unknown Device'})`);

      const {
        posterIntelligence: _pi,
        deviceTag: _dt,
        deviceTimeout: _dto,
        deviceFingerprint: _df,
        ...publicConfession
      } = newConfession;

      return sendJson(res, 200, { success: true, confession: publicConfession });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.10.5 Dual Storage Sync Endpoint: Reconciles local browser cache with database
  if (req.method === 'POST' && url.pathname === '/api/confessions/sync') {
    try {
      const clientIp = req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'] || '';
      const body = await parseJsonBody(req);
      const incomingList = Array.isArray(body.confessions) ? body.confessions : [];
      const adminToken = body.adminPasscode || req.headers['x-admin-token'] || '';
      const isAdmin = isAuthorizedAdmin(req, { adminPasscode: adminToken });

      const stored = getStoredConfessions();
      if (!isAdmin) {
        return sendJson(res, 200, {
          success: true,
          confessions: [],
          total: stored.length,
          isAdmin: false,
        });
      }

      const deviceTags = getStoredDeviceTags();
      const map = new Map();

      // Put existing database confessions first
      for (const c of stored) {
        if (c.id) map.set(c.id, c);
      }

      // Merge incoming local confessions ONLY IF requester is verified ADMIN
      let newlyAdded = 0;
      if (isAdmin && incomingList.length > 0) {
        for (const item of incomingList) {
          if (!item || !item.content || item.content.length < 5) continue;
          const id = item.id || `c-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          if (!map.has(id)) {
            const pi = item.posterIntelligence || {};
            const itemIp = pi.ip || clientIp;
            pi.ip = itemIp;
            pi.isp = pi.isp || inferCarrierFromIpAndUa(itemIp, pi.userAgent || '', pi.networkType);
            pi.city = pi.city || (itemIp.startsWith('127.') || itemIp === '::1' ? 'Localhost' : 'Bangalore');
            pi.country = pi.country || 'India';
            pi.userAgent = pi.userAgent || '';
            pi.isTor = isTorExitNode(itemIp);
            pi.isProxy = pi.isTor || isDatacenterProxy(itemIp);
            pi.riskScore = pi.isTor ? 95 : 0;

            map.set(id, {
              ...item,
              id,
              posterIntelligence: pi,
              deviceFingerprint: pi.fingerprint || item.deviceFingerprint || 'fp_unknown',
            });
            newlyAdded++;
          }
        }

        if (newlyAdded > 0) {
          const merged = Array.from(map.values()).sort((a, b) => {
            const timeA = new Date(a.createdAt || 0).getTime();
            const timeB = new Date(b.createdAt || 0).getTime();
            return timeB - timeA;
          });
          saveStoredConfessions(merged);
          console.log(`[Dual Storage] Admin reconciled and saved ${merged.length} confessions (${newlyAdded} uploaded from admin cache)`);
        }
      }

      const merged = Array.from(map.values()).sort((a, b) => {
        const timeA = new Date(a.createdAt || 0).getTime();
        const timeB = new Date(b.createdAt || 0).getTime();
        return timeB - timeA;
      });

      // Enrich with tags and counts
      const tagMap = new Map();
      for (const t of deviceTags) {
        if (t.fingerprint) tagMap.set(t.fingerprint, t);
        if (t.deviceToken) tagMap.set(t.deviceToken, t);
      }

      const devicePostMap = new Map();
      for (const c of merged) {
        const devKey = c.posterIntelligence?.deviceToken || c.posterIntelligence?.fingerprint || c.deviceFingerprint;
        if (devKey && devKey !== 'fp_unknown') {
          const list = devicePostMap.get(devKey) || [];
          if (c.ticketNumber && !list.includes(c.ticketNumber)) {
            list.push(c.ticketNumber);
          }
          devicePostMap.set(devKey, list);
        }
      }

      if (isAdmin) {
        scheduleBackgroundCarrierEnrichment(merged);
      }

      const enriched = merged.map((c) => {
        const devKey = c.posterIntelligence?.deviceToken || c.posterIntelligence?.fingerprint || c.deviceFingerprint;
        const otherTickets = (devKey && devKey !== 'fp_unknown') ? (devicePostMap.get(devKey) || []) : [];
        const matchingTag = (devKey && devKey !== 'fp_unknown') ? tagMap.get(devKey) : undefined;
        const copy = { ...c };
        if (matchingTag) copy.deviceTag = matchingTag;
        if (copy.posterIntelligence) {
          const isTor = isTorExitNode(copy.posterIntelligence.ip);
          const isProxy = isTor || isDatacenterProxy(copy.posterIntelligence.ip);
          const osStr = copy.posterIntelligence.os || '';
          const gpuStr = copy.posterIntelligence.gpuRenderer || '';
          const resStr = copy.posterIntelligence.screenResolution || '';
          const uaStr = copy.posterIntelligence.userAgent || '';
          const uaContradictsOs =
            (/iOS|macOS|Windows/i.test(osStr) && /Android/i.test(uaStr)) ||
            (/Android/i.test(osStr) && /iPhone|Macintosh|Windows/i.test(uaStr));
          let refinedModel = uaContradictsOs
            ? (/iOS/i.test(osStr) ? 'Apple iPhone' : /macOS/i.test(osStr) ? 'Apple Mac / MacBook' : 'Windows PC')
            : inferDeviceModelFromUa(uaStr, copy.posterIntelligence.deviceModel);
          if (/Realme/i.test(refinedModel) && /Apple M/i.test(gpuStr)) {
            refinedModel = 'Apple Mac / MacBook (DevTools)';
          } else if (refinedModel === 'Realme 10 Pro 5G' && /Mali-G52/i.test(gpuStr)) {
            refinedModel = 'Realme C55';
          } else if (refinedModel === 'Realme 10 Pro 5G' && resStr.startsWith('358x794')) {
            refinedModel = 'Vivo (V2422)';
          }
          const syncCarrierInfo = getCachedCarrierSync(copy.posterIntelligence.ip, uaStr, copy.posterIntelligence.networkType);
          const syncSim = syncCarrierInfo.simCarrier || copy.posterIntelligence.simCarrier || classifySimCarrier(copy.posterIntelligence.isp || '', '', copy.posterIntelligence.asn || '', copy.posterIntelligence.networkType || '').simCarrier;
          copy.posterIntelligence = {
            ...copy.posterIntelligence,
            isp: (syncCarrierInfo.isp && syncCarrierInfo.isp !== 'Campus / Regional ISP') ? syncCarrierInfo.isp : copy.posterIntelligence.isp,
            simCarrier: syncSim,
            asn: syncCarrierInfo.asn || copy.posterIntelligence.asn,
            city: (syncCarrierInfo.city && (!copy.posterIntelligence.city || copy.posterIntelligence.city === 'Bangalore')) ? syncCarrierInfo.city : copy.posterIntelligence.city,
            deviceModel: refinedModel,
            submissionCountFromDevice: otherTickets.length || 1,
            otherTicketNumbers: otherTickets.filter((t) => t !== copy.ticketNumber),
            isTor,
            isProxy,
            riskScore: isTor ? 95 : (isProxy ? 75 : 0),
          };
        }
        if (isAdmin) {
          const timeoutCheck = checkActiveDeviceTimeout(copy.posterIntelligence?.deviceToken, copy.posterIntelligence?.fingerprint || copy.deviceFingerprint, copy.posterIntelligence?.ip);
          if (timeoutCheck.timedOut) {
            copy.deviceTimeout = timeoutCheck.timeout;
          } else {
            delete copy.deviceTimeout;
          }
        }
        if (!isAdmin && copy.posterIntelligence) {
          const { ip, userAgent, isTor, isProxy, riskScore, ...publicPi } = copy.posterIntelligence;
          copy.posterIntelligence = publicPi;
          delete copy.deviceTag;
          delete copy.deviceTimeout;
        }
        return copy;
      });

      return sendJson(res, 200, {
        success: true,
        confessions: enriched,
        total: enriched.length,
        isAdmin,
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.11 Admin Tag Device / Poster Identity API
  if (req.method === 'POST' && url.pathname === '/api/admin/device-tag') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
      }

      const { fingerprint, deviceToken, taggedName, notes, status } = body;
      if (!fingerprint && !deviceToken) {
        return sendJson(res, 400, { success: false, error: 'Device fingerprint or token is required' });
      }

      const tags = getStoredDeviceTags();
      const existingIdx = tags.findIndex(t => (fingerprint && t.fingerprint === fingerprint) || (deviceToken && t.deviceToken === deviceToken));

      const newTag = {
        fingerprint: fingerprint || '',
        deviceToken: deviceToken || '',
        taggedName: (taggedName || '').trim(),
        notes: (notes || '').trim(),
        status: status || 'normal',
        updatedAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        tags[existingIdx] = { ...tags[existingIdx], ...newTag };
      } else {
        tags.push(newTag);
      }

      saveStoredDeviceTags(tags);
      console.log(`[Server] Admin tagged device ${fingerprint || deviceToken} as: "${newTag.taggedName}"`);

      // Also update in-memory stored confessions
      const confessions = getStoredConfessions();
      let updatedConfessions = false;
      for (let i = 0; i < confessions.length; i++) {
        const c = confessions[i];
        if (
          (fingerprint && (c.deviceFingerprint === fingerprint || c.posterIntelligence?.fingerprint === fingerprint)) ||
          (deviceToken && c.posterIntelligence?.deviceToken === deviceToken)
        ) {
          confessions[i].deviceTag = newTag;
          updatedConfessions = true;
        }
      }
      if (updatedConfessions) {
        saveStoredConfessions(confessions);
      }

      return sendJson(res, 200, { success: true, tag: newTag });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.12 Check Device Timeout Status API (Public check for Terminal — strips admin internal metadata)
  if (req.method === 'GET' && url.pathname === '/api/device/timeout-status') {
    const clientIp = getTrustedClientIp(req);
    const deviceToken = url.searchParams.get('deviceToken') || '';
    const fingerprint = url.searchParams.get('fingerprint') || '';
    const check = checkActiveDeviceTimeout(deviceToken, fingerprint, clientIp);
    return sendJson(res, 200, {
      success: true,
      timedOut: Boolean(check.timedOut),
      remainingMinutes: check.remainingMinutes || 0,
      timeout: check.timedOut && check.timeout
        ? {
            mode: check.timeout.mode,
            reason: check.timeout.reason,
            expiresAt: check.timeout.expiresAt,
          }
        : undefined,
    });
  }

  // 3.13 Admin List Active Timeouts API
  if (req.method === 'GET' && url.pathname === '/api/admin/timeouts') {
    const adminToken = url.searchParams.get('adminToken') || '';
    if (!isAuthorizedAdmin(req, { adminPasscode: adminToken })) {
      return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
    }
    const now = Date.now();
    const timeouts = scrubExpiredTimeoutsAndConfessions()
      .map(t => {
        const exp = new Date(t.expiresAt).getTime();
        const remainingMinutes = Math.max(0, Math.ceil((exp - now) / 60000));
        return {
          ...t,
          remainingMinutes,
          active: Boolean(t.active && !isNaN(exp) && exp > now),
        };
      })
      .filter(t => t.active);
    return sendJson(res, 200, {
      success: true,
      timeouts,
      activeCount: timeouts.length,
    });
  }

  // 3.13b Admin Intrusion Trap Feed API
  if (req.method === 'GET' && url.pathname === '/api/admin/intrusions') {
    const adminToken = url.searchParams.get('adminToken') || '';
    if (!isAuthorizedAdmin(req, { adminPasscode: adminToken })) {
      return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
    }
    return sendJson(res, 200, { success: true, logs: getStoredIntrusions() });
  }

  // 3.14 Admin Issue Timeout / Ban API
  if (req.method === 'POST' && url.pathname === '/api/admin/timeout') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
      }

      const { fingerprint, deviceToken, ip, taggedName, deviceModel, reason, mode, durationMinutes } = body;
      if (!fingerprint && !deviceToken && !ip) {
        return sendJson(res, 400, { success: false, error: 'Device fingerprint, token, or IP is required to issue timeout' });
      }

      const duration = parseInt(durationMinutes || '60', 10);
      const now = Date.now();
      const expiresAt = new Date(now + duration * 60000).toISOString();

      const newTimeout = {
        id: `to-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        fingerprint: fingerprint || '',
        deviceToken: deviceToken || '',
        ip: ip || '',
        taggedName: (taggedName || '').trim(),
        deviceModel: (deviceModel || '').trim(),
        reason: (reason || 'Campus Conduct Cooldown').trim(),
        mode: mode === 'shadow' ? 'shadow' : 'hard',
        durationMinutes: duration,
        createdAt: new Date().toISOString(),
        expiresAt,
        active: true,
      };

      const timeouts = getStoredTimeouts();
      // Deactivate any previous timeout ONLY for this exact device (never deactivate others sharing Wi-Fi IP)
      for (const t of timeouts) {
        if (doesDeviceMatchTimeout(t, deviceToken, fingerprint, ip)) {
          t.active = false;
        }
      }
      timeouts.unshift(newTimeout);
      saveStoredTimeouts(timeouts);

      // Attach timeout badge ONLY to confessions from this exact device (zero shared-IP collateral)
      const confessions = getStoredConfessions();
      let updatedConfessions = false;
      for (let i = 0; i < confessions.length; i++) {
        const c = confessions[i];
        const cToken = c.posterIntelligence?.deviceToken || '';
        const cFp = c.posterIntelligence?.fingerprint || c.deviceFingerprint || '';
        const cIp = c.posterIntelligence?.ip || '';
        if (doesDeviceMatchTimeout(newTimeout, cToken, cFp, cIp)) {
          confessions[i].deviceTimeout = newTimeout;
          updatedConfessions = true;
        }
      }
      if (updatedConfessions) {
        saveStoredConfessions(confessions);
      }

      console.log(`[Server] Admin issued ${duration}m ${newTimeout.mode} timeout for ${taggedName || deviceModel || ip || fingerprint}`);
      return sendJson(res, 200, { success: true, timeout: newTimeout });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.15 Admin Revoke Timeout API
  if (req.method === 'POST' && url.pathname === '/api/admin/timeout/revoke') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
      }

      const { timeoutId, fingerprint, deviceToken, ip } = body;
      const validFp = fingerprint && fingerprint !== 'fp_unknown' ? fingerprint : '';
      const timeouts = getStoredTimeouts();
      let found = false;

      for (const t of timeouts) {
        if ((timeoutId && t.id === timeoutId) || doesDeviceMatchTimeout(t, deviceToken, validFp, ip)) {
          t.active = false;
          found = true;
        }
      }
      if (found) {
        saveStoredTimeouts(timeouts);
      }

      // Remove deviceTimeout & shadowban flag strictly from matching stored confessions
      const confessions = getStoredConfessions();
      let updated = false;
      for (let i = 0; i < confessions.length; i++) {
        const c = confessions[i];
        const cToken = c.posterIntelligence?.deviceToken || '';
        const cFp = c.posterIntelligence?.fingerprint || c.deviceFingerprint || '';
        const cIp = c.posterIntelligence?.ip || '';
        const matchId = timeoutId && c.deviceTimeout?.id === timeoutId;
        if (matchId || doesDeviceMatchTimeout({ deviceToken, fingerprint: validFp, ip }, cToken, cFp, cIp)) {
          if (confessions[i].deviceTimeout || confessions[i].isShadowbanned) {
            delete confessions[i].deviceTimeout;
            delete confessions[i].isShadowbanned;
            updated = true;
          }
        }
      }
      if (updated) {
        saveStoredConfessions(confessions);
      }

      console.log(`[Server] Admin revoked timeout ${timeoutId || fingerprint || deviceToken}`);
      return sendJson(res, 200, { success: true, revoked: true });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.15b Admin Revoke ALL Timeouts / Unban Everyone API
  if (req.method === 'POST' && url.pathname === '/api/admin/timeout/revoke-all') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
      }

      const timeouts = getStoredTimeouts();
      let revokedCount = 0;
      for (const t of timeouts) {
        if (t && t.active) {
          t.active = false;
          t.revokedAt = new Date().toISOString();
          revokedCount++;
        }
      }
      if (revokedCount > 0) {
        saveStoredTimeouts(timeouts);
      }

      const confessions = getStoredConfessions();
      let scrubbedCount = 0;
      for (let i = 0; i < confessions.length; i++) {
        if (confessions[i]?.deviceTimeout || confessions[i]?.isShadowbanned) {
          delete confessions[i].deviceTimeout;
          delete confessions[i].isShadowbanned;
          scrubbedCount++;
        }
      }
      if (scrubbedCount > 0) {
        saveStoredConfessions(confessions);
      }

      console.log(`[Server] Admin unbanned ALL devices (timeouts revoked: ${revokedCount}, confessions cleared: ${scrubbedCount})`);
      return sendJson(res, 200, { success: true, revokedCount, scrubbedCount });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 3.16 Admin Delete Confession API
  if (req.method === 'POST' && url.pathname === '/api/confessions/delete') {
    try {
      const body = await parseJsonBody(req);
      if (!isAuthorizedAdmin(req, body)) {
        return sendJson(res, 401, { success: false, error: 'Unauthorized: Admin passcode required' });
      }
      const targetId = body.id;
      if (!targetId) {
        return sendJson(res, 400, { success: false, error: 'Confession id is required' });
      }
      let list = getStoredConfessions();
      list = list.filter(c => c.id !== targetId);
      saveStoredConfessions(list);
      return sendJson(res, 200, { success: true, confessions: list });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 4. Publish Confession Post to Instagram Feed
  if (req.method === 'POST' && (url.pathname === '/api/instagram/publish' || url.pathname === '/api/instagram/webhook')) {
    try {
      const clientIp = req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || 'unknown';

      // Strict Rate Limiting: Max 3 Instagram dispatches per 5 minutes per IP (unless admin)
      const body = await parseJsonBody(req);
      const isAdminCaller = isAuthorizedAdmin(req, body);
      if (!isAdminCaller && !checkRateLimit(`pub:${clientIp}`, 3, 300000)) {
        console.warn(`[Security Alert] IP ${clientIp} exceeded publish rate limit.`);
        return sendJson(res, 429, { success: false, error: '⏳ Rate limit exceeded: Please wait a couple of minutes before posting again.' });
      }

      // Tor & Datacenter Proxy Firewall Check
      const secSettings = getSecuritySettings();
      if (secSettings.blockTor && isTorExitNode(clientIp)) {
        console.warn(`[Security Alert] Blocked publish request from Tor exit node IP ${clientIp}`);
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          reason: 'tor_blocked',
          error: '🛡️ Access Denied: Submissions through Tor or darknet exit relays are restricted to prevent automated spam and preserve campus authenticity.'
        });
      }
      if (secSettings.blockProxies && isDatacenterProxy(clientIp)) {
        console.warn(`[Security Alert] Blocked publish request from Datacenter/Proxy IP ${clientIp}`);
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          reason: 'proxy_blocked',
          error: '🛡️ Access Denied: Submissions through cloud/datacenter proxies are restricted.'
        });
      }

      const content = (body.content || '').trim();
      const deviceFp = body.deviceFingerprint || req.headers['x-rnsit-device-fingerprint'] || req.headers['x-jit-device-fingerprint'] || 'fp_unknown';

      if (detectAttackPayload(content)) {
        autoQuarantineAttacker(
          clientIp,
          deviceFp,
          body.posterIntelligence?.deviceToken || body.deviceToken,
          req.headers['user-agent']
        );
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          error: '🛡️ Security Firewall: Malicious payload detected. Device temporarily blocked.',
        });
      }

      // 0.5 Device Fingerprint Velocity Limiting (45s cooldown, max 3 per 10 minutes per device)
      if (!isAdminCaller) {
        const pubDevLimit = checkDeviceRateLimit(`pub:${deviceFp}`, 3, 600000, 45000);
        if (!pubDevLimit.allowed) {
          console.warn(`[Security Alert] Device ${deviceFp} exceeded submission velocity.`);
          return sendJson(res, 429, {
            success: false,
            error: `⏳ Slow down! Please wait ${pubDevLimit.retryAfterSec}s before posting again.`,
          });
        }
        const pubMod = runRuleBasedModeration(content, {
          recentConfessions: [],
          hasExplicitSolicitation,
          hasProhibitedPhoneNumber,
          hasAdminThreatOrHarassmentServer,
          hasKannadaSlurServer,
          isSpamContentServer,
        });
        if (!pubMod.allowed) {
          return sendJson(res, 400, { success: false, category: pubMod.category, error: `🤖 ${pubMod.reason}` });
        }
        if (pubMod.decision === 'HOLD_FOR_APPROVAL') {
          console.log(`[AI Moderator] Held sussy publish attempt from ${clientIp} (${pubMod.category}) for Admin approval.`);
          return sendJson(res, 202, {
            success: false,
            held: true,
            destination: 'queue_storage',
            message: pubMod.reason,
          });
        }
      }

      // 1. Enforce Minimum & Maximum Content Length (Admins may manually publish short confessions)
      const minLen = isAdminCaller ? 1 : 15;
      if (content.length < minLen || content.length > 1000) {
        return sendJson(res, 400, { success: false, error: `Confession content must be between ${minLen} and 1000 characters.` });
      }

      // 2. Cryptographic Handshake & Origin Verification (Ensures request comes from the real web app)
      const origin = req.headers['origin'] || req.headers['referer'] || '';
      const isLocalhost = origin.includes('localhost') || origin.includes('127.0.0.1');
      const isOfficialDomain = origin.includes('.onrender.com') || origin.includes('rnsit-confessions') || origin.includes('campus-connect') || origin.includes('vercel.app') || !origin;
      const hasValidSig = verifyClientSignature(req, content);
      const isAdmin = isAuthorizedAdmin(req, body);

      // Require valid cryptographic handshake from the web app or official origin or admin authorization
      if (!isAdmin && !hasValidSig && !isLocalhost && !isOfficialDomain) {
        console.warn(`[Security Alert] Blocked unauthorized publish request from IP ${clientIp} (Origin: ${origin}, ValidSig: ${hasValidSig})`);
        return sendJson(res, 403, { success: false, error: 'Forbidden: Unauthorized request origin or missing handshake signature.' });
      }

      // 3. Server-side safety filter for violent threats & illegal hazards
      const SEVERE_THREATS = [
        /\bkill\s+(?:yourself|myself|him|her)\b/i,
        /\bbomb\b/i,
        /\bshoot\s+(?:school|college|campus)\b/i,
      ];
      if (SEVERE_THREATS.some(p => p.test(content))) {
        return sendJson(res, 400, { success: false, error: 'Prohibited content: violent threat detected.' });
      }

      // Server-side safety filter for phone numbers (prevent doxxing / spam / harassment)
      if (hasProhibitedPhoneNumber(content)) {
        return sendJson(res, 400, { success: false, error: 'Prohibited content: Dropping phone numbers is strictly forbidden.' });
      }

      // Server-side safety filter for explicit solicitations / naughty talks
      if (hasExplicitSolicitation(content)) {
        return sendJson(res, 400, { success: false, error: 'Prohibited content: Explicit solicitations and adult spam are strictly forbidden.' });
      }

      // Server-side check: Block default sample prompts from ever being published to Instagram
      if (isSamplePrompt(content)) {
        return sendJson(res, 400, { success: false, error: 'Prohibited content: Default sample prompts cannot be published. Only original user confessions are allowed.' });
      }

      // Server-side check: Admin threats, Hinglish slurs & extreme sexual abuse (Blocks submission, no ban)
      if (hasAdminThreatOrHarassmentServer(content)) {
        return sendJson(res, 400, {
          success: false,
          error: "🚫 Prohibited content: Extreme profanity, violent harassment, and threats against the admin are strictly forbidden."
        });
      }

      // Server-side check: Block Kannada slurs & regional vulgar profanities
      if (hasKannadaSlurServer(content)) {
        return sendJson(res, 400, {
          success: false,
          error: "🚫 Prohibited content: Kannada slurs and vulgar profanities are strictly banned on @rnsit.confessions."
        });
      }

      // Server-side check for creator-defined banned words
      if (body.bannedWords && Array.isArray(body.bannedWords)) {
        const bannedCheck = checkCustomBannedWords(content, body.bannedWords);
        if (bannedCheck.found) {
          return sendJson(res, 400, { success: false, error: `Prohibited content: "${bannedCheck.word}" is a blocked word.` });
        }
      }

      // 4. Server-Authoritative Strictly Positive Ticket Number (ALLOCATED ONLY AFTER ALL FILTERS PASS!)
      const ticketNumber = getNextServerTicketNumber(body.ticketNumber);
      console.log(`[Security Engine] Confession verified. Allocated authoritative positive ticket #${ticketNumber} (Client sent: ${body.ticketNumber})`);

      // 5. Server-side Idempotency: Block duplicate dispatch within 30m (Admin manual re-posts bypass)
      if (!isAdminCaller && checkAndMarkDuplicateConfession(body.confessionId, content)) {
        console.warn(`[Server] Rapid duplicate confession blocked from double-posting to Make.com: ${body.confessionId}`);
        return sendJson(res, 409, {
          success: false,
          mode: 'DUPLICATE_IGNORED',
          error: 'Confession was recently submitted. Please wait 45 seconds before re-posting.',
          ticketNumber,
        });
      }

      // 6. Server-Enforced Safe Branch & Verified Caption (Client cannot inject fake hashtags or spoofed numbers)
      const safeBranch = ['CSE', 'AIML', 'ECE', 'ISE', 'MECH', 'CIVIL', 'CAMPUS'].includes(body.targetBranch)
        ? body.targetBranch
        : 'CAMPUS';

      const verifiedCaption = `💥 RNSIT COMICS • ${safeBranch} ISSUE #${ticketNumber} on @rnsit.confessions!\n\n"${content}"\n\n🎯 Target: ${safeBranch}\n💬 Drop your unfiltered reaction below!\n\n#${safeBranch} #RNSIT #RNSITConfessions #Channasandra #Bangalore`;

      let svg = body.svgContent || body.postImageSvgUri;
      if (!svg) {
        return sendJson(res, 400, { success: false, error: 'Missing svgContent in payload' });
      }

      // If svg is a data URI, extract decodeURIComponent
      if (svg.startsWith('data:image/svg+xml')) {
        const commaIdx = svg.indexOf(',');
        svg = decodeURIComponent(svg.slice(commaIdx + 1));
      }

      // 7. Security Hardening on SVG: Strip malicious scripts / entities and safely synchronize ticket numbers
      if (svg.includes('<script') || svg.includes('<!ENTITY') || svg.includes('<!DOCTYPE') || svg.includes('xlink:href')) {
        return sendJson(res, 400, { success: false, error: 'Security violation: Malicious payload in SVG template.' });
      }
      // Safely overwrite ONLY XML text nodes for ticket numbers (>#...< and TICKET #...),
      // strictly NEVER touching SVG hex color codes like #121212 canvas background, #111111 strokes, or #000000 shadows:
      svg = svg.replace(/>\s*#\s*-?\d+\s*</g, `>#${ticketNumber}<`);
      svg = svg.replace(/TICKET\s*#\s*-?\d+/gi, `TICKET #${ticketNumber}`);

      console.log(`[Server] Received confession post request #${ticketNumber}. Converting SVG to JPEG...`);
      const jpegBuffer = await convertSvgToJpegBuffer(svg);

      // Save rendered JPEG image into uploads directory
      const uploadsDir = path.resolve('server/uploads');
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      const filename = `receipt-${Date.now()}-ticket-${ticketNumber}.jpg`;
      const localFilePath = path.join(uploadsDir, filename);
      fs.writeFileSync(localFilePath, jpegBuffer);
      console.log(`[Server] Saved receipt image at ${localFilePath}`);

      // Construct fallback direct HTTPS URL served from Render
      let publicImageUrl = `${process.env.PUBLIC_URL || 'https://rnsit-confessions.onrender.com'}/api/receipts/${filename}`;

      // Mirror to high-speed global CDN (iili.io) so Meta's crawler never faces Render cold-starts
      try {
        const cdnUrl = await uploadJpegToPublicCdn(jpegBuffer);
        if (cdnUrl && cdnUrl.startsWith('https://')) {
          publicImageUrl = cdnUrl;
          console.log(`[Server] Using permanent global CDN for Instagram: ${publicImageUrl}`);
        }
      } catch (cdnErr) {
        console.warn(`[Server] CDN mirror fallback to Render: ${cdnErr.message}`);
      }

      // Forward to Webhook Failover Pool with public JPEG image URL (prefer URL_2 first while URL_1 quota is exhausted)
      const adminCustomWebhook = isAdmin && typeof body.instagramWebhookUrl === 'string' && body.instagramWebhookUrl.startsWith('https://')
        ? body.instagramWebhookUrl.trim()
        : '';
      const webhookPool = parseWebhookPool([
        process.env.INSTAGRAM_WEBHOOK_URL_2,
        process.env.INSTAGRAM_WEBHOOK_URL,
        process.env.INSTAGRAM_WEBHOOK_URL_1,
        adminCustomWebhook,
      ].filter(Boolean));

      let webhookDispatchResult = null;
      if (webhookPool.length > 0 && publicImageUrl) {
        try {
          const forwardPayload = JSON.stringify({
            event: 'NEW_CAMPUS_CONFESSION',
            confessionId: body.confessionId || `confess-${Date.now()}`,
            deviceFingerprint: deviceFp,
            ticketNumber,
            content,
            targetBranch: safeBranch,
            branchName: body.branchName || safeBranch,
            instagramHandle: '@rnsit.confessions',
            formattedPostCaption: verifiedCaption,
            caption: verifiedCaption,
            postType: 'FEED_POST',
            aspectRatio: '4:5',
            imageUrl: publicImageUrl,
            image_url: publicImageUrl,
            photoUrl: publicImageUrl,
            postImageSvgUri: publicImageUrl,
            authSecret: process.env.WEBHOOK_SECRET || 'rnsit-comic-2026-auth',
          });

          webhookDispatchResult = await dispatchWebhookPoolWithFailover(webhookPool, forwardPayload);
        } catch (fwErr) {
          console.warn('[Server] Forwarding failed:', fwErr.message);
        }
      }

      if (webhookPool.length > 0 && webhookDispatchResult && !webhookDispatchResult.success) {
        return sendJson(res, 502, {
          success: false,
          mode: 'WEBHOOK_FAILED',
          publicImageUrl,
          ticketNumber,
          error: 'Instagram webhook delivery failed (Make.com scenario/quota or webhook URL error). Check webhook pool logs.',
        });
      }

      // Save / Update in central confessions database with verified IP and poster telemetry
      try {
        const stored = getStoredConfessions();
        const existingIdx = stored.findIndex(c => c.id === body.confessionId || (c.ticketNumber === ticketNumber && c.content === content));
        const pi = body.posterIntelligence || {};
        pi.ip = clientIp;
        pi.isp = pi.isp || inferCarrierFromIpAndUa(clientIp, req.headers['user-agent'], pi.networkType);
        pi.city = pi.city || (clientIp.startsWith('127.') || clientIp === '::1' ? 'Localhost' : 'Bangalore');
        pi.country = 'India';
        pi.userAgent = req.headers['user-agent'] || pi.userAgent;

        const record = {
          id: body.confessionId || `ticket-${ticketNumber}`,
          ticketNumber,
          content,
          targetBranch: safeBranch,
          branchName: body.branchName || safeBranch,
          alias: body.alias || 'Anonymous Soul',
          avatarEmoji: body.avatarEmoji || '🤐',
          theme: body.theme || 'midnight',
          tags: body.tags || [`#${safeBranch}`],
          mood: body.mood || { label: 'Campus Tea', emoji: '🫖', spiceLevel: 50, vulnerability: 50, dominantEmotion: 'chaos' },
          safety: { cleared: true, score: 1.0, piiRedactedCount: 0 },
          reactions: body.reactions || { fahhhh: 1, cooked: 0, downbad: 0, real: 1, redflag: 0, spilled: 1 },
          userReactions: {},
          aiComments: [],
          whispers: [],
          createdAt: body.createdAt || new Date().toISOString(),
          views: 1,
          isQueuedForInsta: !Boolean(webhookDispatchResult?.success),
          isPostedToInsta: Boolean(webhookDispatchResult?.success),
          instagramPostStatus: webhookDispatchResult?.success ? 'posted' : 'queued',
          publicImageUrl,
          posterIntelligence: pi,
          deviceFingerprint: deviceFp,
        };

        if (existingIdx >= 0) {
          stored[existingIdx] = {
            ...stored[existingIdx],
            ...record,
            posterIntelligence: stored[existingIdx].posterIntelligence || record.posterIntelligence,
            deviceFingerprint: stored[existingIdx].deviceFingerprint || record.deviceFingerprint,
            isPostedToInsta: Boolean(webhookDispatchResult?.success) || stored[existingIdx].isPostedToInsta,
          };
        } else {
          stored.unshift(record);
        }
        saveStoredConfessions(stored);
      } catch (saveErr) {
        console.warn('[Server] Could not persist published confession:', saveErr.message);
      }

      return sendJson(res, 200, {
        success: true,
        mode: 'PROCESSED',
        publicImageUrl,
        savedFile: localFilePath,
        caption: verifiedCaption,
        ticketNumber,
        webhookDispatch: webhookDispatchResult,
      });
    } catch (err) {
      console.error('[Server] Publish error:', err);
      return sendJson(res, 500, {
        success: false,
        error: err.message,
      });
    }
  }

  // 5. Direct Receipt Image Delivery for Meta Graph API & Make.com
  if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname.startsWith('/api/receipts/')) {
    const filename = path.basename(url.pathname);
    const uploadsDir = path.resolve('server/uploads');
    const filePath = path.join(uploadsDir, filename);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') {
        return res.end();
      }
      return fs.createReadStream(filePath).pipe(res);
    } else {
      return sendJson(res, 404, { error: 'Receipt image not found' });
    }
  }

  // 5.5 Honeypot / Decoy Trap Routes (Auto-quarantines recon & exploit scanners for 60m)
  const HONEYPOT_PATHS = new Set([
    '/.env', '/.env.local', '/.env.production', '/.git/config', '/.git/HEAD',
    '/wp-admin', '/wp-login.php', '/phpmyadmin', '/admin.php', '/backup.sql',
    '/config.json', '/server-status', '/api/admin/debug', '/api/admin/export', '/api/users',
  ]);
  if (HONEYPOT_PATHS.has(url.pathname.toLowerCase())) {
    const clientIp = getTrustedClientIp(req);
    autoQuarantineAttacker(
      clientIp,
      req.headers['x-rnsit-device-fingerprint'] || req.headers['x-jit-device-fingerprint'],
      undefined,
      req.headers['user-agent'] || '',
      `Honeypot Trap: ${url.pathname}`,
      url.pathname,
      `${req.method} ${url.pathname}`
    );
    return sendJson(res, 403, { error: 'Access denied. Security incident logged.' });
  }

  // 6. Serve Frontend Static Assets (HTML, JS, CSS, fonts) & SPA routing
  return serveStatic(res, url.pathname);
});

(async () => {
  await db.init();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 [Instagram Auto-Poster] Microservice running on http://0.0.0.0:${PORT} [DB: ${db.driver.toUpperCase()}]`);
    console.log(`   Target Instagram Account: @${(process.env.IG_USERNAME || 'rnsit.confessions').replace('@', '')}`);
  });
})();
