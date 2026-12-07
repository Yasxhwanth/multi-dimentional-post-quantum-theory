import React, { useState, useEffect, useMemo } from 'react';
import type { Confession, AISettings, CollegeBranch, CurationMode, DeviceTag, DeviceTimeout } from '../types';
import { BRANCH_CONFIGS } from '../services/branchService';
import { dispatchToInstagram, generateStoryCardSvg } from '../services/instagramAutoPoster';
import {
  parseWebhookPool,
  syncConfessionsDualStorage,
  saveConfessions,
  getSavedConfessions,
  saveConfessionToServer,
  saveDeviceTagOnServer,
  deleteConfessionOnServer,
  applyDeviceTimeoutOnServer,
  revokeDeviceTimeoutOnServer,
  revokeAllDeviceTimeoutsOnServer,
  fetchActiveTimeoutsFromServer,
} from '../services/storage';
import { isDoomPreviewActive, setDoomPreviewActive, primeDoomAudioPlayback } from '../config/theme';
import { soundFX } from '../services/soundEffects';
import {
  Trash2,
  Search,
  ArrowLeft,
  FileJson,
  Download,
  Check,
  Send,
  Radio,
  Sliders,
  Lightbulb,
  RefreshCw,
  Edit3,
  CheckSquare,
  Square,
  Smartphone,
  X,
  FileSpreadsheet,
  SlidersHorizontal,
  Eye,
  Globe,
  Clock,
  MapPin,
  Tag,
  Activity,
  UserCheck,
  Shield,
  Ban,
  ShieldAlert,
  Timer,
  CheckCircle2,
  KeyRound,
  Flame,
  Skull,
  ClipboardList,
  Ticket,
  Bot,
  Zap,
  Wifi,
  Battery,
  BatteryCharging,
  Lock,
  AlertTriangle,
  Star,
  Crosshair,
  Cloud,
  Ghost,
  Unlock,
  Copy,
  RotateCcw,
  Plus,
  ShieldCheck,
  Sparkles,
  HeartCrack,
  PenLine,
} from 'lucide-react';
import { isTorIp } from '../services/securityEngine';
import { parseDeviceModel } from '../services/deviceFingerprint';
import { InstagramIcon } from './InstagramIcon';
import { BranchIcon } from './BranchIcon';
import type { FeatureSuggestion } from './SuggestionModal';

export function resolveDisplayDeviceModel(c: Confession, allConfessions?: Confession[]): string | null {
  if (!c) return null;
  const pi = c.posterIntelligence;
  let model = pi?.deviceModel;

  // Heal previously corrupted UA-stamped models where OS/GPU/Screen contradicts Realme 10 Pro 5G (RMX3660 = Adreno 619)
  if (model && /Realme|Android/i.test(model) && (pi?.os?.includes('iOS') || (pi?.gpuRenderer === 'Apple GPU'))) {
    model = 'Apple iPhone';
  } else if (model && /Realme|Android/i.test(model) && (pi?.os?.includes('macOS') || pi?.gpuRenderer?.includes('Apple M'))) {
    model = 'Apple Mac / MacBook (DevTools)';
  } else if (model && /Realme|Android/i.test(model) && pi?.os?.includes('Windows')) {
    model = 'Windows PC';
  } else if (model === 'Realme 10 Pro 5G' && pi?.gpuRenderer?.includes('Mali-G52')) {
    model = 'Realme C55';
  } else if (model === 'Realme 10 Pro 5G' && pi?.screenResolution?.startsWith('358x794')) {
    model = 'Vivo (V2422)';
  }

  // Auto-heal raw build dates (e.g. 250605, 240617) or generic fallbacks
  const isGeneric = !model || /^\d{5,8}$/.test(model) || model === 'Android Phone' || model === 'Unknown Device' || model === 'Phone / PC' || model === 'Mobile / PC';

  if (isGeneric && pi) {
    if (pi.userAgent?.includes('CPH2859')) model = 'OPPO Reno 5G (CPH2859)';
    else if (pi.userAgent) {
      let w = 0, h = 0, dpr = 1;
      if (pi.screenResolution) {
        const m = pi.screenResolution.match(/(\d+)x(\d+)(?:\s*@\s*(\d+(?:\.\d+)?)x)?/);
        if (m) {
          w = parseInt(m[1], 10);
          h = parseInt(m[2], 10);
          if (m[3]) dpr = parseFloat(m[3]);
        }
      }
      const refined = parseDeviceModel(pi.userAgent, w, h, dpr);
      if (refined && refined !== 'Unknown Device' && refined !== 'Android Phone' && !/^\d{5,8}$/.test(refined)) {
        model = refined;
      }
    }
  }

  // Only guess iPhone model from screen resolution if we don't already have an exact Apple hardware model
  const hasExactAppleModel = Boolean(model && model !== 'Apple iPhone' && model !== 'iOS Device' && !model.includes('/'));
  if (!hasExactAppleModel && (model === 'Apple iPhone' || pi?.os?.includes('iOS')) && pi?.screenResolution) {
    const m = pi.screenResolution.match(/(\d+)x(\d+)(?:\s*@\s*(\d+(?:\.\d+)?)x)?/);
    if (m) {
      const w = parseInt(m[1], 10);
      const h = parseInt(m[2], 10);
      const dpr = m[3] ? parseFloat(m[3]) : 3;
      const minDim = Math.min(w, h);
      const maxDim = Math.max(w, h);
      if (minDim === 440 && maxDim === 956) model = 'Apple iPhone 16 Pro Max';
      else if (minDim === 402 && maxDim === 874) model = 'Apple iPhone 16 Pro';
      else if (minDim === 430 && maxDim === 932) model = 'Apple iPhone 14/15/16 Pro Max / Plus';
      else if (minDim === 393 && maxDim === 852) model = 'Apple iPhone 14 Pro / 15 / 16';
      else if (minDim === 428 && maxDim === 926) model = 'Apple iPhone 12/13/14 Pro Max';
      else if (minDim === 390 && maxDim === 844) model = 'Apple iPhone 12 / 13 / 14 Base';
      else if (minDim === 414 && maxDim === 896) model = dpr >= 3 ? 'Apple iPhone XS Max / 11 Pro Max' : 'Apple iPhone XR / 11';
      else if (minDim === 375 && maxDim === 812) model = 'Apple iPhone X / XS / 11 Pro';
      else if (minDim === 375 && maxDim === 667) model = 'Apple iPhone SE (2nd/3rd gen) / 8';
    }
  }

  // Cross-reference with peer confessions from same device / IP if still generic
  if ((!model || isGeneric) && allConfessions && allConfessions.length > 0) {
    const fp = pi?.fingerprint || c.deviceFingerprint;
    const token = pi?.deviceToken;
    const ip = pi?.ip;

    const validFp = fp && fp !== 'fp_unknown' && fp !== 'unknown' ? fp : undefined;

    const peer = allConfessions.find((other) => {
      if (other.id === c.id) return false;
      const otherPi = other.posterIntelligence;
      const otherModel = otherPi?.deviceModel;
      if (!otherModel || /^\d{5,8}$/.test(otherModel) || otherModel === 'Phone / PC' || otherModel === 'Unknown Device' || otherModel === 'Mobile / PC') return false;

      if (token && otherPi?.deviceToken === token) return true;
      if (validFp && (other.deviceFingerprint === validFp || otherPi?.fingerprint === validFp)) return true;
      if (ip && pi?.screenResolution && otherPi?.ip === ip && otherPi?.screenResolution === pi.screenResolution) return true;
      return false;
    });

    if (peer && peer.posterIntelligence?.deviceModel) {
      model = peer.posterIntelligence.deviceModel;
    }
  }

  return model || null;
}

export function resolveDisplaySimCarrier(pi?: Confession['posterIntelligence']): {
  label: string;
  badgeClass: string;
  isSim: boolean;
} | null {
  if (!pi) return null;
  const raw = `${pi.simCarrier || ''} ${pi.isp || ''} ${pi.asn || ''}`.toLowerCase();
  const ip = pi.ip || '';

  if (raw.includes('jiofiber')) {
    return { label: 'JioFiber Wi-Fi', badgeClass: 'bg-sky-100 text-sky-950 border-sky-400', isSim: false };
  }
  if (raw.includes('jio') || ip.startsWith('152.57.') || ip.startsWith('152.58.') || ip.startsWith('157.50.') || ip.startsWith('49.37.') || ip.startsWith('49.36.')) {
    return { label: 'Jio SIM', badgeClass: 'bg-blue-100 text-blue-950 border-blue-500 font-black', isSim: true };
  }
  if (raw.includes('airtel') && (raw.includes('broadband') || raw.includes('xstream') || raw.includes('wi-fi') || raw.includes('fiber'))) {
    return { label: 'Airtel Wi-Fi', badgeClass: 'bg-rose-50 text-rose-900 border-rose-300', isSim: false };
  }
  if (raw.includes('airtel') || ip.startsWith('106.192.') || ip.startsWith('106.193.') || ip.startsWith('106.195.') || ip.startsWith('106.198.') || ip.startsWith('223.238.') || ip.startsWith('27.61.') || ip.startsWith('27.63.')) {
    return { label: 'Airtel SIM', badgeClass: 'bg-red-100 text-red-950 border-red-500 font-black', isSim: true };
  }
  if (raw.includes('vodafone') || raw.includes('vi ') || raw.includes('vil') || ip.startsWith('106.77.') || ip.startsWith('106.76.')) {
    return { label: 'Vi SIM', badgeClass: 'bg-amber-100 text-amber-950 border-amber-500 font-black', isSim: true };
  }
  if (raw.includes('bsnl')) {
    const isFiber = raw.includes('fiber') || raw.includes('broadband');
    return {
      label: isFiber ? 'BSNL Wi-Fi' : 'BSNL SIM',
      badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-500 font-black',
      isSim: !isFiber,
    };
  }
  if (raw.includes('act ') || raw.includes('atria') || ip.startsWith('106.51.')) {
    return { label: 'ACT Fibernet Wi-Fi', badgeClass: 'bg-teal-100 text-teal-950 border-teal-400', isSim: false };
  }
  if (pi.simCarrier && !/unknown|campus|regional/i.test(pi.simCarrier)) {
    const isSim = /\bsim\b|mobile/i.test(pi.simCarrier);
    return {
      label: pi.simCarrier,
      badgeClass: isSim ? 'bg-indigo-100 text-indigo-950 border-indigo-400 font-bold' : 'bg-slate-100 text-slate-900 border-slate-300',
      isSim,
    };
  }
  if (pi.isp && !/campus \/ regional/i.test(pi.isp)) {
    const isSim = /mobile|cellular|4g|5g/i.test(pi.isp);
    return {
      label: isSim ? `${pi.networkType?.toUpperCase() || 'Mobile'} Data SIM` : pi.isp,
      badgeClass: isSim ? 'bg-indigo-50 text-indigo-900 border-indigo-300' : 'bg-slate-100 text-slate-800 border-slate-300',
      isSim,
    };
  }
  return null;
}

interface AdminDashboardProps {
  confessions: Confession[];
  settings: AISettings;
  onUpdateConfessions: (list: Confession[]) => void;
  onUpdateSettings?: (settings: AISettings) => void;
  onOpenShareModal: (c: Confession) => void;
  onExitAdmin: () => void;
}

type TabType = 'confessions' | 'timeouts' | 'suggestions' | 'settings' | 'ticket_controller';
type SortType = 'newest' | 'oldest' | 'spiciest' | 'reactions' | 'ticket_desc' | 'ticket_asc';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  confessions: rawConfessions,
  settings,
  onUpdateConfessions,
  onUpdateSettings,
  onOpenShareModal,
  onExitAdmin,
}) => {
  const confessions = useMemo(
    () => (Array.isArray(rawConfessions) ? rawConfessions.filter((c): c is Confession => Boolean(c && c.id)) : []),
    [rawConfessions]
  );
  const safeIgHandle = (settings?.instagramHandle || '@rnsit.confessions').replace('@', '');
  // Navigation & View
  const [activeTab, setActiveTab] = useState<TabType>('confessions');
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'sussy' | 'queued' | 'posted' | 'unreviewed'>('all');
  const [branchFilter, setBranchFilter] = useState<CollegeBranch | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<SortType>('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Multi-Select Bulk Actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Confession Inline Editor Modal
  const [editingConfession, setEditingConfession] = useState<Confession | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editAlias, setEditAlias] = useState('');
  const [editBranch, setEditBranch] = useState<CollegeBranch>('CAMPUS');
  const [editTicket, setEditTicket] = useState<number>(1);

  // Poster Forensics & Intelligence Dossier Modal
  const [selectedDossierConfession, setSelectedDossierConfession] = useState<Confession | null>(null);
  const [dossierNameInput, setDossierNameInput] = useState('');
  const [dossierNotesInput, setDossierNotesInput] = useState('');
  const [dossierStatusInput, setDossierStatusInput] = useState<'normal' | 'verified' | 'suspect' | 'watchlist'>('normal');
  const [isSavingTag, setIsSavingTag] = useState(false);
  const [tagSaveSuccess, setTagSaveSuccess] = useState(false);
  const [copiedIp, setCopiedIp] = useState(false);
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  // Live Server Ticket Counter Controller
  const [doomPreviewOn, setDoomPreviewOn] = useState<boolean>(() => isDoomPreviewActive());
  const [serverTicket, setServerTicket] = useState<number | null>(null);
  const [newTicketInput, setNewTicketInput] = useState<string>('');
  const [ticketNotice, setTicketNotice] = useState<string | null>(null);

  // Instagram Automation settings state
  const [webhookUrl, setWebhookUrl] = useState(settings.instagramWebhookUrl || '');
  const [autoPost, setAutoPost] = useState(settings.autoPostToInstagram ?? true);
  const [savedSettingsNotice, setSavedSettingsNotice] = useState(false);
  const [testWebhookStatus, setTestWebhookStatus] = useState<string | null>(null);

  // AI Curation & Filtering State
  const [curationMode, setCurationMode] = useState<CurationMode>(settings.curationMode || 'smart_filter');
  const [minCharacterLength, setMinCharacterLength] = useState<number>(settings.minCharacterLength || 15);
  const [bannedWords, setBannedWords] = useState<string[]>(settings.bannedWords || []);
  const [newBannedWord, setNewBannedWord] = useState('');
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [isBulkPosting, setIsBulkPosting] = useState(false);
  const [bulkPostProgress, setBulkPostProgress] = useState<string | null>(null);
  const [autoCounsel, setAutoCounsel] = useState<boolean>(settings.enableAutoCounsel ?? true);
  const [autoRedact, setAutoRedact] = useState<boolean>(settings.autoRedactPII ?? true);

  // Sync curationMode and AI flags if settings change from parent
  useEffect(() => {
    if (settings.curationMode) {
      setCurationMode(settings.curationMode);
    }
    if (settings.enableAutoCounsel !== undefined) {
      setAutoCounsel(settings.enableAutoCounsel);
    }
    if (settings.autoRedactPII !== undefined) {
      setAutoRedact(settings.autoRedactPII);
    }
  }, [settings.curationMode, settings.enableAutoCounsel, settings.autoRedactPII]);

  // Direct AI Auto-Poster State
  const [directUsername, setDirectUsername] = useState(settings.instagramHandle || 'rnsit.confessions');
  const [directPassword, setDirectPassword] = useState('');
  const [directStatus, setDirectStatus] = useState<{
    online: boolean;
    isConfigured: boolean;
    hasSavedSession: boolean;
    username: string;
  } | null>(null);
  const [directTestResult, setDirectTestResult] = useState<string | null>(null);
  const [isSavingDirect, setIsSavingDirect] = useState(false);

  // Security Firewall State (Anti-Tor & Anti-Proxy)
  const [blockTor, setBlockTor] = useState(true);
  const [blockProxies, setBlockProxies] = useState(true);
  const [torStats, setTorStats] = useState<{ torExitsCached: number; lastTorFetch: string | null }>({ torExitsCached: 1251, lastTorFetch: null });
  const [isSavingSecurity, setIsSavingSecurity] = useState(false);

  // Feature Suggestions State
  const [suggestions, setSuggestions] = useState<FeatureSuggestion[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);

  // Hardware Timeouts & Suspect Quarantine Command State
  const [activeTimeouts, setActiveTimeouts] = useState<DeviceTimeout[]>([]);
  const [timeoutModalConfession, setTimeoutModalConfession] = useState<Confession | null>(null);
  const [timeoutDuration, setTimeoutDuration] = useState<number>(60);
  const [timeoutReason, setTimeoutReason] = useState<string>('Campus Conduct Cooldown');
  const [timeoutMode, setTimeoutMode] = useState<'hard' | 'shadow'>('hard');
  const [isApplyingTimeout, setIsApplyingTimeout] = useState<boolean>(false);
  const [timeoutRevokingId, setTimeoutRevokingId] = useState<string | null>(null);
  const [intrusionLogs, setIntrusionLogs] = useState<Array<{
    id: string;
    type: string;
    target: string;
    payload?: string;
    ip: string;
    isp?: string;
    deviceModel?: string;
    fingerprint?: string;
    deviceToken?: string;
    autoBlockedMinutes?: number;
    timestamp: string;
  }>>([]);
  const [telemetryFilter, setTelemetryFilter] = useState<'all' | 'timed_out' | 'tor' | 'multi_drop'>('all');

  const getActiveAdminToken = () =>
    sessionStorage.getItem('aura_admin_session_token') ||
    localStorage.getItem('confess_admin_token') ||
    settings.adminPasscode ||
    '';

  // Load server security settings and active timeouts on mount
  useEffect(() => {
    const adminToken = getActiveAdminToken();
    fetch(`/api/admin/security-settings?adminToken=${encodeURIComponent(adminToken)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && data.settings) {
          setBlockTor(data.settings.blockTor !== false);
          setBlockProxies(data.settings.blockProxies !== false);
        }
        if (data && data.stats) {
          setTorStats(data.stats);
        }
      })
      .catch((err) => console.warn('[Admin] Failed to load security settings:', err));

    fetchActiveTimeoutsFromServer(adminToken).then((list) => {
      if (Array.isArray(list)) {
        const now = Date.now();
        setActiveTimeouts(list.filter((t) => t.active && new Date(t.expiresAt).getTime() > now));
      }
    });

    fetch(`/api/admin/intrusions?adminToken=${encodeURIComponent(adminToken)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && Array.isArray(data.logs)) {
          setIntrusionLogs(data.logs);
        }
      })
      .catch(() => {});
  }, [settings.adminPasscode]);

  const handleToggleSecuritySetting = async (key: 'blockTor' | 'blockProxies', value: boolean) => {
    if (key === 'blockTor') setBlockTor(value);
    if (key === 'blockProxies') setBlockProxies(value);
    setIsSavingSecurity(true);
    soundFX.playPop();
    try {
      const adminToken = getActiveAdminToken();

      // Refresh active timeouts in parallel so expired/revoked bans clear immediately in UI
      fetchActiveTimeoutsFromServer(adminToken).then((list) => {
        if (Array.isArray(list)) {
          const now = Date.now();
          setActiveTimeouts(list.filter((t) => t.active && new Date(t.expiresAt).getTime() > now));
        }
      }).catch(() => {});
      await fetch('/api/admin/security-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken },
        body: JSON.stringify({
          [key]: value,
          adminPasscode: adminToken,
        }),
      });
    } catch (e) {
      console.warn('Failed to save security setting:', e);
    } finally {
      setIsSavingSecurity(false);
    }
  };

  // Poll server ticket counter on mount
  const fetchCurrentServerTicket = () => {
    fetch('/api/ticket/current')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.currentTicket === 'number') {
          setServerTicket(data.currentTicket);
          setNewTicketInput(String(data.currentTicket));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchCurrentServerTicket();
  }, []);

  // Update local terminal ticket counter (Local to creator - not global)
  const handleUpdateServerTicket = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = parseInt(newTicketInput, 10);
    if (isNaN(val) || val < 1) {
      alert('Please enter a valid positive ticket number.');
      return;
    }
    soundFX.playPop();
    setServerTicket(val);
    try {
      localStorage.setItem('rnsit_ticket_counter_v1', String(val));
    } catch {}
    setTicketNotice(`Terminal starting ticket set to #${val}! (Local override only)`);
    setTimeout(() => setTicketNotice(null), 3500);
  };

  // One-click restore ticket counter back to default #1
  const handleResetTicketTo1 = async () => {
    soundFX.playChime();
    setServerTicket(1);
    setNewTicketInput('1');
    try {
      localStorage.setItem('rnsit_ticket_counter_v1', '1');
    } catch {}
    try {
      const adminToken = getActiveAdminToken();

      // Refresh active timeouts in parallel so expired/revoked bans clear immediately in UI
      fetchActiveTimeoutsFromServer(adminToken).then((list) => {
        if (Array.isArray(list)) {
          const now = Date.now();
          setActiveTimeouts(list.filter((t) => t.active && new Date(t.expiresAt).getTime() > now));
        }
      }).catch(() => {});
      await fetch('/api/ticket/set', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          ticketNumber: 1,
          adminPasscode: adminToken,
        }),
      });
    } catch {}
    setTicketNotice('✓ Restored ticket counter back to normal (#1) cleanly!');
    setTimeout(() => setTicketNotice(null), 3500);
  };

  // Feature suggestions loader
  const fetchSuggestions = () => {
    setIsLoadingSuggestions(true);
    fetch('/api/suggestions')
      .then((res) => res.json())
      .then((data) => {
        if (data.suggestions && Array.isArray(data.suggestions)) {
          setSuggestions((prev) => {
            const combined = [...data.suggestions, ...prev];
            const deduped = Array.from(new Map(combined.map((s) => [s.id, s])).values());
            try {
              localStorage.setItem('rnsit_feature_suggestions', JSON.stringify(deduped));
            } catch {}
            return deduped;
          });
        }
      })
      .catch((err) => console.warn('Failed to fetch suggestions:', err))
      .finally(() => setIsLoadingSuggestions(false));
  };

  const handleDeleteSuggestion = (id: string) => {
    soundFX.playPop();
    const updated = suggestions.filter((s) => s.id !== id);
    setSuggestions(updated);
    try {
      localStorage.setItem('rnsit_feature_suggestions', JSON.stringify(updated));
    } catch {}

    fetch('/api/suggestions/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem('rnsit_feature_suggestions');
      if (raw) setSuggestions(JSON.parse(raw));
    } catch {}
    fetchSuggestions();
  }, [activeTab]);

  // Poll direct server status on load
  useEffect(() => {
    fetch('/api/instagram/status')
      .then((res) => res.json())
      .then((data) => {
        if (data.online) {
          setDirectStatus(data);
          if (data.username) setDirectUsername(data.username);
        }
      })
      .catch(() => setDirectStatus(null));
  }, [activeTab]);

  const handleSaveDirectCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directPassword.trim()) {
      alert('Please enter your Instagram password to connect.');
      return;
    }
    setIsSavingDirect(true);
    setDirectTestResult('⏳ Saving credentials & verifying...');
    soundFX.playPop();

    try {
      const adminToken = getActiveAdminToken();

      // Refresh active timeouts in parallel so expired/revoked bans clear immediately in UI
      fetchActiveTimeoutsFromServer(adminToken).then((list) => {
        if (Array.isArray(list)) {
          const now = Date.now();
          setActiveTimeouts(list.filter((t) => t.active && new Date(t.expiresAt).getTime() > now));
        }
      }).catch(() => {});
      const res = await fetch('/api/instagram/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          username: directUsername,
          password: directPassword,
          adminPasscode: adminToken,
        }),
      });
      const data = await res.json();
      if (data.success) {
        soundFX.playChime();
        setDirectTestResult('✅ Credentials saved in .env! Testing login...');
        const testRes = await fetch('/api/instagram/test-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ adminPasscode: adminToken }),
        });
        const testData = await testRes.json();
        if (testData.authenticated) {
          setDirectTestResult(`🎉 Connected as @${testData.username}! Live auto-posting active.`);
        } else {
          setDirectTestResult(`⚠️ Saved, but Instagram returned: ${testData.error || 'Authentication error'}`);
        }
      } else {
        setDirectTestResult(`❌ Failed: ${data.error}`);
      }
    } catch {
      setDirectTestResult('❌ Could not connect to local server on port 5001.');
    } finally {
      setIsSavingDirect(false);
    }
  };

  const handleTestDirectLogin = async () => {
    soundFX.playPop();
    setDirectTestResult('⏳ Checking @' + directUsername.replace('@', '') + ' on Instagram...');
    try {
      const res = await fetch('/api/instagram/test-login', { method: 'POST' });
      const data = await res.json();
      if (data.authenticated) {
        soundFX.playChime();
        setDirectTestResult(`✅ Verified @${data.username} (${data.fullName || 'Active'})!`);
      } else if (data.configured === false) {
        setDirectTestResult('⚠️ Please enter and save your password first.');
      } else {
        setDirectTestResult(`❌ Error: ${data.error || 'Login failed'}`);
      }
    } catch {
      setDirectTestResult('❌ Local auto-poster microservice offline.');
    }
  };

  const handleSendTestWebhook = async () => {
    const pool = parseWebhookPool(webhookUrl);
    if (pool.length === 0) {
      alert('Please enter at least one Webhook URL.');
      return;
    }
    soundFX.playPop();
    setTestWebhookStatus(`⏳ Testing ${pool.length} pool webhook(s)...`);

    const results: string[] = [];
    const samplePayload = {
      event: 'TEST_CAMPUS_CONFESSION',
      confessionId: `test-${Date.now()}`,
      ticketNumber: 1,
      content: 'This is a test confession to verify your @rnsit.confessions webhook pipeline.',
      targetBranch: 'CSE',
      branchName: 'Computer Science & Engineering',
      instagramHandle: settings.instagramHandle,
      submittedAt: new Date().toISOString(),
      formattedPostCaption: `🚨 TEST DROP #1 on ${settings.instagramHandle}!\n\n"This is a test confession to verify your @rnsit.confessions webhook pipeline."\n\n🎯 Target: CSE (All Years)\n💬 Drop your reaction below!\n\n#CSE #CollegeConfessions #CampusTea`,
      postType: 'FEED_POST',
      aspectRatio: '4:5',
      imageUrl: `/api/receipts/test-sample.jpg`,
      image_url: `/api/receipts/test-sample.jpg`,
      photoUrl: `/api/receipts/test-sample.jpg`,
      postImageSvgUri: `/api/receipts/test-sample.jpg`,
    };

    for (let i = 0; i < pool.length; i++) {
      const hookUrl = pool[i];
      try {
        const res = await fetch(hookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(samplePayload),
        });
        if (res.ok) {
          results.push(`#${i + 1}: ✅ ${res.status}`);
        } else {
          results.push(`#${i + 1}: ⚠️ ${res.status}`);
        }
      } catch {
        results.push(`#${i + 1}: ❌ Err`);
      }
    }

    soundFX.playChime();
    setTestWebhookStatus(results.join(' | '));
    setTimeout(() => setTestWebhookStatus(null), 6000);
  };

  // Toggle Queued for Instagram Story
  const handleToggleQueue = (id: string) => {
    soundFX.playPop();
    const updated = confessions.map((c) =>
      c.id === id ? { ...c, isQueuedForInsta: !c.isQueuedForInsta } : c
    );
    onUpdateConfessions(updated);
  };

  // Toggle Posted to Instagram
  const handleTogglePosted = (id: string) => {
    soundFX.playChime();
    const updated = confessions.map((c) =>
      c.id === id ? { ...c, isPostedToInsta: !c.isPostedToInsta } : c
    );
    onUpdateConfessions(updated);
  };

  // Delete single confession
  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to permanently delete this confession?')) {
      soundFX.playPop();
      const updated = confessions.filter((c) => c.id !== id);
      onUpdateConfessions(updated);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      await deleteConfessionOnServer(id, settings.adminPasscode);
    }
  };

  // Multi-Select Operations
  const toggleSelect = (id: string) => {
    soundFX.playPop();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    soundFX.playPop();
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((c) => c.id)));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;
    if (confirm(`Permanently delete ${selectedIds.size} selected confession(s)?`)) {
      soundFX.playPop();
      const idsToDelete = Array.from(selectedIds);
      const updated = confessions.filter((c) => !selectedIds.has(c.id));
      onUpdateConfessions(updated);
      setSelectedIds(new Set());

      // Dual Storage: Remove from central server database too
      for (const id of idsToDelete) {
        deleteConfessionOnServer(id, settings.adminPasscode);
      }
    }
  };

  const handleBulkMarkPosted = () => {
    if (selectedIds.size === 0) return;
    soundFX.playChime();
    const updated = confessions.map((c) =>
      selectedIds.has(c.id) ? { ...c, isPostedToInsta: true, isQueuedForInsta: false } : c
    );
    onUpdateConfessions(updated);
    setSelectedIds(new Set());
  };

  const handleBulkQueue = () => {
    if (selectedIds.size === 0) return;
    soundFX.playChime();
    const updated = confessions.map((c) =>
      selectedIds.has(c.id) ? { ...c, isQueuedForInsta: true } : c
    );
    onUpdateConfessions(updated);
    setSelectedIds(new Set());
  };

  // Bulk Auto-Post Selected Confessions directly to Instagram
  const handleBulkDispatchToInstagram = async () => {
    if (selectedIds.size === 0 || isBulkPosting) return;
    const targetConfessions = confessions.filter((c) => selectedIds.has(c.id));
    if (targetConfessions.length === 0) return;

    if (
      !confirm(
        `🚀 Auto-post all ${targetConfessions.length} selected confessions directly to @${settings.instagramHandle.replace('@', '')} Feed?`
      )
    ) {
      return;
    }

    setIsBulkPosting(true);
    soundFX.playPop();

    let postedCount = 0;
    const updatedMap = new Map<string, Partial<Confession>>();

    for (let i = 0; i < targetConfessions.length; i++) {
      const c = targetConfessions[i];
      setBulkPostProgress(`Posting ${i + 1}/${targetConfessions.length}...`);
      try {
        const res = await dispatchToInstagram(c, settings);
        if (res.success) {
          postedCount++;
          updatedMap.set(c.id, {
            isPostedToInsta: true,
            isQueuedForInsta: false,
            instagramPostStatus: 'posted',
            instagramPostId: res.postId,
            ticketNumber: res.ticketNumber || c.ticketNumber,
          });
        }
      } catch (err) {
        console.warn(`[Bulk AutoPost] Failed confession #${c.ticketNumber}:`, err);
      }
    }

    const updated = confessions.map((c) => {
      const patch = updatedMap.get(c.id);
      return patch ? { ...c, ...patch } : c;
    });

    onUpdateConfessions(updated);
    setSelectedIds(new Set());
    setIsBulkPosting(false);
    setBulkPostProgress(null);
    soundFX.playChime();
    alert(`🎉 Successfully auto-posted ${postedCount} of ${targetConfessions.length} confessions to @${settings.instagramHandle.replace('@', '')} Feed!`);
  };

  // Creator Sign-Off: One-Click Auto-Post All Clean Queued Confessions (Excludes Sussy holds!)
  const handleAutoPostAllQueued = async () => {
    const queuedList = confessions.filter(
      (c) => c.isQueuedForInsta && !c.isPostedToInsta && c.curationDecision !== 'HOLD_FOR_APPROVAL'
    );
    const heldSussyCount = confessions.filter(
      (c) => !c.isPostedToInsta && c.curationDecision === 'HOLD_FOR_APPROVAL'
    ).length;
    if (queuedList.length === 0 || isBulkPosting) {
      alert(
        heldSussyCount > 0
          ? `No non-sussy queued drops left. ${heldSussyCount} sussy drop(s) require manual review in the "Sussy" filter.`
          : 'No confessions are currently queued for sign-off.'
      );
      return;
    }

    if (
      !confirm(
        `⚡ Post ${queuedList.length} clean queued confessions to @${settings.instagramHandle.replace('@', '')} Feed?${
          heldSussyCount > 0 ? `\n\n(Note: ${heldSussyCount} held "sussy" confession(s) stay paused until you approve them individually.)` : ''
        }`
      )
    ) {
      return;
    }

    setIsBulkPosting(true);
    soundFX.playPop();

    let postedCount = 0;
    const updatedMap = new Map<string, Partial<Confession>>();

    for (let i = 0; i < queuedList.length; i++) {
      const c = queuedList[i];
      setBulkPostProgress(`Posting ${i + 1}/${queuedList.length}...`);
      try {
        const res = await dispatchToInstagram(c, settings);
        if (res.success) {
          postedCount++;
          updatedMap.set(c.id, {
            isPostedToInsta: true,
            isQueuedForInsta: false,
            instagramPostStatus: 'posted',
            instagramPostId: res.postId,
            ticketNumber: res.ticketNumber || c.ticketNumber,
          });
        }
      } catch (err) {
        console.warn(`[Auto-Post Queued] Failed confession #${c.ticketNumber}:`, err);
      }
    }

    const updated = confessions.map((c) => {
      const patch = updatedMap.get(c.id);
      return patch ? { ...c, ...patch } : c;
    });

    onUpdateConfessions(updated);
    setIsBulkPosting(false);
    setBulkPostProgress(null);
    soundFX.playChime();
    alert(`🎉 Creator Sign-Off complete! Auto-posted ${postedCount} of ${queuedList.length} confessions to @${settings.instagramHandle.replace('@', '')} Feed!`);
  };

  // Direct Curation Mode Switcher: Immediately persists settings & updates gatekeeper
  const handleSelectCurationMode = (mode: CurationMode) => {
    setCurationMode(mode);
    soundFX.playPop();
    const shouldAuto = mode !== 'require_approval';
    setAutoPost(shouldAuto);
    const updated = {
      ...settings,
      instagramWebhookUrl: webhookUrl.trim(),
      autoPostToInstagram: shouldAuto,
      curationMode: mode,
      minCharacterLength,
      bannedWords,
      enableAutoCounsel: autoCounsel,
      autoRedactPII: autoRedact,
    };
    if (onUpdateSettings) {
      onUpdateSettings(updated);
    }
    setSavedSettingsNotice(true);
    setTimeout(() => setSavedSettingsNotice(false), 2500);
  };

  const handleToggleAutoCounsel = (checked: boolean) => {
    setAutoCounsel(checked);
    soundFX.playPop();
    if (onUpdateSettings) {
      onUpdateSettings({
        ...settings,
        instagramWebhookUrl: webhookUrl.trim(),
        autoPostToInstagram: autoPost,
        curationMode,
        minCharacterLength,
        bannedWords,
        enableAutoCounsel: checked,
        autoRedactPII: autoRedact,
      });
    }
    setSavedSettingsNotice(true);
    setTimeout(() => setSavedSettingsNotice(false), 2500);
  };

  const handleToggleAutoRedact = (checked: boolean) => {
    setAutoRedact(checked);
    soundFX.playPop();
    if (onUpdateSettings) {
      onUpdateSettings({
        ...settings,
        instagramWebhookUrl: webhookUrl.trim(),
        autoPostToInstagram: autoPost,
        curationMode,
        minCharacterLength,
        bannedWords,
        enableAutoCounsel: autoCounsel,
        autoRedactPII: checked,
      });
    }
    setSavedSettingsNotice(true);
    setTimeout(() => setSavedSettingsNotice(false), 2500);
  };

  // Inline Confession Editing
  const handleOpenEdit = (c: Confession) => {
    soundFX.playPop();
    setEditingConfession(c);
    setEditContent(c.content);
    setEditAlias(c.alias);
    setEditBranch(c.targetBranch);
    setEditTicket(c.ticketNumber || 1);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConfession) return;
    if (!editContent.trim()) {
      alert('Confession content cannot be empty.');
      return;
    }
    soundFX.playChime();
    const updatedConfession: Confession = {
      ...editingConfession,
      content: editContent.trim(),
      alias: editAlias.trim() || 'Anonymous Soul',
      targetBranch: editBranch,
      ticketNumber: editTicket,
    };
    const updated = confessions.map((c) =>
      c.id === editingConfession.id ? updatedConfession : c
    );
    onUpdateConfessions(updated);
    setEditingConfession(null);

    // Dual Storage: Sync edit to central database
    saveConfessionToServer(updatedConfession).catch(() => {});
  };

  // Open Poster Intelligence Dossier Modal
  const handleOpenDossier = (c: Confession) => {
    soundFX.playPop();
    setSelectedDossierConfession(c);
    setDossierNameInput(c.deviceTag?.taggedName || '');
    setDossierNotesInput(c.deviceTag?.notes || '');
    setDossierStatusInput(c.deviceTag?.status || 'normal');
    setTagSaveSuccess(false);
  };

  // Save Identity Tag for a device
  const handleSaveDossierTag = async () => {
    if (!selectedDossierConfession) return;
    setIsSavingTag(true);
    soundFX.playChime();

    const fp = selectedDossierConfession.posterIntelligence?.fingerprint || selectedDossierConfession.deviceFingerprint || '';
    const token = selectedDossierConfession.posterIntelligence?.deviceToken || '';

    const newTag: DeviceTag = {
      fingerprint: fp,
      deviceToken: token,
      taggedName: dossierNameInput.trim(),
      notes: dossierNotesInput.trim(),
      status: dossierStatusInput,
      updatedAt: new Date().toISOString(),
    };

    const success = await saveDeviceTagOnServer(newTag, settings.adminPasscode);
    setIsSavingTag(false);

    if (success) {
      setTagSaveSuccess(true);
      const updated = confessions.map((c) => {
        const matchesFp = fp && (c.deviceFingerprint === fp || c.posterIntelligence?.fingerprint === fp);
        const matchesToken = token && c.posterIntelligence?.deviceToken === token;
        if (matchesFp || matchesToken) {
          return { ...c, deviceTag: newTag };
        }
        return c;
      });
      onUpdateConfessions(updated);
      setSelectedDossierConfession((prev) => (prev ? { ...prev, deviceTag: newTag } : null));
      setTimeout(() => setTagSaveSuccess(false), 3000);
    } else {
      alert('Failed to save device tag to server.');
    }
  };

  // Open Quick Timeout Modal for a suspect device
  const handleOpenTimeoutModal = (c: Confession) => {
    soundFX.playPop();
    setTimeoutModalConfession(c);
    setTimeoutDuration(60);
    setTimeoutMode('hard');
    setTimeoutReason(
      c.safety?.piiRedactedCount && c.safety.piiRedactedCount > 0
        ? 'Targeting specific students / harassment'
        : 'Campus Conduct Cooldown'
    );
  };

  // Apply Hardware Timeout / Shadowban on Server & Local State
  const handleApplyTimeout = async () => {
    if (!timeoutModalConfession) return;
    setIsApplyingTimeout(true);
    soundFX.playChime();

    const targetFp =
      timeoutModalConfession.posterIntelligence?.fingerprint ||
      timeoutModalConfession.deviceFingerprint ||
      '';
    const targetToken = timeoutModalConfession.posterIntelligence?.deviceToken || '';
    const targetIp = timeoutModalConfession.posterIntelligence?.ip || '';
    const targetModel = resolveDisplayDeviceModel(timeoutModalConfession, confessions) || 'Student Device';
    const targetName = timeoutModalConfession.deviceTag?.taggedName || timeoutModalConfession.alias || '';

    const adminToken = getActiveAdminToken();
    const res = await applyDeviceTimeoutOnServer(
      {
        fingerprint: targetFp,
        deviceToken: targetToken,
        ip: targetIp,
        taggedName: targetName,
        deviceModel: targetModel,
        durationMinutes: timeoutDuration,
        reason: timeoutReason,
        mode: timeoutMode,
      },
      adminToken
    );

    setIsApplyingTimeout(false);

    if (res.success && res.timeout) {
      const newTimeout = res.timeout;
      setActiveTimeouts((prev) => [newTimeout, ...prev.filter((t) => t.id !== newTimeout.id)]);

      // Enrich matching confessions strictly for the exact device (never by shared campus IP alone)
      const updated = confessions.map((item) => {
        const itemToken = item.posterIntelligence?.deviceToken || '';
        const itemFp = item.posterIntelligence?.fingerprint || item.deviceFingerprint || '';
        const itemIp = item.posterIntelligence?.ip || '';
        const isExactMatch =
          targetToken && itemToken
            ? itemToken === targetToken
            : Boolean(
                targetFp &&
                targetFp !== 'fp_unknown' &&
                itemFp === targetFp &&
                (!targetIp || !itemIp || itemIp === targetIp)
              );

        if (isExactMatch) {
          return {
            ...item,
            deviceTimeout: newTimeout,
            isShadowbanned: newTimeout.mode === 'shadow',
          };
        }
        return item;
      });

      onUpdateConfessions(updated);
      setTimeoutModalConfession(null);

      // If dossier is currently open for this confession, update it
      if (selectedDossierConfession) {
        setSelectedDossierConfession((prev) => (prev ? { ...prev, deviceTimeout: newTimeout } : null));
      }
    } else {
      alert(`Failed to apply timeout: ${res.error || 'Server error'}`);
    }
  };

  // Revoke Timeout / Unban Device
  const handleRevokeTimeout = async (params: {
    timeoutId?: string;
    fingerprint?: string;
    deviceToken?: string;
    ip?: string;
  }) => {
    soundFX.playPop();
    const key = params.timeoutId || params.fingerprint || params.deviceToken || params.ip || 'target';
    setTimeoutRevokingId(key);
    const adminToken = getActiveAdminToken();
    const success = await revokeDeviceTimeoutOnServer(params, adminToken);
    setTimeoutRevokingId(null);

    if (success) {
      setActiveTimeouts((prev) =>
        prev.filter((t) => {
          if (params.timeoutId && t.id === params.timeoutId) return false;
          if (params.deviceToken && t.deviceToken) return t.deviceToken !== params.deviceToken;
          if (
            params.fingerprint &&
            params.fingerprint !== 'fp_unknown' &&
            t.fingerprint === params.fingerprint &&
            (!params.ip || !t.ip || t.ip === params.ip)
          ) {
            return false;
          }
          return true;
        })
      );

      // Remove deviceTimeout strictly from matching confessions in active list
      const updated = confessions.map((item) => {
        const itemToken = item.posterIntelligence?.deviceToken || '';
        const itemFp = item.posterIntelligence?.fingerprint || item.deviceFingerprint || '';
        const itemIp = item.posterIntelligence?.ip || '';
        const matchesId = Boolean(params.timeoutId && item.deviceTimeout?.id === params.timeoutId);
        const matchesDevice =
          params.deviceToken && itemToken
            ? itemToken === params.deviceToken
            : Boolean(
                params.fingerprint &&
                params.fingerprint !== 'fp_unknown' &&
                itemFp === params.fingerprint &&
                (!params.ip || !itemIp || itemIp === params.ip)
              );

        if (matchesId || matchesDevice) {
          const cCopy = { ...item };
          delete cCopy.deviceTimeout;
          cCopy.isShadowbanned = false;
          return cCopy;
        }
        return item;
      });

      onUpdateConfessions(updated);

      if (selectedDossierConfession) {
        setSelectedDossierConfession((prev) => {
          if (!prev) return null;
          const cCopy = { ...prev };
          delete cCopy.deviceTimeout;
          cCopy.isShadowbanned = false;
          return cCopy;
        });
      }
    } else {
      alert('Failed to revoke timeout from server.');
    }
  };

  const handleRevokeAllTimeouts = async () => {
    if (!confirm(`🕊️ Unban all ${activeTimeouts.length} active timed-out / shadowbanned device(s)?`)) return;
    soundFX.playPop();
    setTimeoutRevokingId('ALL');
    const adminToken = getActiveAdminToken();
    const res = await revokeAllDeviceTimeoutsOnServer(adminToken);
    setTimeoutRevokingId(null);
    if (res.success) {
      soundFX.playChime();
      setActiveTimeouts([]);
      const updated = confessions.map((item) => {
        if (!item.deviceTimeout && !item.isShadowbanned) return item;
        const cCopy = { ...item };
        delete cCopy.deviceTimeout;
        cCopy.isShadowbanned = false;
        return cCopy;
      });
      onUpdateConfessions(updated);
      if (selectedDossierConfession) {
        setSelectedDossierConfession((prev) => {
          if (!prev) return null;
          const cCopy = { ...prev };
          delete cCopy.deviceTimeout;
          cCopy.isShadowbanned = false;
          return cCopy;
        });
      }
    } else {
      alert('Failed to unban all devices from server.');
    }
  };

  // Live Server & Local Cache Dual-Storage Sync
  const handleRefreshLiveConfessions = async (showFx = true) => {
    setIsSyncingLive(true);
    if (showFx) soundFX.playPop();
    try {
      const adminToken = getActiveAdminToken();

      // Refresh active timeouts in parallel so expired/revoked bans clear immediately in UI
      fetchActiveTimeoutsFromServer(adminToken).then((list) => {
        if (Array.isArray(list)) {
          const now = Date.now();
          setActiveTimeouts(list.filter((t) => t.active && new Date(t.expiresAt).getTime() > now));
        }
      }).catch(() => {});

      // 1. Authoritative direct fetch from central server database
      try {
        const getRes = await fetch(`/api/confessions?adminToken=${encodeURIComponent(adminToken)}`, {
          headers: {
            'x-admin-token': adminToken,
            'authorization': `Bearer ${adminToken}`,
          },
        });
        if (getRes.ok) {
          const getData = await getRes.json();
          if (getData.success && Array.isArray(getData.confessions) && getData.confessions.length > 0) {
            // Non-destructive 2-way merge: Preserve any local confessions not yet synced
            const localList = getSavedConfessions();
            const map = new Map<string, Confession>();
            for (const c of getData.confessions) {
              if (c && c.id) {
                // If the server response was unauthenticated (isAdmin === false), preserve local telemetry if present
                if (!getData.isAdmin) {
                  const existing = localList.find((l) => l.id === c.id);
                  if (existing?.posterIntelligence) {
                    c.posterIntelligence = existing.posterIntelligence;
                    c.deviceFingerprint = existing.deviceFingerprint;
                  }
                }
                map.set(c.id, c);
              }
            }
            for (const c of localList) {
              if (c && c.id && !map.has(c.id)) {
                map.set(c.id, c);
              }
            }
            const combined = Array.from(map.values()).sort((a, b) => {
              const timeA = new Date(a.createdAt || 0).getTime();
              const timeB = new Date(b.createdAt || 0).getTime();
              return timeB - timeA;
            });
            onUpdateConfessions(combined);
            saveConfessions(combined);
            setLastSyncTime(new Date());
            if (showFx) soundFX.playChime();
            return;
          }
        }
      } catch (directErr) {
        console.warn('[AdminDashboard] Direct /api/confessions fetch failed, attempting sync fallback:', directErr);
      }

      // 2. Fallback to dual-storage sync
      const res = await syncConfessionsDualStorage(adminToken);
      if (res && res.confessions && res.confessions.length > 0) {
        onUpdateConfessions(res.confessions);
        setLastSyncTime(new Date());
        if (showFx) soundFX.playChime();
      }
    } catch (e) {
      console.warn('[AdminDashboard] Dual-storage sync failed:', e);
    } finally {
      setIsSyncingLive(false);
    }
  };

  useEffect(() => {
    handleRefreshLiveConfessions(false);
    const poll = setInterval(() => handleRefreshLiveConfessions(false), 20000);
    return () => clearInterval(poll);
  }, [settings.adminPasscode]);

  // Export JSON backup
  const handleExportJSON = () => {
    soundFX.playChime();
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(confessions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `confessions-backup-${Date.now()}.json`);
    downloadAnchor.click();
  };

  // Export CSV with full poster intelligence forensics
  const handleExportCSV = () => {
    soundFX.playChime();
    const headers = [
      'Ticket Number',
      'Branch',
      'Alias',
      'Content',
      'Original Content',
      'Created At',
      'Spice Level',
      'Mood',
      'FAHHHH',
      'Cooked',
      'Downbad',
      'IP Address',
      'Device Model',
      'Operating System',
      'Browser',
      'Instagram App',
      'Screen Resolution',
      'GPU Renderer',
      'SIM / Network Carrier',
      'ISP / Carrier',
      'Drafting Time (s)',
      'Was Pasted',
      'Device Fingerprint',
      'Device Token',
      'Tagged Identity',
      'Admin Notes',
      'Posted To Instagram',
    ];
    const rows = confessions.map((c) => [
      c.ticketNumber || '',
      c.targetBranch,
      `"${(c.alias || '').replace(/"/g, '""')}"`,
      `"${c.content.replace(/"/g, '""')}"`,
      `"${(c.originalContent || '').replace(/"/g, '""')}"`,
      c.createdAt,
      c.mood?.spiceLevel || 0,
      c.mood?.label || '',
      c.reactions?.fahhhh || 0,
      c.reactions?.cooked || 0,
      c.reactions?.downbad || 0,
      `"${c.posterIntelligence?.ip || ''}"`,
      `"${(c.posterIntelligence?.deviceModel || '').replace(/"/g, '""')}"`,
      `"${(c.posterIntelligence?.os || '').replace(/"/g, '""')}"`,
      `"${(c.posterIntelligence?.browser || '').replace(/"/g, '""')}"`,
      c.posterIntelligence?.isInstagramBrowser ? 'YES' : 'NO',
      `"${c.posterIntelligence?.screenResolution || ''}"`,
      `"${(c.posterIntelligence?.gpuRenderer || '').replace(/"/g, '""')}"`,
      `"${(resolveDisplaySimCarrier(c.posterIntelligence)?.label || c.posterIntelligence?.simCarrier || '').replace(/"/g, '""')}"`,
      `"${(c.posterIntelligence?.isp || '').replace(/"/g, '""')}"`,
      c.posterIntelligence?.timeSpentDraftingSec || '',
      c.posterIntelligence?.wasPasted ? 'YES' : 'NO',
      c.deviceFingerprint || c.posterIntelligence?.fingerprint || '',
      c.posterIntelligence?.deviceToken || '',
      `"${(c.deviceTag?.taggedName || '').replace(/"/g, '""')}"`,
      `"${(c.deviceTag?.notes || '').replace(/"/g, '""')}"`,
      c.isPostedToInsta ? 'YES' : 'NO',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', url);
    downloadAnchor.setAttribute('download', `confessions-forensics-export-${Date.now()}.csv`);
    downloadAnchor.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = (text: string, id: string) => {
    soundFX.playPop();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadStorySvg = (c: Confession) => {
    soundFX.playChime();
    const svgUri = generateStoryCardSvg(c, settings.instagramHandle);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', svgUri);
    downloadAnchor.setAttribute('download', `story-${c.targetBranch || 'campus'}-${c.id}.svg`);
    downloadAnchor.click();
  };

  const handlePostNowToInstagram = async (c: Confession) => {
    soundFX.playPop();
    setDispatchingId(c.id);
    try {
      const res = await dispatchToInstagram(c, settings);
      if (res.success) {
        soundFX.playChime();
        let approvedConfession: Confession | null = null;
        const updated = confessions.map((item) => {
          if (item.id !== c.id) return item;
          approvedConfession = {
            ...item,
            curationDecision: 'AUTO_POST' as const,
            isPostedToInsta: true,
            isQueuedForInsta: false,
            instagramPostStatus: 'posted' as const,
            instagramPostId: res.postId,
            ticketNumber: res.ticketNumber || item.ticketNumber,
          };
          return approvedConfession;
        });
        onUpdateConfessions(updated);
        if (approvedConfession) {
          saveConfessionToServer(approvedConfession).catch(() => { });
        }
        alert(
          `🎉 Successfully approved & published #${res.ticketNumber || c.ticketNumber || 1} to @${settings.instagramHandle.replace('@', '')} Feed!`
        );
      } else {
        alert(`Dispatch notice: ${res.message}`);
      }
    } catch {
      alert('Failed to dispatch confession.');
    } finally {
      setDispatchingId(null);
    }
  };

  const handleAddBannedWord = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const word = newBannedWord.trim().toLowerCase();
    if (!word) return;
    if (bannedWords.includes(word)) {
      setNewBannedWord('');
      return;
    }
    const updated = [...bannedWords, word];
    setBannedWords(updated);
    setNewBannedWord('');
    soundFX.playPop();
    if (onUpdateSettings) {
      onUpdateSettings({
        ...settings,
        instagramWebhookUrl: webhookUrl.trim(),
        autoPostToInstagram: autoPost,
        curationMode,
        minCharacterLength,
        bannedWords: updated,
        enableAutoCounsel: autoCounsel,
        autoRedactPII: autoRedact,
      });
    }
  };

  const handleRemoveBannedWord = (wordToRemove: string) => {
    soundFX.playPop();
    const updated = bannedWords.filter((w) => w !== wordToRemove);
    setBannedWords(updated);
    if (onUpdateSettings) {
      onUpdateSettings({
        ...settings,
        instagramWebhookUrl: webhookUrl.trim(),
        autoPostToInstagram: autoPost,
        curationMode,
        minCharacterLength,
        bannedWords: updated,
        enableAutoCounsel: autoCounsel,
        autoRedactPII: autoRedact,
      });
    }
  };

  const handleSaveAutomation = (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.playChime();
    if (onUpdateSettings) {
      onUpdateSettings({
        ...settings,
        instagramWebhookUrl: webhookUrl.trim(),
        autoPostToInstagram: autoPost,
        curationMode,
        minCharacterLength,
        bannedWords,
        enableAutoCounsel: autoCounsel,
        autoRedactPII: autoRedact,
      });
    }
    setSavedSettingsNotice(true);
    setTimeout(() => setSavedSettingsNotice(false), 2500);
  };

  // Metrics
  const total = confessions.length;
  const sussyPendingCount = confessions.filter(
    (c) => !c.isPostedToInsta && c.curationDecision === 'HOLD_FOR_APPROVAL'
  ).length;
  const queuedCount = confessions.filter((c) => c.isQueuedForInsta).length;
  const postedCount = confessions.filter((c) => c.isPostedToInsta).length;
  const totalFahhhh = confessions.reduce((acc, c) => acc + (c.reactions?.fahhhh || 0), 0);

  // Frequency map for device fingerprints (excluding generic/unknown tokens)
  const deviceCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of confessions) {
      if (c.deviceFingerprint && c.deviceFingerprint !== 'fp_unknown' && c.deviceFingerprint.length > 5) {
        map.set(c.deviceFingerprint, (map.get(c.deviceFingerprint) || 0) + 1);
      }
    }
    return map;
  }, [confessions]);

  // Suspect Correlation & Pinpointing Radar
  const { suspectCorrelatedConfessions, suspectMatchScore, suspectConfidenceText } = useMemo(() => {
    if (!selectedDossierConfession) {
      return { suspectCorrelatedConfessions: [], suspectMatchScore: 0, suspectConfidenceText: '' };
    }

    const targetFp =
      selectedDossierConfession.posterIntelligence?.fingerprint ||
      selectedDossierConfession.deviceFingerprint ||
      '';
    const targetToken = selectedDossierConfession.posterIntelligence?.deviceToken || '';
    const targetIp = selectedDossierConfession.posterIntelligence?.ip || '';
    const targetRes = selectedDossierConfession.posterIntelligence?.screenResolution || '';
    const targetGpu = selectedDossierConfession.posterIntelligence?.gpuRenderer || '';
    const targetAudio = selectedDossierConfession.posterIntelligence?.audioFingerprint || '';

    let bestScore = 0;
    let confidenceText = 'Searching Radar...';

    const correlated = confessions.filter((other) => {
      const otherPi = other.posterIntelligence;
      const otherFp = otherPi?.fingerprint || other.deviceFingerprint || '';
      const otherToken = otherPi?.deviceToken || '';
      const otherIp = otherPi?.ip || '';
      const otherRes = otherPi?.screenResolution || '';
      const otherGpu = otherPi?.gpuRenderer || '';
      const otherAudio = otherPi?.audioFingerprint || '';

      // 1. Check Exact Hardware Token Match
      if (targetToken && otherToken && targetToken === otherToken) {
        if (bestScore < 99) {
          bestScore = 99;
          confidenceText = '99% Confirmed Exact Hardware Token Match';
        }
        return true;
      }

      // 2. Check Hardware Fingerprint Hash Match
      if (targetFp && otherFp && targetFp !== 'fp_unknown' && targetFp === otherFp) {
        if (bestScore < 95) {
          bestScore = 95;
          confidenceText = '95% Cryptographic Browser Fingerprint Match';
        }
        return true;
      }

      // 3. Check Audio DSP Hardware Signature Match
      if (targetAudio && otherAudio && targetAudio !== 'audio_fallback' && targetAudio === otherAudio && targetIp && targetIp === otherIp) {
        if (bestScore < 90) {
          bestScore = 90;
          confidenceText = '90% Audio DSP Signature + Network Match';
        }
        return true;
      }

      // 4. Check Network IP + Display Geometry + GPU Renderer Match
      if (targetIp && otherIp && targetIp !== '127.0.0.1' && targetIp === otherIp) {
        if (targetRes && otherRes && targetRes === otherRes && targetGpu && otherGpu && targetGpu === otherGpu) {
          if (bestScore < 85) {
            bestScore = 85;
            confidenceText = '85% Network IP + Display & WebGL GPU Match';
          }
          return true;
        }
      }

      return false;
    });

    if (correlated.length <= 1) {
      if (targetToken) {
        bestScore = 99;
        confidenceText = '99% Verified Unique Hardware Device Token Registered';
      } else if (targetFp) {
        bestScore = 90;
        confidenceText = '90% Single Drop Tracked with Fingerprint Hash';
      } else {
        bestScore = 50;
        confidenceText = 'Legacy Post (Network IP correlation only)';
      }
    }

    return {
      suspectCorrelatedConfessions: correlated.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      suspectMatchScore: bestScore,
      suspectConfidenceText: confidenceText,
    };
  }, [selectedDossierConfession, confessions]);

  // Filtered & Sorted List
  const filtered = useMemo(() => {
    const list = confessions.filter((c) => {
      if (statusFilter === 'sussy' && !(c.curationDecision === 'HOLD_FOR_APPROVAL' && !c.isPostedToInsta)) return false;
      if (statusFilter === 'queued' && !c.isQueuedForInsta) return false;
      if (statusFilter === 'posted' && !c.isPostedToInsta) return false;
      if (statusFilter === 'unreviewed' && (c.isQueuedForInsta || c.isPostedToInsta)) return false;

      if (branchFilter !== 'ALL' && c.targetBranch !== branchFilter) return false;

      if (telemetryFilter === 'timed_out' && !c.deviceTimeout) return false;
      if (telemetryFilter === 'tor' && !(c.posterIntelligence?.isTor || (c.posterIntelligence?.ip && isTorIp(c.posterIntelligence.ip)))) return false;
      if (telemetryFilter === 'multi_drop' && !((c.posterIntelligence?.submissionCountFromDevice || (c.deviceFingerprint ? (deviceCounts.get(c.deviceFingerprint) || 1) : 1)) > 1)) return false;

      if (searchQ.trim()) {
        const q = searchQ.toLowerCase();
        const displayModel = resolveDisplayDeviceModel(c, confessions) || '';
        const carrierLabel = resolveDisplaySimCarrier(c.posterIntelligence)?.label || '';
        return (
          (c.content || '').toLowerCase().includes(q) ||
          (c.originalContent && c.originalContent.toLowerCase().includes(q)) ||
          (c.alias || 'Anonymous Soul').toLowerCase().includes(q) ||
          (c.targetBranch && c.targetBranch.toLowerCase().includes(q)) ||
          (c.ticketNumber && c.ticketNumber.toString().includes(q)) ||
          (c.deviceFingerprint && c.deviceFingerprint.toLowerCase().includes(q)) ||
          (c.posterIntelligence?.fingerprint && c.posterIntelligence.fingerprint.toLowerCase().includes(q)) ||
          (c.posterIntelligence?.deviceToken && c.posterIntelligence.deviceToken.toLowerCase().includes(q)) ||
          (c.posterIntelligence?.ip && c.posterIntelligence.ip.toLowerCase().includes(q)) ||
          (c.posterIntelligence?.isp && c.posterIntelligence.isp.toLowerCase().includes(q)) ||
          carrierLabel.toLowerCase().includes(q) ||
          displayModel.toLowerCase().includes(q) ||
          (c.deviceTag?.taggedName && c.deviceTag.taggedName.toLowerCase().includes(q)) ||
          (c.deviceTag?.notes && c.deviceTag.notes.toLowerCase().includes(q))
        );
      }
      return true;
    });

    // Sorting
    return list.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'spiciest') return (b.mood?.spiceLevel || 0) - (a.mood?.spiceLevel || 0);
      if (sortBy === 'reactions') return (b.reactions?.fahhhh || 0) - (a.reactions?.fahhhh || 0);
      if (sortBy === 'ticket_desc') return (b.ticketNumber || 0) - (a.ticketNumber || 0);
      if (sortBy === 'ticket_asc') return (a.ticketNumber || 0) - (b.ticketNumber || 0);
      return 0;
    });
  }, [confessions, statusFilter, branchFilter, telemetryFilter, searchQ, sortBy]);

  return (
    <div className="space-y-4 sm:space-y-6 max-w-5xl mx-auto pb-16 font-sans">
      {/* Top Comic HQ Masthead Banner */}
      <div
        className="relative overflow-hidden rounded-2xl border-4 border-black shadow-[6px_6px_0px_#000] bg-[#FFE600] comic-halftone-cyan text-black"
      >
        {/* Rainbow Prism Collector Accent Strip */}
        <div
          className="h-2 w-full border-b-2 border-black"
          style={{
            background: 'linear-gradient(90deg, #00E5FF, #FFE600, #FF1E6E, #A855F7, #00E5FF)',
          }}
        />
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-5">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl bg-black text-[#FFE600] border-2 border-black flex items-center justify-center shadow-[3px_3px_0px_#FF1E6E] -rotate-3 shrink-0">
              <KeyRound className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  className="text-xl sm:text-2xl font-black comic-font tracking-wider uppercase truncate text-black"
                  style={{ textShadow: '1.5px 1.5px 0px #00E5FF' }}
                >
                  RNSIT COMIX VAULT HQ
                </h2>
                <span className="text-[9px] sm:text-[10px] font-mono font-black bg-[#FF1E6E] text-white border-2 border-black px-2 py-0.5 rounded shadow-[2px_2px_0px_#000]">
                  ISSUE #HQ • ROOT
                </span>
              </div>
              <p className="text-[11px] sm:text-xs font-mono font-bold text-black/80 truncate sm:whitespace-normal">
                Command Deck for @{safeIgHandle} Comic Drops &amp; Security Radar
              </p>
            </div>
          </div>

          {/* Action & Status Buttons Grid */}
          <div className="grid grid-cols-2 xs:grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <div
              className="col-span-2 xs:col-span-2 sm:col-span-1 flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF4E4] border-2 border-black text-[11px] font-mono font-black text-black shadow-[2px_2px_0px_#000]"
              title="Dual-Storage active: Confessions persist in local browser cache and central database"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="truncate">DUAL-STORAGE</span>
              {lastSyncTime && (
                <span className="text-[10px] text-black/60 hidden md:inline">
                  • {lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              )}
            </div>

            <button
              onClick={() => handleRefreshLiveConfessions(true)}
              disabled={isSyncingLive}
              className="px-2.5 py-1.5 rounded-xl bg-white border-2 border-black text-black font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[38px] sm:min-h-0"
              title="Fetch latest confessions & device intelligence from server"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0099FF] ${isSyncingLive ? 'animate-spin' : ''}`} />
              <span>{isSyncingLive ? 'Syncing...' : 'Sync'}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="px-2.5 py-1.5 rounded-xl bg-[#A3E635] border-2 border-black text-black font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px] sm:min-h-0"
              title="Download CSV Spreadsheet for Google Sheets / Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-black" />
              <span>CSV</span>
            </button>

            <button
              onClick={handleExportJSON}
              className="hidden sm:flex px-2.5 py-1.5 rounded-xl bg-[#00E5FF] border-2 border-black text-black font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition items-center justify-center gap-1.5 cursor-pointer"
              title="Download Raw JSON Backup"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !doomPreviewOn;
                if (next) {
                  primeDoomAudioPlayback();
                }
                setDoomPreviewOn(next);
                setDoomPreviewActive(next);
                soundFX.playPop();
                if (next) {
                  onExitAdmin();
                }
              }}
              className={`px-2.5 py-1.5 rounded-xl border-2 border-black font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px] sm:min-h-0 ${
                doomPreviewOn ? 'bg-[#143D23] text-[#00FF66]' : 'bg-white text-black hover:bg-[#FAF4E4]'
              }`}
              title="Toggle Doomsday rusted UI preview strictly on this device"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{doomPreviewOn ? 'DOOM: ON' : 'DOOM'}</span>
            </button>

            <button
              onClick={onExitAdmin}
              className="col-span-2 xs:col-span-2 sm:col-span-1 px-3 py-1.5 rounded-xl bg-black text-[#FFE600] border-2 border-black font-black text-xs uppercase shadow-[2px_2px_0px_#00E5FF] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px] sm:min-h-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Public Deck</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Comic Issue Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar -mx-2 px-2 sm:mx-0 sm:px-0">
        <button
          onClick={() => {
            soundFX.playPop();
            setActiveTab('confessions');
          }}
          className={`px-3.5 sm:px-4 py-2 rounded-xl font-mono font-black text-xs uppercase border-2 sm:border-[2.5px] border-black transition cursor-pointer flex items-center gap-1.5 shrink-0 min-h-[40px] ${
            activeTab === 'confessions'
              ? 'bg-black text-[#FFE600] shadow-[3px_3px_0px_#00E5FF] -translate-y-0.5'
              : 'bg-[#FAF4E4] text-black hover:bg-white shadow-[2px_2px_0px_#000]'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>CONFESSIONS ({total})</span>
        </button>

        <button
          onClick={() => {
            soundFX.playPop();
            setActiveTab('timeouts');
          }}
          className={`px-3.5 sm:px-4 py-2 rounded-xl font-mono font-black text-xs uppercase border-2 sm:border-[2.5px] border-black transition cursor-pointer flex items-center gap-1.5 shrink-0 min-h-[40px] ${
            activeTab === 'timeouts'
              ? 'bg-[#FF1E6E] text-white shadow-[3px_3px_0px_#000] -translate-y-0.5'
              : 'bg-[#FAF4E4] text-black hover:bg-white shadow-[2px_2px_0px_#000]'
          }`}
        >
          <Timer className="w-3.5 h-3.5" />
          <span>TIMEOUTS ({activeTimeouts.length})</span>
        </button>

        <button
          onClick={() => {
            soundFX.playPop();
            setActiveTab('suggestions');
          }}
          className={`px-3.5 sm:px-4 py-2 rounded-xl font-mono font-black text-xs uppercase border-2 sm:border-[2.5px] border-black transition cursor-pointer flex items-center gap-1.5 shrink-0 min-h-[40px] ${
            activeTab === 'suggestions'
              ? 'bg-[#00E5FF] text-black shadow-[3px_3px_0px_#000] -translate-y-0.5'
              : 'bg-[#FAF4E4] text-black hover:bg-white shadow-[2px_2px_0px_#000]'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>IDEAS ({suggestions.length})</span>
        </button>

        <button
          onClick={() => {
            soundFX.playPop();
            setActiveTab('ticket_controller');
          }}
          className={`px-3.5 sm:px-4 py-2 rounded-xl font-mono font-black text-xs uppercase border-2 sm:border-[2.5px] border-black transition cursor-pointer flex items-center gap-1.5 shrink-0 min-h-[40px] ${
            activeTab === 'ticket_controller'
              ? 'bg-[#A3E635] text-black shadow-[3px_3px_0px_#000] -translate-y-0.5'
              : 'bg-[#FAF4E4] text-black hover:bg-white shadow-[2px_2px_0px_#000]'
          }`}
        >
          <Ticket className="w-3.5 h-3.5" />
          <span>TICKETS {serverTicket ? `(#${serverTicket})` : ''}</span>
        </button>

        <button
          onClick={() => {
            soundFX.playPop();
            setActiveTab('settings');
          }}
          className={`px-3.5 sm:px-4 py-2 rounded-xl font-mono font-black text-xs uppercase border-2 sm:border-[2.5px] border-black transition cursor-pointer flex items-center gap-1.5 shrink-0 min-h-[40px] ${
            activeTab === 'settings'
              ? 'bg-[#7C3AED] text-white shadow-[3px_3px_0px_#FFE600] -translate-y-0.5'
              : 'bg-[#FAF4E4] text-black hover:bg-white shadow-[2px_2px_0px_#000]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>FILTERS</span>
          {bannedWords.length > 0 && (
            <span className="bg-[#FF1E6E] text-white text-[9px] px-1.5 py-0.5 rounded-full font-mono border border-black">
              {bannedWords.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: CONFESSIONS QUEUE & MANAGER */}
      {activeTab === 'confessions' && (
        <div className="space-y-3 sm:space-y-4">
          {sussyPendingCount > 0 && statusFilter !== 'sussy' && (
            <div className="p-3 sm:p-3.5 rounded-xl bg-[#FFE600] border-[3px] border-black shadow-[4px_4px_0px_#000] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-black">
              <div className="text-xs font-mono font-black uppercase flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FF1E6E] shrink-0" />
                <span>
                  {sussyPendingCount} SUSSY CONFESSION{sussyPendingCount > 1 ? 'S' : ''} HELD FOR YOUR APPROVAL (FREEDOM OF SPEECH FILTER)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFX.playPop();
                  setStatusFilter('sussy');
                }}
                className="px-3 py-1.5 rounded-lg bg-black text-[#FFE600] text-xs font-mono font-black uppercase cursor-pointer hover:bg-neutral-800 shrink-0"
              >
                Review Sussy ({sussyPendingCount})
              </button>
            </div>
          )}

          {/* Metric Cards Row (Vibrant Pop-Art Comic Stats) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="relative overflow-hidden p-3.5 sm:p-4 rounded-2xl bg-[#FAF4E4] border-[3px] border-black shadow-[4px_4px_0px_#000] text-black">
              <div className="flex items-center justify-between">
                <div className="text-[10px] sm:text-[11px] font-mono font-black uppercase text-black/65 truncate">Total Issues</div>
                <Ticket className="w-4 h-4 text-black/60" />
              </div>
              <div className="text-2xl sm:text-3xl font-black comic-font tracking-wide mt-0.5">{total}</div>
            </div>

            <div className="relative overflow-hidden p-3.5 sm:p-4 rounded-2xl bg-[#FF1E6E] border-[3px] border-black shadow-[4px_4px_0px_#000] text-white">
              <div className="flex items-center justify-between">
                <div className="text-[10px] sm:text-[11px] font-mono font-black uppercase text-white/90 truncate">Queued</div>
                <Star className="w-4 h-4 fill-[#FFE600] text-black" />
              </div>
              <div className="text-2xl sm:text-3xl font-black comic-font tracking-wide mt-0.5">{queuedCount}</div>
            </div>

            <div className="relative overflow-hidden p-3.5 sm:p-4 rounded-2xl bg-[#A3E635] border-[3px] border-black shadow-[4px_4px_0px_#000] text-black">
              <div className="flex items-center justify-between">
                <div className="text-[10px] sm:text-[11px] font-mono font-black uppercase text-black/80 truncate">On Instagram</div>
                <InstagramIcon className="w-4 h-4 text-black" />
              </div>
              <div className="text-2xl sm:text-3xl font-black comic-font tracking-wide mt-0.5">{postedCount}</div>
            </div>

            <div className="relative overflow-hidden p-3.5 sm:p-4 rounded-2xl bg-[#00E5FF] border-[3px] border-black shadow-[4px_4px_0px_#000] text-black">
              <div className="flex items-center justify-between">
                <div className="text-[10px] sm:text-[11px] font-mono font-black uppercase text-black/80 truncate">FAHHHH Drops</div>
                <Skull className="w-4 h-4 text-black" />
              </div>
              <div className="text-2xl sm:text-3xl font-black comic-font tracking-wide mt-0.5">{totalFahhhh}</div>
            </div>
          </div>

          {/* Filtering, Branch Pills & Search Row */}
          <div className="p-3.5 sm:p-4 bg-[#FAF4E4] border-[3px] border-black shadow-[4px_4px_0px_#000] rounded-2xl space-y-3">
            {/* Branch Quick Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
              <span className="text-[10px] sm:text-[11px] font-mono font-black uppercase text-black/60 mr-1 shrink-0">Branch:</span>
              {(['ALL', 'CSE', 'AIML', 'ECE', 'ISE', 'MECH', 'CIVIL', 'CAMPUS'] as const).map((bKey) => {
                const isSelected = branchFilter === bKey;
                const bConfig = bKey !== 'ALL' ? BRANCH_CONFIGS[bKey] : null;
                return (
                  <button
                    key={bKey}
                    onClick={() => {
                      soundFX.playPop();
                      setBranchFilter(bKey);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-black uppercase border-2 border-black transition cursor-pointer whitespace-nowrap shrink-0 min-h-[32px] flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-black text-[#FFE600] shadow-none translate-x-0.5 translate-y-0.5'
                        : 'bg-white text-black hover:bg-[#FFE600]/40 shadow-[1.5px_1.5px_0px_#000]'
                    }`}
                  >
                    {bConfig ? <BranchIcon name={bConfig.icon} className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{bKey === 'ALL' ? 'All' : bKey}</span>
                  </button>
                );
              })}
            </div>

            {/* Status Filter, Sort & Search */}
            <div className="flex flex-col gap-2.5 pt-2 border-t-2 border-black/15">
              {/* Status Segment Pills Grid on Mobile */}
              <div className="grid grid-cols-2 xs:grid-cols-5 sm:flex sm:items-center gap-1.5 w-full">
                {[
                  { id: 'all', label: `All (${total})` },
                  { id: 'sussy', label: `Sussy (${sussyPendingCount})` },
                  { id: 'queued', label: `Queued (${queuedCount})` },
                  { id: 'posted', label: `Live (${postedCount})` },
                  { id: 'unreviewed', label: `Review (${total - queuedCount - postedCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      soundFX.playPop();
                      setStatusFilter(tab.id as typeof statusFilter);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-black uppercase border-2 border-black transition cursor-pointer text-center min-h-[36px] flex items-center justify-center ${
                      statusFilter === tab.id
                        ? 'bg-[#FFE600] text-black shadow-[2px_2px_0px_#000]'
                        : 'bg-white text-black hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Suspect Telemetry & Timeout Quick Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <span className="text-[10px] font-mono font-black uppercase text-black/60 mr-1 shrink-0 flex items-center gap-1">
                  <Crosshair className="w-3 h-3" />
                  <span>Radar:</span>
                </span>
                {[
                  { id: 'all', label: 'All Telemetry' },
                  { id: 'timed_out', label: `Timed Out (${confessions.filter(c => c.deviceTimeout).length})` },
                  { id: 'tor', label: `Tor Relays (${confessions.filter(c => c.posterIntelligence?.isTor || (c.posterIntelligence?.ip && isTorIp(c.posterIntelligence.ip))).length})` },
                  { id: 'multi_drop', label: `Multi-Drop Devices` },
                ].map((tFilter) => (
                  <button
                    key={tFilter.id}
                    onClick={() => {
                      soundFX.playPop();
                      setTelemetryFilter(tFilter.id as typeof telemetryFilter);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-black uppercase border-2 border-black transition cursor-pointer whitespace-nowrap shrink-0 ${
                      telemetryFilter === tFilter.id
                        ? 'bg-black text-[#00E5FF] shadow-[1.5px_1.5px_0px_#000]'
                        : 'bg-white text-black hover:bg-[#00E5FF]/20'
                    }`}
                  >
                    {tFilter.label}
                  </button>
                ))}
              </div>

              {/* Sort & Search Row */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex items-center gap-1.5 bg-white border-2 border-black rounded-lg px-2.5 py-1.5 min-h-[38px] shrink-0 shadow-[1.5px_1.5px_0px_#000]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-black/70 shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortType)}
                    className="w-full sm:w-auto bg-transparent text-xs font-mono font-black uppercase text-black focus:outline-none cursor-pointer"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="spiciest">Spiciest Tea</option>
                    <option value="reactions">Top Reactions</option>
                    <option value="ticket_desc">Ticket High-Low</option>
                    <option value="ticket_asc">Ticket Low-High</option>
                  </select>
                </div>

                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-black/60" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="Search secrets, branch, IP, or device..."
                    className="w-full bg-white border-2 border-black rounded-lg pl-8 pr-7 py-2 text-xs font-black text-black placeholder-black/40 focus:outline-none focus:ring-2 focus:ring-[#00E5FF] min-h-[38px]"
                  />
                  {searchQ && (
                    <button
                      onClick={() => setSearchQ('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-black/40 hover:text-black cursor-pointer p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Active Filter Indicator / Quick Reset Banner */}
          {(branchFilter !== 'ALL' || statusFilter !== 'all' || searchQ.trim()) && (
            <div className="p-2.5 bg-[#FFFDF2] border-2 border-black rounded-xl text-xs font-mono font-bold flex flex-wrap items-center justify-between gap-2 shadow-[2px_2px_0px_#000]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-black/60 font-black">ACTIVE FILTERS:</span>
                {branchFilter !== 'ALL' && (
                  <span className="px-2 py-0.5 bg-[#FFE600] border border-black rounded text-[11px] font-black">
                    Branch: {branchFilter}
                  </span>
                )}
                {statusFilter !== 'all' && (
                  <span className="px-2 py-0.5 bg-[#00E5FF] border border-black rounded text-[11px] font-black uppercase">
                    Status: {statusFilter}
                  </span>
                )}
                {searchQ.trim() && (
                  <span className="px-2 py-0.5 bg-[#FF1E6E] text-white border border-black rounded text-[11px] font-black">
                    Search: &ldquo;{searchQ}&rdquo;
                  </span>
                )}
                <span className="text-black/70 font-bold ml-1">
                  (Showing {filtered.length} of {confessions.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBranchFilter('ALL');
                  setStatusFilter('all');
                  setSearchQ('');
                }}
                className="px-2.5 py-1 bg-black text-[#FFE600] rounded text-[10px] font-black uppercase hover:bg-slate-800 shrink-0 cursor-pointer shadow-[1px_1px_0px_#000]"
              >
                Clear All Filters
              </button>
            </div>
          )}

          {/* Creator Sign-Off Queue Fast Action Banner */}
          {statusFilter === 'queued' && queuedCount > 0 && (
            <div className="p-3 bg-[#FFE600] border-[3px] border-black rounded-xl shadow-[3px_3px_0px_#000] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-black text-[#FFE600] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase font-mono tracking-tight text-black">
                    CREATOR SIGN-OFF QUEUE ({queuedCount} HELD FOR APPROVAL)
                  </h4>
                  <p className="text-[11px] font-bold text-black/80">
                    Auto-post all held confessions directly to @{safeIgHandle} Feed in one click or approve individually below.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAutoPostAllQueued}
                disabled={isBulkPosting}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-black text-[#FFE600] border-2 border-black font-black text-xs uppercase tracking-wide shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 hover:bg-slate-900 transition flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50 min-h-[38px]"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{bulkPostProgress || `Auto-Post All Queued (${queuedCount})`}</span>
              </button>
            </div>
          )}

          {/* Sticky Bulk Selection Toolbar */}
          {filtered.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2.5 bg-black text-white border-[3px] border-black rounded-xl shadow-[3px_3px_0px_#00E5FF]">
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="flex items-center gap-1.5 text-xs font-mono font-black text-[#FFE600] hover:underline cursor-pointer min-h-[32px]"
                >
                  {selectedIds.size === filtered.length && filtered.length > 0 ? (
                    <CheckSquare className="w-4 h-4" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                  <span>
                    {selectedIds.size === filtered.length && filtered.length > 0
                      ? 'DESELECT ALL'
                      : 'SELECT ALL'}
                  </span>
                </button>
                <span className="text-xs font-mono text-white/75">
                  {selectedIds.size} of {filtered.length} selected
                </span>
              </div>

              {selectedIds.size > 0 && (
                <div className="grid grid-cols-2 xs:grid-cols-4 sm:flex sm:items-center gap-1.5 w-full sm:w-auto">
                  <button
                    onClick={handleBulkDispatchToInstagram}
                    disabled={isBulkPosting}
                    className="col-span-2 xs:col-span-1 px-3 py-1.5 rounded bg-[#FFE600] text-black text-xs font-mono font-black uppercase hover:bg-white transition cursor-pointer flex items-center justify-center gap-1.5 min-h-[34px] disabled:opacity-50 shadow-[1px_1px_0px_#fff]"
                    title="Render and publish all selected confessions directly to Instagram feed"
                  >
                    <Send className="w-3 h-3" />
                    <span>{bulkPostProgress || `Auto-Post (${selectedIds.size})`}</span>
                  </button>
                  <button
                    onClick={handleBulkMarkPosted}
                    className="px-2.5 py-1.5 rounded bg-[#A3E635] text-black text-xs font-mono font-black uppercase hover:bg-white transition cursor-pointer text-center min-h-[34px] flex items-center justify-center gap-1"
                  >
                    <Check className="w-3 h-3" />
                    <span>Live ({selectedIds.size})</span>
                  </button>
                  <button
                    onClick={handleBulkQueue}
                    className="px-2.5 py-1.5 rounded bg-white text-black text-xs font-mono font-black uppercase hover:bg-slate-200 transition cursor-pointer text-center min-h-[34px] flex items-center justify-center gap-1"
                  >
                    <Star className="w-3 h-3 fill-[#FFE600]" />
                    <span>Queue ({selectedIds.size})</span>
                  </button>
                  <button
                    onClick={handleBulkDelete}
                    className="px-2.5 py-1.5 rounded bg-[#FF1E6E] text-white text-xs font-mono font-black uppercase hover:bg-rose-700 transition cursor-pointer flex items-center justify-center gap-1 min-h-[34px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Del ({selectedIds.size})</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Confessions Management List */}
          <div className="space-y-3 sm:space-y-4">
            {filtered.length === 0 ? (
              <div className="p-8 text-center bg-[#FAF4E4] border-[3px] border-black shadow-[4px_4px_0px_#000] rounded-2xl font-bold text-black/70 space-y-3">
                <p>No confessions found matching this filter.</p>
                {(branchFilter !== 'ALL' || statusFilter !== 'all' || searchQ.trim()) && (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setBranchFilter('ALL');
                        setStatusFilter('all');
                        setSearchQ('');
                      }}
                      className="px-4 py-2 bg-[#FFE600] text-black font-black font-mono text-xs uppercase border-2 border-black rounded-xl shadow-[2px_2px_0px_#000] hover:bg-black hover:text-[#FFE600] transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset All Filters (View All {confessions.length} Issues)</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              filtered.map((c) => {
                const branch = BRANCH_CONFIGS[c.targetBranch || 'CAMPUS'] || BRANCH_CONFIGS.CAMPUS;
                const isSelected = selectedIds.has(c.id);
                const createdAtTime = c.createdAt ? new Date(c.createdAt) : null;
                const formattedCreatedAt = createdAtTime && !isNaN(createdAtTime.getTime())
                  ? createdAtTime.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                  : 'Recent';
                return (
                  <div
                    key={c.id}
                    className={`p-3.5 sm:p-5 rounded-2xl border-[3px] border-black transition-all space-y-3 ${
                      isSelected
                        ? 'bg-[#FFF9DB] shadow-[6px_6px_0px_#00E5FF] ring-2 ring-black'
                        : 'bg-[#FAF4E4] shadow-[5px_5px_0px_#000]'
                    }`}
                    style={{ borderLeftWidth: '8px', borderLeftColor: branch.color }}
                  >
                    {/* Card Meta Top Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-black pb-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleSelect(c.id)}
                          className="cursor-pointer text-black mt-0.5 p-0.5"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-black" />
                          ) : (
                            <Square className="w-5 h-5 text-black/40 hover:text-black" />
                          )}
                        </button>

                        <span
                          className="w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center shrink-0 shadow-[1.5px_1.5px_0px_#000]"
                          style={{
                            backgroundColor: branch.color,
                            color: c.targetBranch === 'ISE' || c.targetBranch === 'CAMPUS' ? '#000000' : '#FFFFFF',
                          }}
                        >
                          <BranchIcon name={branch.icon} className="w-4 h-4" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-black text-black text-sm sm:text-base comic-font tracking-wide uppercase">
                              {c.alias}
                            </span>

                            {/* Ticket Number Badge */}
                            <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-[#FFE600] text-black border border-black shadow-[1px_1px_0px_#000]">
                              ISSUE #{c.ticketNumber || '1'}
                            </span>

                            {/* Branch badge with signature color */}
                            <span
                              className="text-[10px] font-mono font-black uppercase px-1.5 py-0.5 rounded border border-black shadow-[1px_1px_0px_#000]"
                              style={{
                                backgroundColor: branch.color,
                                color:
                                  c.targetBranch === 'ISE' || c.targetBranch === 'CAMPUS'
                                    ? '#000000'
                                    : '#FFFFFF',
                              }}
                            >
                              {c.targetBranch}
                            </span>

                            {/* Tagged Suspect Identity Pill */}
                            {c.deviceTag?.taggedName && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-mono font-black px-1.5 py-0.5 rounded-full bg-[#FFE600] text-black border border-black shadow-[1px_1px_0px_#000]">
                                <Tag className="w-2.5 h-2.5 text-black shrink-0" />
                                <span className="truncate max-w-[130px]">{c.deviceTag.taggedName}</span>
                                {c.deviceTag.status === 'suspect' && (
                                  <span className="bg-[#FF1E6E] text-white text-[8px] px-1 rounded font-mono">SUSPECT</span>
                                )}
                                {c.deviceTag.status === 'watchlist' && (
                                  <span className="bg-black text-amber-300 text-[8px] px-1 rounded font-mono">WATCHLIST</span>
                                )}
                              </span>
                            )}
                          </div>

                          <div className="text-[10px] font-mono font-bold text-black/60 mt-0.5 flex items-center gap-1 flex-wrap">
                            <span>{formattedCreatedAt}</span>
                            {c.targetAudienceNote && <span>• Target: &ldquo;{c.targetAudienceNote}&rdquo;</span>}
                          </div>
                        </div>
                      </div>

                      {/* Status Badges Row */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                        <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-black text-white">
                          <Flame className="w-3 h-3 text-[#FF1E6E]" />
                          <span>{c.mood?.label || 'Campus Tea'} ({c.mood?.spiceLevel ?? 50}%)</span>
                        </span>

                        {c.curationScore !== undefined && curationMode !== 'off' && (
                          <span
                            className={`inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-black uppercase px-1.5 py-0.5 rounded border border-black ${
                              c.curationScore >= 80
                                ? 'bg-[#A3E635] text-black'
                                : c.curationScore >= 60
                                ? 'bg-[#FFE600] text-black'
                                : 'bg-rose-100 text-rose-900'
                            }`}
                            title={c.curationReason}
                          >
                            <Bot className="w-3 h-3" />
                            <span>{c.curationScore}/100</span>
                          </span>
                        )}

                        {c.curationDecision === 'HOLD_FOR_APPROVAL' && !c.isPostedToInsta && (
                          <span
                            className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-amber-300 text-black border border-black"
                            title={c.curationReason || 'Flagged sussy by AI moderator — approve to post to IG'}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>Sussy Hold</span>
                          </span>
                        )}

                        {c.isQueuedForInsta && (
                          <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#FF1E6E] text-white border border-black">
                            <Star className="w-3 h-3 fill-[#FFE600] text-black" />
                            <span>Queued</span>
                          </span>
                        )}

                        {c.isPostedToInsta && (
                          <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#A3E635] text-black border border-black">
                            <Check className="w-3 h-3" />
                            <span>On Instagram</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Main Text & Original Raw Text */}
                    <div className="bg-white border-2 border-black p-3 rounded-xl shadow-[2px_2px_0px_#000]">
                      <p className="text-sm sm:text-base font-black text-black leading-snug break-words">&ldquo;{c.content}&rdquo;</p>

                      {c.curationDecision === 'HOLD_FOR_APPROVAL' && !c.isPostedToInsta && c.curationReason && (
                        <div className="mt-2 p-2 rounded-lg bg-amber-100 border-2 border-amber-500 text-[11px] font-mono font-black text-amber-950 flex items-center justify-between gap-2">
                          <span>{c.curationReason}</span>
                        </div>
                      )}

                      {c.originalContent && (
                        <div className="mt-2 p-2 sm:p-2.5 rounded-lg bg-[#FFF4E0] border border-amber-600/50 text-xs font-mono font-bold text-amber-950 break-words">
                          <span className="text-[10px] uppercase font-black text-amber-800 flex items-center gap-1 mb-0.5">
                            <Lock className="w-3 h-3" />
                            <span>Raw Unredacted Input:</span>
                          </span>
                          &ldquo;{c.originalContent}&rdquo;
                        </div>
                      )}
                    </div>

                    {/* Poster Forensic Intelligence Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 p-2 sm:p-2.5 bg-white border-2 border-black rounded-xl text-[11px] font-mono font-bold select-none">
                      <button
                        type="button"
                        onClick={() => handleOpenDossier(c)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1 rounded-lg bg-[#FFE600] hover:bg-[#FFD700] text-black border-2 border-black font-black text-xs shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer shrink-0 min-h-[38px] sm:min-h-0"
                        title="View Full Poster Intelligence Dossier"
                      >
                        <Eye className="w-3.5 h-3.5 text-black" />
                        <span>WHO POSTED THIS?</span>
                      </button>

                      {/* Telemetry Chips Row */}
                      <div className="flex flex-wrap items-center gap-1 w-full">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FAF4E4] border border-black/40 text-black text-[10px] truncate max-w-[260px]">
                          <Smartphone className="w-3 h-3 text-black/70 shrink-0" />
                          <span className="truncate">{resolveDisplayDeviceModel(c, confessions) || (c.posterIntelligence?.deviceModel || (c.deviceFingerprint ? 'Phone / PC' : 'Legacy Post'))}</span>
                        </span>

                        {typeof c.posterIntelligence?.batteryLevel === 'number' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-950 border border-emerald-400/50 text-[10px] font-bold">
                            {c.posterIntelligence.isCharging ? (
                              <BatteryCharging className="w-3 h-3 text-emerald-700" />
                            ) : (
                              <Battery className="w-3 h-3 text-emerald-700" />
                            )}
                            <span>{c.posterIntelligence.batteryLevel}%</span>
                          </span>
                        )}

                        {c.posterIntelligence?.isInstagramBrowser && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FF1E6E]/15 text-[#FF1E6E] border border-[#FF1E6E]/50 font-black text-[10px]">
                            <InstagramIcon className="w-2.5 h-2.5" />
                            <span>IG App</span>
                          </span>
                        )}

                        {c.posterIntelligence?.ip && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-400/50 text-[10px]">
                            <MapPin className="w-2.5 h-2.5 text-blue-600 shrink-0" />
                            <span>{c.posterIntelligence.ip}</span>
                          </span>
                        )}

                        {(() => {
                          const carrier = resolveDisplaySimCarrier(c.posterIntelligence);
                          if (!carrier) return null;
                          return (
                            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] ${carrier.badgeClass}`}>
                              {carrier.isSim ? <Radio className="w-2.5 h-2.5" /> : <Wifi className="w-2.5 h-2.5" />}
                              <span>{carrier.label}</span>
                            </span>
                          );
                        })()}

                        {(c.posterIntelligence?.isTor || (c.posterIntelligence?.ip && isTorIp(c.posterIntelligence.ip)) || c.posterIntelligence?.isp?.toLowerCase().includes('tor')) && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black text-[#FFE600] border border-black font-black text-[10px] shadow-[1px_1px_0px_#000]">
                            <ShieldAlert className="w-2.5 h-2.5" />
                            <span>Tor Relay</span>
                          </span>
                        )}

                        {c.posterIntelligence?.timeSpentDraftingSec && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300 text-[10px]">
                            <Clock className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                            <span>{c.posterIntelligence.timeSpentDraftingSec}s {c.posterIntelligence.wasPasted ? '(Pasted)' : ''}</span>
                          </span>
                        )}

                        {(c.posterIntelligence?.submissionCountFromDevice || (c.deviceFingerprint ? (deviceCounts.get(c.deviceFingerprint) || 1) : 1)) > 1 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-950 border border-purple-400 font-black text-[10px]">
                            <Activity className="w-2.5 h-2.5 text-purple-700 shrink-0" />
                            <span>{c.posterIntelligence?.submissionCountFromDevice || (c.deviceFingerprint ? (deviceCounts.get(c.deviceFingerprint) || 1) : 1)} Posts</span>
                          </span>
                        )}

                        {c.deviceTimeout && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FF2A4D] text-white border border-black font-black text-[10px] shadow-[1px_1px_0px_#000]">
                            <Ban className="w-2.5 h-2.5 shrink-0" />
                            <span>TIMED OUT ({c.deviceTimeout.remainingMinutes ? `${c.deviceTimeout.remainingMinutes}m` : 'Active'})</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRevokeTimeout({
                                  timeoutId: c.deviceTimeout?.id,
                                  fingerprint: c.posterIntelligence?.fingerprint || c.deviceFingerprint,
                                  deviceToken: c.posterIntelligence?.deviceToken,
                                  ip: c.posterIntelligence?.ip,
                                });
                              }}
                              className="ml-1 text-[9px] bg-white text-black px-1 rounded hover:bg-yellow-200 cursor-pointer font-bold"
                              title="Revoke timeout and unban device"
                            >
                              Unban
                            </button>
                          </span>
                        )}

                        {c.isShadowbanned && !c.deviceTimeout && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-900 text-[#FFE600] border border-black font-black text-[10px]">
                            <Ghost className="w-2.5 h-2.5 shrink-0" />
                            <span>Shadowbanned</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Admin Actions Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t-2 border-black/15">
                      <div className="flex items-center gap-2.5 text-[11px] font-mono font-black text-black/75 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Skull className="w-3.5 h-3.5" />
                          <span>{c.reactions?.fahhhh || 0}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-orange-600" />
                          <span>{c.reactions?.cooked || 0}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <HeartCrack className="w-3.5 h-3.5 text-[#FF1E6E]" />
                          <span>{c.reactions?.downbad || 0}</span>
                        </span>
                      </div>

                      {/* Touch-Friendly Action Buttons Grid */}
                      <div className="grid grid-cols-2 xs:grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
                        {!c.isPostedToInsta && (
                          <button
                            onClick={() => handlePostNowToInstagram(c)}
                            disabled={dispatchingId === c.id}
                            className="col-span-2 xs:col-span-2 sm:col-span-1 px-3 py-1.5 rounded-lg bg-[#FFE600] border-2 border-black text-xs font-black text-black shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 min-h-[38px] sm:min-h-0"
                            title="Dispatch directly to Instagram feed right now"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {dispatchingId === c.id
                                ? 'Posting...'
                                : c.curationDecision === 'HOLD_FOR_APPROVAL'
                                ? 'Approve & Post IG'
                                : 'Post to IG'}
                            </span>
                          </button>
                        )}

                        <button
                          onClick={() => handleOpenDossier(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#00E5FF] border-2 border-black text-xs font-black text-black shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1 cursor-pointer hover:bg-cyan-300 min-h-[38px] sm:min-h-0"
                          title="Open Full Poster Intelligence Dossier"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Dossier</span>
                        </button>

                        <button
                          onClick={() => handleOpenTimeoutModal(c)}
                          className={`px-2.5 py-1.5 rounded-lg border-2 border-black text-xs font-black shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1 cursor-pointer min-h-[38px] sm:min-h-0 ${
                            c.deviceTimeout
                              ? 'bg-[#FF2A4D] text-white hover:bg-red-700'
                              : 'bg-white text-black hover:bg-[#FFE600]'
                          }`}
                          title={c.deviceTimeout ? 'Device is already on timeout. Click to manage/revoke' : 'Put this suspect device on timeout or shadowban'}
                        >
                          <Timer className="w-3.5 h-3.5" />
                          <span>{c.deviceTimeout ? 'Timed Out' : 'Timeout'}</span>
                        </button>

                        <button
                          onClick={() => handleOpenEdit(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-white border-2 border-black text-xs font-black text-black shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1 cursor-pointer min-h-[38px] sm:min-h-0"
                          title="Edit text, typo, or alias before publishing"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          onClick={() => onOpenShareModal(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FF1E6E] border-2 border-black text-xs font-black text-white shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1 cursor-pointer min-h-[38px] sm:min-h-0"
                        >
                          <InstagramIcon className="w-3 h-3" />
                          <span>Studio</span>
                        </button>

                        <button
                          onClick={() => handleDownloadStorySvg(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#A3E635] border-2 border-black text-xs font-black text-black shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1 cursor-pointer min-h-[38px] sm:min-h-0"
                          title="Download 1080x1350 Comic Vault Feed Post SVG"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>SVG</span>
                        </button>

                        <button
                          onClick={() => handleCopyText(c.content, c.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-white border-2 border-black text-xs font-black text-black shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer min-h-[38px] sm:min-h-0 text-center"
                        >
                          {copiedId === c.id ? 'Copied!' : 'Copy'}
                        </button>

                        <button
                          onClick={() => handleToggleQueue(c.id)}
                          className={`px-2.5 py-1.5 rounded-lg border-2 border-black text-xs font-black transition cursor-pointer min-h-[38px] sm:min-h-0 flex items-center justify-center gap-1 ${
                            c.isQueuedForInsta
                              ? 'bg-black text-white shadow-none'
                              : 'bg-[#FFE600] text-black shadow-[1.5px_1.5px_0px_#000]'
                          }`}
                        >
                          <Star className="w-3 h-3" />
                          <span>{c.isQueuedForInsta ? 'Queued' : 'Queue'}</span>
                        </button>

                        <button
                          onClick={() => handleTogglePosted(c.id)}
                          className={`px-2.5 py-1.5 rounded-lg border-2 border-black text-xs font-black transition cursor-pointer min-h-[38px] sm:min-h-0 flex items-center justify-center gap-1 ${
                            c.isPostedToInsta
                              ? 'bg-[#A3E635] text-black shadow-none'
                              : 'bg-white text-black shadow-[1.5px_1.5px_0px_#000]'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{c.isPostedToInsta ? 'Live' : 'Mark Live'}</span>
                        </button>

                        <button
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 border-2 border-black text-rose-800 shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer min-h-[38px] sm:min-h-0 flex items-center justify-center"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB: SUSPECT TIMEOUTS & HARDWARE QUARANTINE MANAGER */}
      {activeTab === 'timeouts' && (
        <div className="p-3.5 sm:p-6 rounded-2xl bg-[#FAF4E4] border-[3px] border-black shadow-[6px_6px_0px_#000] space-y-4 sm:space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b-2 border-black pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FF1E6E] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000] shrink-0 text-white">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black comic-font uppercase tracking-wider text-black flex items-center gap-2">
                  <span>HARDWARE TIMEOUT &amp; QUARANTINE COMMAND</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black text-[#FFE600]">
                    {activeTimeouts.length} ACTIVE
                  </span>
                </h3>
                <p className="text-[11px] sm:text-xs font-bold text-black/65">
                  Manage campus device cooldowns, anti-harassment hardware bans, and silent shadowbans
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeTimeouts.length > 0 && (
                <button
                  type="button"
                  onClick={handleRevokeAllTimeouts}
                  disabled={timeoutRevokingId === 'ALL'}
                  className="text-xs font-mono font-black px-3 py-1.5 bg-[#A3E635] border-2 border-black rounded-lg cursor-pointer hover:bg-lime-300 flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition min-h-[36px] disabled:opacity-50"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>{timeoutRevokingId === 'ALL' ? 'UNBANNING ALL...' : 'UNBAN ALL'}</span>
                </button>
              )}
              <button
                onClick={() => {
                  soundFX.playPop();
                  const adminToken = getActiveAdminToken();
                  fetchActiveTimeoutsFromServer(adminToken).then((list) => {
                    if (Array.isArray(list)) {
                      const now = Date.now();
                      setActiveTimeouts(list.filter((t) => t.active && new Date(t.expiresAt).getTime() > now));
                    }
                  }).catch(() => {});
                  fetch(`/api/admin/intrusions?adminToken=${encodeURIComponent(adminToken)}`)
                    .then((res) => (res.ok ? res.json() : null))
                    .then((data) => {
                      if (data && data.success && Array.isArray(data.logs)) setIntrusionLogs(data.logs);
                    })
                    .catch(() => {});
                }}
                className="text-xs font-mono font-black px-3 py-1.5 bg-[#FFE600] border-2 border-black rounded-lg cursor-pointer hover:bg-white flex items-center justify-center gap-1.5 shadow-[1.5px_1.5px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition min-h-[36px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>REFRESH TIMEOUTS</span>
              </button>
            </div>
          </div>

          {/* Explanation Banner */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 bg-white border-2 border-black rounded-xl space-y-1 shadow-[2px_2px_0px_#000]">
              <span className="font-mono font-black text-xs text-red-950 flex items-center gap-1.5">
                <Ban className="w-4 h-4 text-[#FF1E6E]" />
                <span>HARD TIMEOUT (Active Cooldown)</span>
              </span>
              <p className="text-[11px] text-black/75 font-bold leading-relaxed">
                Rejects any submission from the suspect&apos;s hardware token, fingerprint, and IP. Student sees a countdown timer until their timeout expires.
              </p>
            </div>

            <div className="p-3 bg-white border-2 border-black rounded-xl space-y-1 shadow-[2px_2px_0px_#000]">
              <span className="font-mono font-black text-xs text-purple-950 flex items-center gap-1.5">
                <Ghost className="w-4 h-4 text-purple-700" />
                <span>SHADOW TIMEOUT (Silent Quarantine)</span>
              </span>
              <p className="text-[11px] text-black/75 font-bold leading-relaxed">
                Silently accepts the drop on the student&apos;s screen so they do not switch Wi-Fi or clear cookies, but quarantines the post permanently away from public feed and Instagram.
              </p>
            </div>
          </div>

          {/* Active Timeouts List */}
          {activeTimeouts.length === 0 ? (
            <div className="p-8 text-center bg-white border-2 border-dashed border-black/40 rounded-2xl font-bold text-black/60 space-y-2">
              <div className="w-10 h-10 mx-auto rounded-full bg-[#A3E635] border-2 border-black flex items-center justify-center text-black">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <p className="text-sm font-black text-black comic-font tracking-wider">NO ACTIVE TIMEOUTS</p>
              <p className="text-xs">
                All campus devices are currently clear. Click <strong>WHO POSTED THIS?</strong> or <strong>Timeout</strong> on any confession card to restrict a suspect device.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeTimeouts.map((timeout) => {
                const expDate = new Date(timeout.expiresAt);
                const diffMs = expDate.getTime() - Date.now();
                const remainingMins = Math.max(0, Math.ceil(diffMs / 60000));
                const hoursLeft = Math.floor(remainingMins / 60);
                const minsLeft = remainingMins % 60;
                const timeString = diffMs <= 0
                  ? 'Expired'
                  : hoursLeft > 24
                  ? `${Math.ceil(hoursLeft / 24)} days remaining`
                  : hoursLeft > 0
                  ? `${hoursLeft}h ${minsLeft}m remaining`
                  : `${minsLeft}m remaining`;

                return (
                  <div
                    key={timeout.id}
                    className={`p-3.5 sm:p-4 rounded-xl border-[3px] border-black shadow-[4px_4px_0px_#000] flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      timeout.mode === 'shadow' ? 'bg-purple-50' : 'bg-white'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-black uppercase text-white ${
                            timeout.mode === 'shadow' ? 'bg-purple-900' : 'bg-[#FF1E6E]'
                          }`}
                        >
                          {timeout.mode === 'shadow' ? <Ghost className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                          <span>{timeout.mode === 'shadow' ? 'SHADOWBAN' : 'HARD TIMEOUT'}</span>
                        </span>
                        <span className="font-mono font-black text-xs text-black">
                          {timeString}
                        </span>
                        <span className="text-[10px] text-black/60 font-mono">
                          Expires: {expDate.toLocaleTimeString()} ({expDate.toLocaleDateString()})
                        </span>
                      </div>

                      <div className="text-sm font-black text-black flex items-center gap-2 flex-wrap">
                        <span>{timeout.taggedName || timeout.deviceModel || 'Anonymous Suspect'}</span>
                        {timeout.deviceModel && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-[#FAF4E4] border border-black/40">
                            <Smartphone className="w-3 h-3" />
                            <span>{timeout.deviceModel}</span>
                          </span>
                        )}
                        {timeout.ip && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-300">
                            <Globe className="w-3 h-3" />
                            <span>{timeout.ip}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-xs font-bold text-black/80 font-mono">
                        <span className="text-black/60">REASON:</span> "{timeout.reason}"
                      </div>

                      <div className="flex items-center gap-2 text-[10px] font-mono text-black/50 truncate">
                        {timeout.deviceToken && <span>Token: {timeout.deviceToken.substring(0, 16)}...</span>}
                        {timeout.fingerprint && <span>• FP: {timeout.fingerprint.substring(0, 14)}...</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleRevokeTimeout({
                            timeoutId: timeout.id,
                            fingerprint: timeout.fingerprint,
                            deviceToken: timeout.deviceToken,
                            ip: timeout.ip,
                          })
                        }
                        disabled={timeoutRevokingId === timeout.id}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white hover:bg-emerald-100 text-emerald-950 border-2 border-black font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{timeoutRevokingId === timeout.id ? 'Unbanning...' : 'Revoke & Unban'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Trapped Hackers & Intrusion Log */}
          <div className="pt-4 border-t-2 border-black space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-mono font-black text-xs sm:text-sm uppercase text-black flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#FF1E6E]" />
                <span>TRAPPED HACKERS &amp; PROBE LOG</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-black text-[#A3E635]">
                  {intrusionLogs.length} CAUGHT
                </span>
              </h4>
            </div>

            {intrusionLogs.length === 0 ? (
              <div className="p-4 text-center bg-white border-2 border-dashed border-black/30 rounded-xl font-mono text-xs text-black/60 font-bold">
                No XSS, honeypot, or admin brute-force probes logged yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {intrusionLogs.slice(0, 40).map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl border-2 border-black bg-white shadow-[2px_2px_0px_#000] space-y-1.5 font-mono text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#FF1E6E] text-white font-black text-[10px] uppercase">
                          {log.type}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-black text-[#FFE600] font-black text-[10px]">
                          {log.target}
                        </span>
                        {log.autoBlockedMinutes ? (
                          <span className="px-2 py-0.5 rounded bg-[#A3E635] border border-black text-black font-black text-[10px]">
                            AUTO-BANNED {log.autoBlockedMinutes}m
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[10px] text-black/60 font-bold">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-bold text-black">
                      <span className="inline-flex items-center gap-1"><Smartphone className="w-3 h-3" /> {log.deviceModel || 'Unknown'}</span>
                      <span className="inline-flex items-center gap-1"><Globe className="w-3 h-3" /> {log.ip}</span>
                      {log.isp && <span className="inline-flex items-center gap-1"><Wifi className="w-3 h-3" /> {log.isp}</span>}
                      {log.fingerprint && <span className="text-black/60">FP: {log.fingerprint}</span>}
                    </div>

                    {log.payload && (
                      <div className="p-2 rounded bg-black text-[#CCFF00] text-[10px] break-all">
                        {log.payload}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TICKET CONTROLLER */}
      {activeTab === 'ticket_controller' && (
        <div className="p-3.5 sm:p-6 rounded-2xl bg-[#FAF4E4] border-[3px] border-black shadow-[6px_6px_0px_#000] space-y-4 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b-2 border-black pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#A3E635] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000] shrink-0 text-black">
                <Ticket className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black comic-font uppercase tracking-wider text-black">
                  ISSUE NUMBER CONTROLLER
                </h3>
                <p className="text-[11px] sm:text-xs font-bold text-black/65">
                  Control the starting comic issue number for upcoming drops posted to Instagram
                </p>
              </div>
            </div>
            <button
              onClick={fetchCurrentServerTicket}
              className="text-xs font-mono font-black px-3 py-1.5 bg-[#FFE600] border-2 border-black rounded-lg cursor-pointer hover:bg-white flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition min-h-[36px]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>SYNC SERVER</span>
            </button>
          </div>

          {ticketNotice && (
            <div className="p-3 bg-[#A3E635] border-2 border-black rounded-xl font-mono font-black text-xs text-black flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{ticketNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <div className="p-3.5 sm:p-4 bg-white border-2 border-black rounded-xl space-y-2 shadow-[3px_3px_0px_#000]">
              <span className="text-[11px] font-mono font-black uppercase text-black/60 block">
                Your Terminal Starting Issue
              </span>
              <div className="text-3xl sm:text-4xl font-black comic-font text-black">
                #{serverTicket !== null ? serverTicket : 1}
              </div>
              <p className="text-xs font-bold text-black/70 leading-relaxed">
                The next confession submitted through your terminal will be assigned comic issue #{serverTicket !== null ? serverTicket : 1}.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleResetTicketTo1}
                  className="px-3 py-1.5 rounded-lg bg-[#FAF4E4] border-2 border-black text-black font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Counter to #1</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleUpdateServerTicket} className="p-3.5 sm:p-4 bg-white border-2 border-black rounded-xl space-y-3 shadow-[3px_3px_0px_#000]">
              <label className="text-xs font-mono font-black uppercase text-black block">
                Set Your Terminal Starting Issue (Local)
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="50000"
                  value={newTicketInput}
                  onChange={(e) => setNewTicketInput(e.target.value)}
                  placeholder="e.g. 1"
                  className="flex-1 bg-[#FAF4E4] border-2 border-black rounded-xl px-3 py-2 text-sm font-mono font-black text-black focus:outline-none min-h-[40px]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-black text-[#FFE600] font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer min-h-[40px]"
                >
                  UPDATE ISSUE #
                </button>
              </div>
              <p className="text-[11px] font-mono text-black/65 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Private to your browser without affecting other campus users globally.</span>
              </p>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT FEATURE SUGGESTIONS */}
      {activeTab === 'suggestions' && (
        <div className="p-3.5 sm:p-5 rounded-2xl bg-[#FAF4E4] border-[3px] border-black shadow-[6px_6px_0px_#000] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-black pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#00E5FF] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000] shrink-0 text-black">
                <Lightbulb className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black comic-font uppercase tracking-wider text-black">
                  STUDENT FEATURE SUGGESTIONS ({suggestions.length})
                </h3>
                <p className="text-[11px] font-bold text-black/60">
                  Ideas dropped by campus visitors from the suggestion popup
                </p>
              </div>
            </div>
            <button
              onClick={fetchSuggestions}
              disabled={isLoadingSuggestions}
              className="text-xs font-mono font-black px-3 py-1.5 bg-[#FFE600] border-2 border-black rounded-lg cursor-pointer hover:bg-white flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition min-h-[36px]"
              title="Fetch latest suggestions from server"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSuggestions ? 'animate-spin' : ''}`} />
              <span>{isLoadingSuggestions ? 'SYNCING...' : 'REFRESH'}</span>
            </button>
          </div>

          {suggestions.length === 0 ? (
            <div className="p-6 sm:p-8 text-center bg-white text-xs font-mono font-bold text-black/50 border-2 border-dashed border-black/30 rounded-xl">
              No feature suggestions submitted yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 max-h-96 overflow-y-auto pr-1">
              {suggestions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 bg-white border-2 border-black rounded-xl shadow-[3px_3px_0px_#000] space-y-1.5"
                >
                  <p className="text-xs font-mono font-bold text-black leading-relaxed">&ldquo;{s.content}&rdquo;</p>
                  <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-black/60">
                    <span className="font-bold text-black inline-flex items-center gap-1">
                      {s.handle ? <UserCheck className="w-3 h-3" /> : <Ghost className="w-3 h-3" />}
                      <span>{s.handle || 'Anonymous'}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span>{new Date(s.createdAt).toLocaleDateString()}</span>
                      <button
                        onClick={() => handleDeleteSuggestion(s.id)}
                        className="p-1 rounded text-red-600 hover:bg-red-100 hover:text-red-700 transition cursor-pointer"
                        title="Delete this suggestion"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: AUTOMATION, FILTERS & MODERATION */}
      {activeTab === 'settings' && (
        <div className="p-3.5 sm:p-5 rounded-2xl bg-[#FAF4E4] border-[3px] border-black shadow-[6px_6px_0px_#000] space-y-5 sm:space-y-6">
          {/* OPTION 1: BUILT-IN AI AUTO-POSTER */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b-2 border-black pb-2.5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#7C3AED] text-white border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000] shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black comic-font uppercase tracking-wider text-black">
                    OPTION 1: BUILT-IN AI AUTO-POSTER (DIRECT TO INSTAGRAM)
                  </h3>
                  <p className="text-[11px] font-bold text-black/65">
                    Direct feed posting to @{directUsername.replace('@', '')} — Zero third-party tools.
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-black uppercase px-2.5 py-1 rounded border-2 border-black ${
                  directStatus?.online ? 'bg-[#A3E635] text-black' : 'bg-[#FFE600] text-black'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${directStatus?.online ? 'bg-black animate-pulse' : 'bg-[#FF1E6E]'}`} />
                <span>{directStatus?.online ? 'MICROSERVICE ONLINE' : 'MICROSERVICE READY'}</span>
              </span>
            </div>

            {directTestResult && (
              <div className="p-2.5 rounded-xl bg-black text-[#FFE600] font-mono font-bold text-xs border-2 border-black flex items-center justify-between">
                <span>{directTestResult}</span>
                <button
                  type="button"
                  onClick={() => setDirectTestResult(null)}
                  className="text-white hover:text-white/70 font-mono text-xs cursor-pointer ml-2"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form
              onSubmit={handleSaveDirectCredentials}
              className="space-y-3 bg-white p-4 rounded-xl border-2 border-black shadow-[3px_3px_0px_#000]"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-mono font-black uppercase text-black block mb-1">
                    Instagram Username
                  </label>
                  <input
                    type="text"
                    value={directUsername}
                    onChange={(e) => setDirectUsername(e.target.value)}
                    placeholder="rnsit.confessions"
                    className="w-full bg-[#FAF4E4] border-2 border-black rounded-xl px-3 py-2 text-xs font-mono font-bold text-black placeholder-black/40 focus:outline-none focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-mono font-black uppercase text-black block mb-1">
                    Instagram Password
                  </label>
                  <input
                    type="password"
                    value={directPassword}
                    onChange={(e) => setDirectPassword(e.target.value)}
                    placeholder={
                      directStatus?.isConfigured ? '•••••••••••• (Saved in .env)' : 'Enter Instagram password'
                    }
                    className="w-full bg-[#FAF4E4] border-2 border-black rounded-xl px-3 py-2 text-xs font-mono font-bold text-black placeholder-black/40 focus:outline-none focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2">
                <span className="text-[11px] font-mono text-black/65 font-bold inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Saved locally in private <code>.env</code>.</span>
                </span>

                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTestDirectLogin}
                    className="px-3.5 py-2 rounded-xl bg-white border-2 border-black text-black font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px]"
                  >
                    <span>Test Login</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isSavingDirect}
                    className="px-4 py-2 rounded-xl bg-[#FFE600] border-2 border-black text-black font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[40px]"
                  >
                    <span>{isSavingDirect ? 'Connecting...' : 'Save & Connect'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* AI CURATION & FEED QUALITY FILTER */}
          <div className="space-y-4 pt-2 border-t-2 border-black/15">
            <div className="flex items-center justify-between border-b-2 border-black pb-2.5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#00E5FF] text-black border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000] shrink-0">
                  {curationMode === 'off' ? (
                    <Ban className="w-5 h-5" />
                  ) : curationMode === 'auto_all' ? (
                    <Zap className="w-5 h-5" />
                  ) : curationMode === 'require_approval' ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <Bot className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black comic-font uppercase tracking-wider text-black">
                    AI CURATION &amp; FEED QUALITY FILTER
                  </h3>
                  <p className="text-[11px] font-bold text-black/65">
                    {curationMode === 'off'
                      ? 'AI Filter is 100% DEACTIVATED. All incoming confessions pass directly to feed.'
                      : curationMode === 'auto_all'
                      ? 'Auto-Post All is active: Submissions dispatch straight to Instagram without quality review.'
                      : curationMode === 'require_approval'
                      ? 'Creator Sign-Off active: Every confession is held in queue until you manually approve it.'
                      : 'Smart Filter active: AI bouncer inspects every drop to weed out spam and evaluate tea.'}
                  </p>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono font-black uppercase px-2.5 py-1 rounded border-2 border-black ${
                  curationMode === 'off'
                    ? 'bg-[#FF1E6E] text-white'
                    : curationMode === 'auto_all'
                    ? 'bg-[#FFE600] text-black'
                    : curationMode === 'require_approval'
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#A3E635] text-black'
                }`}
              >
                {curationMode === 'off'
                  ? 'FILTER OFF'
                  : curationMode === 'auto_all'
                  ? 'AUTO-POST ALL'
                  : curationMode === 'require_approval'
                  ? 'CREATOR SIGN-OFF'
                  : 'SMART FILTER ACTIVE'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Smart Filter */}
              <div
                onClick={() => handleSelectCurationMode('smart_filter')}
                className={`p-3.5 rounded-xl border-2 border-black cursor-pointer transition-all ${
                  curationMode === 'smart_filter'
                    ? 'bg-[#A3E635] shadow-[3px_3px_0px_#000]'
                    : 'bg-white opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-black uppercase font-mono inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Smart Filter</span>
                  </span>
                  {curationMode === 'smart_filter' && (
                    <span className="text-[10px] font-mono font-black bg-black text-white px-1.5 py-0.5 rounded">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-bold text-black/80 leading-snug">
                  AI grades every drop (0-100). High-scoring campus tea auto-posts; borderline tea is held for review.
                </p>
              </div>

              {/* Auto-Post All */}
              <div
                onClick={() => handleSelectCurationMode('auto_all')}
                className={`p-3.5 rounded-xl border-2 border-black cursor-pointer transition-all ${
                  curationMode === 'auto_all'
                    ? 'bg-[#FFE600] shadow-[3px_3px_0px_#000]'
                    : 'bg-white opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-black uppercase font-mono inline-flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    <span>Auto-Post All</span>
                  </span>
                  {curationMode === 'auto_all' && (
                    <span className="text-[10px] font-mono font-black bg-black text-white px-1.5 py-0.5 rounded">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-bold text-black/80 leading-snug">
                  Zero friction. All safe submissions immediately dispatch straight to your Instagram feed.
                </p>
              </div>

              {/* Require Approval */}
              <div
                onClick={() => handleSelectCurationMode('require_approval')}
                className={`p-3.5 rounded-xl border-2 border-black cursor-pointer transition-all ${
                  curationMode === 'require_approval'
                    ? 'bg-[#FF1E6E] text-white shadow-[3px_3px_0px_#000]'
                    : 'bg-white opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-black uppercase font-mono inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Creator Sign-Off</span>
                  </span>
                  {curationMode === 'require_approval' && (
                    <span className="text-[10px] font-mono font-black bg-black text-white px-1.5 py-0.5 rounded">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className={`text-[11px] font-bold leading-snug ${curationMode === 'require_approval' ? 'text-white/95' : 'text-black/80'}`}>
                  100% control. Every confession waits in your Creator HQ queue so you can approve each post.
                </p>
              </div>

              {/* Filter OFF */}
              <div
                onClick={() => handleSelectCurationMode('off')}
                className={`p-3.5 rounded-xl border-2 border-black cursor-pointer transition-all ${
                  curationMode === 'off'
                    ? 'bg-black text-[#FFE600] shadow-[3px_3px_0px_#FF1E6E]'
                    : 'bg-white opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-black uppercase font-mono inline-flex items-center gap-1 ${curationMode === 'off' ? 'text-[#FFE600]' : 'text-black'}`}>
                    <Ban className="w-3.5 h-3.5" />
                    <span>Filter OFF</span>
                  </span>
                  {curationMode === 'off' && (
                    <span className="text-[10px] font-mono font-black bg-[#FF1E6E] text-white px-1.5 py-0.5 rounded">
                      DEACTIVATED
                    </span>
                  )}
                </div>
                <p className={`text-[11px] font-bold leading-snug ${curationMode === 'off' ? 'text-white/90' : 'text-black/80'}`}>
                  AI is disabled. Submissions pass straight through with zero AI scoring or length limits.
                </p>
              </div>
            </div>

            {/* Minimum Character Threshold */}
            <div className={`flex items-center justify-between p-3 rounded-xl border-2 border-black transition-opacity ${
              curationMode === 'off' ? 'bg-gray-100 opacity-60' : 'bg-[#FDF9EE]'
            }`}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-black uppercase block text-black">
                    Minimum Character Threshold
                  </span>
                  {curationMode === 'off' && (
                    <span className="text-[9px] font-mono font-black px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-300 uppercase">
                      Bypassed (Filter OFF)
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-mono text-black/60 font-bold">
                  {curationMode === 'off'
                    ? 'Character limit is bypassed while Filter is OFF.'
                    : 'Blocks short spam like "hi", "lol", and single-word drops'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="100"
                  disabled={curationMode === 'off'}
                  value={minCharacterLength}
                  onChange={(e) => setMinCharacterLength(parseInt(e.target.value, 10) || 15)}
                  className="w-16 bg-white border-2 border-black rounded-lg px-2 py-1 text-center font-mono font-black text-xs disabled:bg-gray-200 disabled:cursor-not-allowed"
                />
                <span className="text-xs font-mono font-black">chars</span>
              </div>
            </div>

            {/* AI Master Feature Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* AI Auto-Counsel & Roasts */}
              <div className="p-3.5 bg-white rounded-xl border-2 border-black flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-[#7C3AED]" />
                    <span className="text-xs font-mono font-black uppercase text-black">
                      AI Auto-Counsel &amp; Roasts
                    </span>
                  </div>
                  <p className="text-[10px] font-bold text-black/60 leading-tight">
                    Generate AI persona replies &amp; roasts for confessions
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={autoCounsel}
                    onChange={(e) => handleToggleAutoCounsel(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-black border-2 border-black"></div>
                </label>
              </div>

              {/* AI Auto-Mask Private Data (PII) */}
              <div className="p-3.5 bg-white rounded-xl border-2 border-black flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span className="text-xs font-mono font-black uppercase text-black">
                      AI Auto-Mask Private Data
                    </span>
                  </div>
                  <p className="text-[10px] font-bold text-black/60 leading-tight">
                    Mask phone numbers, @handles, emails, and USN roll numbers
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={autoRedact}
                    onChange={(e) => handleToggleAutoRedact(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-black border-2 border-black"></div>
                </label>
              </div>
            </div>

            {/* Regional Kannada Slur Auto-Shield */}
            <div className="p-3.5 bg-red-50 border-2 border-red-500 rounded-xl flex items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FF1E6E] text-white border-2 border-black flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-black text-red-900 uppercase tracking-tight">
                      KANNADA SLUR &amp; PROFANITY AUTO-SHIELD
                    </p>
                    <span className="px-2 py-0.5 bg-red-600 text-white text-[9px] font-mono font-black rounded uppercase shadow-[1px_1px_0px_#000]">
                      ENFORCED 24/7
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-red-700 leading-snug">
                    Permanently blocks Kannada insults &amp; slurs across English transliteration, Kannada Unicode, and compound insults.
                  </p>
                </div>
              </div>
            </div>

            {/* Creator Custom Banned Words & Keyword Filter */}
            <div className="space-y-3 p-4 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_#000]">
              <div className="flex items-center justify-between border-b-2 border-black pb-2">
                <div className="flex items-center gap-2">
                  <Ban className="w-4 h-4 text-[#FF1E6E]" />
                  <h4 className="text-xs font-black comic-font uppercase tracking-wider text-black">
                    CUSTOM BANNED WORDS &amp; PHRASES
                  </h4>
                </div>
                <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#FF1E6E] text-white border border-black shadow-[1px_1px_0px_#000]">
                  {bannedWords.length} BLOCKED
                </span>
              </div>

              <p className="text-[11px] font-bold text-black/70 leading-tight">
                Instantly blocks submissions containing these specific words or phrases.
              </p>

              {/* Add Word Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBannedWord}
                  onChange={(e) => setNewBannedWord(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddBannedWord();
                    }
                  }}
                  placeholder="e.g. offensive word, spam phrase..."
                  className="flex-1 bg-[#FAF4E4] border-2 border-black rounded-xl px-3 py-2 text-xs font-mono font-bold text-black placeholder-black/40 focus:outline-none focus:ring-1 focus:ring-black"
                />
                <button
                  type="button"
                  onClick={() => handleAddBannedWord()}
                  className="px-4 py-2 rounded-xl bg-black text-[#FFE600] font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>ADD</span>
                </button>
              </div>

              {/* List of active banned words */}
              <div className="pt-1">
                {bannedWords.length === 0 ? (
                  <div className="p-3 bg-[#FAF4E4] border border-dashed border-black/30 rounded-xl text-center">
                    <span className="text-[11px] font-mono font-bold text-black/50">
                      No custom banned words added yet. Add any word above to immediately filter it out.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1">
                    {bannedWords.map((word) => (
                      <span
                        key={word}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF4E4] border-2 border-black text-black font-mono font-black text-xs shadow-[2px_2px_0px_#000]"
                      >
                        <span>{word}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveBannedWord(word)}
                          className="text-black/50 hover:text-[#FF2A4D] font-black cursor-pointer text-xs ml-0.5"
                          title={`Remove "${word}"`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border-t-2 border-black/15 my-2" />

          {/* CAMPUS FIREWALL & ANTI-TOR DEFENSES */}
          <div className="p-4 bg-white border-2 border-black rounded-2xl space-y-3 shadow-[3px_3px_0px_#000]">
            <div className="flex items-center justify-between border-b-2 border-black pb-2 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-black" />
                <h3 className="text-sm font-black comic-font uppercase tracking-wider text-black">
                  CAMPUS FIREWALL &amp; ANTI-TOR HARDENING
                </h3>
              </div>
              <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#A3E635] text-black border border-black shadow-[1px_1px_0px_#000]">
                {torStats.torExitsCached.toLocaleString()} NODES LOADED
              </span>
            </div>

            <p className="text-xs font-bold text-black/70">
              Protect your confession sanctuary from anonymous darknet relays, proxy spammers, and automated bot networks.
            </p>

            <div className="space-y-2.5">
              {/* Block Tor & Darknet Exit Relays Toggle */}
              <div className="flex items-center justify-between p-3 bg-[#FAF4E4] border-2 border-black rounded-xl">
                <div>
                  <div className="flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#FF1E6E]" />
                    <span className="text-xs font-mono font-black uppercase text-black">
                      Block Tor &amp; Darknet Exit Relays
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-black/60 mt-0.5">
                    Automatically drops submissions from Tor exit nodes.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSavingSecurity}
                  onClick={() => handleToggleSecuritySetting('blockTor', !blockTor)}
                  className={`w-12 h-6 rounded-full border-2 border-black p-0.5 transition-colors cursor-pointer shrink-0 ${
                    blockTor ? 'bg-[#A3E635]' : 'bg-gray-300'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-black transition-transform ${
                      blockTor ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Block Cloud / Datacenter Proxies Toggle */}
              <div className="flex items-center justify-between p-3 bg-[#FAF4E4] border-2 border-black rounded-xl">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-[#0099FF]" />
                    <span className="text-xs font-mono font-black uppercase text-black">
                      Block Cloud &amp; Datacenter Proxies
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-black/60 mt-0.5">
                    Restricts AWS, DigitalOcean, Hetzner, and OVH datacenter bots from posting fake confessions.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSavingSecurity}
                  onClick={() => handleToggleSecuritySetting('blockProxies', !blockProxies)}
                  className={`w-12 h-6 rounded-full border-2 border-black p-0.5 transition-colors cursor-pointer shrink-0 ${
                    blockProxies ? 'bg-[#A3E635]' : 'bg-gray-300'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-black transition-transform ${
                      blockProxies ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Tor Defense Health Indicator */}
              <div className="p-2.5 bg-black text-[#FFE600] border-2 border-black rounded-xl font-mono text-[11px] flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#A3E635] animate-pulse shrink-0" />
                  <span className="font-bold">Tor Firewall Active: {torStats.torExitsCached} global relays blocked</span>
                </div>
                {torStats.lastTorFetch && (
                  <span className="text-white/60 text-[10px]">
                    Synced: {new Date(torStats.lastTorFetch).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* OPTION 2: CLOUD WEBHOOK (MAKE.COM / ZAPIER) */}
          <form onSubmit={handleSaveAutomation} className="space-y-3">
            <div className="flex items-center justify-between border-b-2 border-black pb-2">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-black" />
                <h3 className="text-sm font-black display-font uppercase tracking-tight text-black">
                  OPTION 2: CLOUD WEBHOOK (MAKE.COM / DISCORD)
                </h3>
              </div>
              <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-gray-100 text-black border border-black">
                FAILOVER POOL
              </span>
            </div>

            <p className="text-xs font-bold text-black/70">
              Route confessions through external webhooks with automatic multi-account failover!
            </p>

            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-mono font-black uppercase text-black">
                    Webhook Pool (Comma-separated)
                  </label>
                  <span className="text-[10px] font-mono font-bold text-black/60">
                    ({parseWebhookPool(webhookUrl).length} active accounts)
                  </span>
                </div>
                {testWebhookStatus && (
                  <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-black text-[#FFE600]">
                    {testWebhookStatus}
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hook.eu1.make.com/account-1-webhook, https://hook.eu1.make.com/account-2-webhook"
                className="w-full bg-[#F8F5EE] border-2 border-black rounded-xl px-3 py-2 text-xs font-mono font-bold text-black placeholder-black/40 focus:outline-none focus:bg-white resize-y"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-black text-black font-mono">
                <input
                  type="checkbox"
                  checked={curationMode !== 'require_approval' && autoPost}
                  disabled={curationMode === 'require_approval'}
                  onChange={(e) => setAutoPost(e.target.checked)}
                  className="rounded border-2 border-black text-black focus:ring-0 accent-black w-4 h-4 disabled:opacity-40"
                />
                <span>
                  {curationMode === 'require_approval'
                    ? 'Auto-dispatch paused (Creator Sign-Off gatekeeper is active)'
                    : 'Auto-dispatch new submissions immediately'}
                </span>
              </label>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                <button
                  type="button"
                  onClick={handleSendTestWebhook}
                  className="px-4 py-2 rounded-xl bg-white border-2 border-black text-black font-black text-xs uppercase shadow-[1.5px_1.5px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px]"
                  title="Test all webhooks in the failover pool"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Test Hooks</span>
                </button>

                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#FFE600] border-2 border-black font-black text-xs uppercase shadow-[1.5px_1.5px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px]"
                >
                  {savedSettingsNotice ? <Check className="w-4 h-4 stroke-[3]" /> : <Check className="w-4 h-4" />}
                  <span>{savedSettingsNotice ? 'Saved!' : 'Save'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: INLINE CONFESSION EDITOR */}
      {editingConfession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="w-full max-w-lg bg-white border-3 sm:border-4 border-black rounded-2xl shadow-[6px_6px_0px_#000] sm:shadow-[8px_8px_0px_#000] p-4 sm:p-6 space-y-3 sm:space-y-4 max-h-[95vh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between border-b-2 border-black pb-2">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5" />
                <h3 className="text-base font-black display-font uppercase tracking-tight text-black">
                  EDIT CONFESSION #{editingConfession.ticketNumber || 1}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingConfession(null)}
                className="p-1 rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="text-xs font-mono font-black uppercase text-black block mb-1">
                  Confession Content (Edit text, typos, or censor names)
                </label>
                <textarea
                  rows={5}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full bg-[#FFFDF2] border-2 border-black rounded-xl p-3 text-sm font-black text-black focus:outline-none focus:bg-white resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-mono font-black uppercase text-black block mb-1">Alias</label>
                  <input
                    type="text"
                    value={editAlias}
                    onChange={(e) => setEditAlias(e.target.value)}
                    className="w-full bg-[#FFFDF2] border-2 border-black rounded-xl p-2 text-xs font-bold text-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-mono font-black uppercase text-black block mb-1">Branch</label>
                  <select
                    value={editBranch}
                    onChange={(e) => setEditBranch(e.target.value as CollegeBranch)}
                    className="w-full bg-[#FFFDF2] border-2 border-black rounded-xl p-2 text-xs font-black text-black focus:outline-none cursor-pointer"
                  >
                    <option value="CAMPUS">CAMPUS</option>
                    <option value="CSE">CSE</option>
                    <option value="AIML">AIML</option>
                    <option value="ECE">ECE</option>
                    <option value="ISE">ISE</option>
                    <option value="MECH">MECH</option>
                    <option value="CIVIL">CIVIL</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-mono font-black uppercase text-black block mb-1">
                    Ticket #
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editTicket}
                    onChange={(e) => setEditTicket(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-[#FFFDF2] border-2 border-black rounded-xl p-2 text-xs font-mono font-black text-black focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t-2 border-black/10">
                <button
                  type="button"
                  onClick={() => setEditingConfession(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 border-2 border-black text-xs font-black uppercase hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#FFE600] border-2 border-black text-xs font-black uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL: POSTER FORENSICS & IDENTITY INTELLIGENCE DOSSIER          */}
      {/* ================================================================ */}
      {selectedDossierConfession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="w-full max-w-2xl bg-[#FAF4E4] border-4 border-black rounded-3xl shadow-[8px_8px_0px_#000] p-3.5 sm:p-6 space-y-4 my-2 sm:my-8 max-h-[96vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b-[3px] border-black pb-3">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#FFE600] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000] shrink-0 text-black">
                  <Eye className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <h3 className="text-lg sm:text-xl font-black comic-font uppercase tracking-wider text-black truncate">
                      POSTER DOSSIER
                    </h3>
                    <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-black text-[#FFE600]">
                      ISSUE #{selectedDossierConfession.ticketNumber || 1}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs font-bold text-black/70 truncate">
                    {selectedDossierConfession.targetBranch} • &ldquo;{selectedDossierConfession.alias}&rdquo;
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDossierConfession(null)}
                className="p-1.5 rounded-xl border-2 border-black bg-white hover:bg-[#FFE600] cursor-pointer shadow-[2px_2px_0px_#000] min-w-[36px] min-h-[36px] flex items-center justify-center shrink-0 ml-2"
              >
                <X className="w-5 h-5 text-black" />
              </button>
            </div>

            {/* Confession Quote Preview */}
            <div className="p-3.5 bg-white border-2 border-black rounded-2xl shadow-[3px_3px_0px_#000]">
              <span className="text-[10px] font-mono font-black uppercase text-black/60 block mb-1">
                CONFESSION CONTENT:
              </span>
              <p className="text-sm font-black text-black leading-snug">
                &ldquo;{selectedDossierConfession.content}&rdquo;
              </p>
              {selectedDossierConfession.originalContent && (
                <p className="mt-1.5 text-xs font-mono font-bold text-amber-900 border-t border-amber-300 pt-1">
                  Raw unredacted: &ldquo;{selectedDossierConfession.originalContent}&rdquo;
                </p>
              )}
            </div>

            {/* SUSPECT MATCH CONFIDENCE RADAR BANNER */}
            <div className="p-3.5 bg-[#FFE600] border-[3px] border-black rounded-2xl shadow-[4px_4px_0px_#000] space-y-1.5">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <span className="text-xs font-mono font-black uppercase text-black flex items-center gap-1.5">
                  <Crosshair className="w-4 h-4 text-[#FF1E6E]" />
                  <span>SUSPECT PINPOINT RADAR:</span>
                  <span className="px-2 py-0.5 rounded bg-black text-[#FFE600] font-black text-xs">
                    {suspectMatchScore}% CONFIDENCE
                  </span>
                </span>
                <span className="text-[11px] font-mono font-black text-black/80">
                  {suspectCorrelatedConfessions.length} DROPS LINKED TO THIS PHONE
                </span>
              </div>
              <p className="text-xs font-bold text-black/85">
                {suspectConfidenceText}
              </p>
            </div>

            {/* SECTION 1: IDENTITY TAGGING & SUSPECT RECOGNITION (ADMIN TOOL) */}
            <div className="p-4 bg-[#FFF9DB] border-3 border-black rounded-2xl shadow-[4px_4px_0px_#000] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-black" />
                  <h4 className="text-xs font-mono font-black uppercase tracking-wider text-black">
                    IDENTIFY THIS POSTER (ADMIN RECOGNITION TAG)
                  </h4>
                </div>
                {tagSaveSuccess && (
                  <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#CCFF00] text-black border border-black animate-bounce">
                    ✓ Tag Saved & Linked to Device!
                  </span>
                )}
              </div>

              <p className="text-xs text-black/80 font-bold">
                Tag this device with their suspected name, roll number, or hostel room. This tag will auto-link to every confession ever posted from this phone!
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-mono font-black uppercase text-black block mb-0.5">
                    Suspect Name / Roll No / Identity
                  </label>
                  <input
                    type="text"
                    value={dossierNameInput}
                    onChange={(e) => setDossierNameInput(e.target.value)}
                    placeholder="e.g. Rahul Sharma (CSE 4th Sem, Hosteler)"
                    className="w-full bg-white border-2 border-black rounded-xl p-2 text-xs font-bold text-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-black uppercase text-black block mb-0.5">
                    Trust / Suspect Status
                  </label>
                  <select
                    value={dossierStatusInput}
                    onChange={(e) => setDossierStatusInput(e.target.value as any)}
                    className="w-full bg-white border-2 border-black rounded-xl p-2 text-xs font-black text-black focus:outline-none cursor-pointer"
                  >
                    <option value="normal">Normal Student</option>
                    <option value="verified">Verified Friend</option>
                    <option value="suspect">Suspect Troll</option>
                    <option value="watchlist">Watchlist / Cooldown</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-mono font-black uppercase text-black block mb-0.5">
                  Private Admin Notes & Clues
                </label>
                <textarea
                  rows={2}
                  value={dossierNotesInput}
                  onChange={(e) => setDossierNotesInput(e.target.value)}
                  placeholder="e.g. Always posts tea about Nescafe, uses Jio 5G, spotted typing near ISE notice board..."
                  className="w-full bg-white border-2 border-black rounded-xl p-2 text-xs font-mono font-bold text-black focus:outline-none resize-none"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveDossierTag}
                disabled={isSavingTag}
                className="w-full py-2 bg-black text-[#FFE600] border-2 border-black rounded-xl font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <UserCheck className="w-4 h-4" />
                <span>{isSavingTag ? 'Saving Identity Tag...' : 'Save Tag & Link to All Posts From This Phone'}</span>
              </button>
            </div>

            {/* SUSPECT TIMELINE & CROSS-CONFESSION RADAR */}
            <div className="p-4 bg-white border-3 border-black rounded-2xl shadow-[4px_4px_0px_#000] space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-black" />
                  <h4 className="text-xs font-mono font-black uppercase tracking-wider text-black">
                    SUSPECT TIMELINE: ALL DROPS FROM THIS PHONE ({suspectCorrelatedConfessions.length})
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const brief = [
                      `=== RNSIT CONFESSIONS SUSPECT DOSSIER BRIEF ===`,
                      `Suspect Name: ${dossierNameInput || selectedDossierConfession.deviceTag?.taggedName || 'Unidentified'}`,
                      `Device Model: ${resolveDisplayDeviceModel(selectedDossierConfession, confessions) || 'Unknown'}`,
                      `Operating System: ${selectedDossierConfession.posterIntelligence?.os || 'Unknown'}`,
                      `Browser: ${selectedDossierConfession.posterIntelligence?.browser || 'Unknown'}`,
                      `Client IP: ${selectedDossierConfession.posterIntelligence?.ip || 'Unknown'}`,
                      `Carrier / ISP: ${selectedDossierConfession.posterIntelligence?.isp || 'Unknown'}`,
                      `Device Token: ${selectedDossierConfession.posterIntelligence?.deviceToken || 'N/A'}`,
                      `Fingerprint: ${selectedDossierConfession.posterIntelligence?.fingerprint || selectedDossierConfession.deviceFingerprint || 'N/A'}`,
                      `Total Confessions Dropped: ${suspectCorrelatedConfessions.length}`,
                      `--- Dropped Confessions Timeline ---`,
                      ...suspectCorrelatedConfessions.map(
                        (sc, i) => `#${sc.ticketNumber || i + 1} (${new Date(sc.createdAt).toLocaleString()} | ${sc.targetBranch}): "${sc.content}"`
                      ),
                      `============================================`,
                    ].join('\n');
                    navigator.clipboard.writeText(brief);
                    alert('Copied full forensic suspect dossier to clipboard!');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#FFE600] hover:bg-[#FFD700] text-black border border-black font-mono font-black text-[10px] cursor-pointer shadow-[1px_1px_0px_#000] inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Full Suspect Brief</span>
                </button>
              </div>

              <p className="text-[11px] font-bold text-black/70">
                Cross-referencing all confessions dropped from this hardware signature reveals the poster's branch, semester, complaints, and exact identity.
              </p>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {suspectCorrelatedConfessions.map((sc) => (
                  <div
                    key={sc.id}
                    className={`p-2.5 rounded-xl border-2 border-black text-xs ${
                      sc.id === selectedDossierConfession.id ? 'bg-[#FFF9DB] border-black ring-2 ring-[#FFE600]' : 'bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-black/60 mb-1">
                      <span className="font-black text-black">
                        #{sc.ticketNumber || 1} • {sc.targetBranch} • "{sc.alias}"
                      </span>
                      <span>{new Date(sc.createdAt).toLocaleDateString()} {new Date(sc.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <p className="font-bold text-black text-xs leading-snug">
                      "{sc.content}"
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* SUSPECT TIMEOUT & BAN ACTION CENTER */}
            <div className="p-4 bg-[#FFE5EC] border-3 border-black rounded-2xl shadow-[4px_4px_0px_#000] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ban className="w-4 h-4 text-[#FF2A4D]" />
                  <h4 className="text-xs font-mono font-black uppercase tracking-wider text-black">
                    HARDWARE TIMEOUT & RESTRICTION
                  </h4>
                </div>
                {selectedDossierConfession.deviceTimeout && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FF1E6E] text-white font-mono font-black text-[10px] animate-pulse">
                    <Ban className="w-3 h-3" />
                    <span>DEVICE IS TIMED OUT</span>
                  </span>
                )}
              </div>

              {selectedDossierConfession.deviceTimeout ? (
                <div className="p-3 bg-white border-2 border-black rounded-xl space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-1 font-mono text-xs">
                    <span className="font-black text-red-600 inline-flex items-center gap-1">
                      {selectedDossierConfession.deviceTimeout.mode === 'shadow' ? <Ghost className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                      <span>Mode: {selectedDossierConfession.deviceTimeout.mode === 'shadow' ? 'SHADOWBAN QUARANTINE' : 'HARD TIMEOUT'}</span>
                    </span>
                    <span className="font-bold text-black/70">
                      {selectedDossierConfession.deviceTimeout.remainingMinutes ? `${selectedDossierConfession.deviceTimeout.remainingMinutes}m remaining` : 'Active'}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-black">
                    <strong>Reason:</strong> &ldquo;{selectedDossierConfession.deviceTimeout.reason}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleRevokeTimeout({
                        timeoutId: selectedDossierConfession.deviceTimeout?.id,
                        fingerprint: selectedDossierConfession.posterIntelligence?.fingerprint || selectedDossierConfession.deviceFingerprint,
                        deviceToken: selectedDossierConfession.posterIntelligence?.deviceToken,
                        ip: selectedDossierConfession.posterIntelligence?.ip,
                      })
                    }
                    className="w-full py-2 bg-[#A3E635] hover:bg-lime-300 text-black border-2 border-black rounded-xl font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Revoke Timeout &amp; Unban Suspect Now</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenTimeoutModal(selectedDossierConfession);
                    }}
                    className="w-full py-2 bg-[#FF2A4D] hover:bg-red-700 text-white border-2 border-black rounded-xl font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Ban className="w-4 h-4" />
                    <span>Issue Hardware Timeout</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTimeoutModalConfession(selectedDossierConfession);
                      setTimeoutMode('shadow');
                      setTimeoutDuration(10080); // 7 days shadowban
                      setTimeoutReason('Campus Conduct Shadow Quarantine');
                    }}
                    className="w-full py-2 bg-purple-900 hover:bg-purple-950 text-[#FFE600] border-2 border-black rounded-xl font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Ghost / Shadowban Suspect</span>
                  </button>
                </div>
              )}
            </div>

            {/* SECTION 2: HARDWARE & DEVICE PROFILE */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-black uppercase text-black border-b-2 border-black/20 pb-1">
                <Smartphone className="w-4 h-4 text-black" />
                <span>Hardware & Device Fingerprint Profile</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                <div className="p-2.5 bg-gray-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-black/60 uppercase block font-bold">Device Model</span>
                  <span className="font-black text-black text-xs block">
                    {resolveDisplayDeviceModel(selectedDossierConfession, confessions) || (selectedDossierConfession.posterIntelligence?.deviceModel || 'Mobile / PC')}
                  </span>
                </div>

                <div className="p-2.5 bg-gray-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-black/60 uppercase block font-bold">Operating System</span>
                  <span className="font-black text-black text-xs block">
                    {selectedDossierConfession.posterIntelligence?.os || 'Unknown OS'}
                  </span>
                </div>

                <div className={`p-2.5 border-2 border-black rounded-xl space-y-0.5 ${selectedDossierConfession.posterIntelligence?.isInstagramBrowser ? 'bg-pink-100 border-[#FF007F]' : 'bg-gray-50'}`}>
                  <span className="text-[10px] text-black/60 uppercase block font-bold">Browser Environment</span>
                  <span className="font-black text-black text-xs block flex items-center gap-1">
                    {selectedDossierConfession.posterIntelligence?.isInstagramBrowser && <InstagramIcon className="w-3 h-3 text-[#FF007F]" />}
                    {selectedDossierConfession.posterIntelligence?.browser || 'Web Browser'}
                  </span>
                </div>

                <div className="p-2.5 bg-gray-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-black/60 uppercase block font-bold">Screen & Viewport</span>
                  <span className="font-black text-black text-xs block">
                    {selectedDossierConfession.posterIntelligence?.screenResolution || 'Standard Display'}
                  </span>
                </div>

                <div className="p-2.5 bg-gray-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-black/60 uppercase block font-bold">GPU Graphics Chip</span>
                  <span className="font-black text-black text-[11px] block truncate" title={selectedDossierConfession.posterIntelligence?.gpuRenderer}>
                    {selectedDossierConfession.posterIntelligence?.gpuRenderer || 'Standard WebGL'}
                  </span>
                </div>

                <div className="p-2.5 bg-gray-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-black/60 uppercase block font-bold">Hardware Specs</span>
                  <span className="font-black text-black text-xs block">
                    {selectedDossierConfession.posterIntelligence?.hardwareConcurrency || 2} Cores {selectedDossierConfession.posterIntelligence?.deviceMemoryGB ? `• ${selectedDossierConfession.posterIntelligence.deviceMemoryGB}GB RAM` : ''}
                  </span>
                </div>

                {selectedDossierConfession.posterIntelligence?.batteryLevel !== undefined && (
                  <div className="p-2.5 bg-[#FFFDF2] border-2 border-black rounded-xl space-y-0.5">
                    <span className="text-[10px] text-black/60 uppercase block font-bold">Battery at Submission</span>
                    <span className="font-black text-black text-xs inline-flex items-center gap-1">
                      {selectedDossierConfession.posterIntelligence.isCharging ? (
                        <BatteryCharging className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Battery className="w-3.5 h-3.5 text-emerald-700" />
                      )}
                      <span>
                        {selectedDossierConfession.posterIntelligence.batteryLevel}% {selectedDossierConfession.posterIntelligence.isCharging ? '(Charging)' : '(Unplugged)'}
                      </span>
                    </span>
                  </div>
                )}

                {(selectedDossierConfession.posterIntelligence?.networkSpeedMbps !== undefined || selectedDossierConfession.posterIntelligence?.networkRttMs !== undefined) && (
                  <div className="p-2.5 bg-gray-50 border-2 border-black rounded-xl space-y-0.5">
                    <span className="text-[10px] text-black/60 uppercase block font-bold">Network Connection</span>
                    <span className="font-black text-black text-xs block">
                      {selectedDossierConfession.posterIntelligence.networkSpeedMbps ? `${selectedDossierConfession.posterIntelligence.networkSpeedMbps} Mbps` : ''}
                      {selectedDossierConfession.posterIntelligence.networkRttMs ? ` • ${selectedDossierConfession.posterIntelligence.networkRttMs}ms ping` : ''}
                    </span>
                  </div>
                )}

                {selectedDossierConfession.posterIntelligence?.audioFingerprint && (
                  <div className="p-2.5 bg-purple-50 border-2 border-black rounded-xl space-y-0.5">
                    <span className="text-[10px] text-black/60 uppercase block font-bold">Audio DSP Hardware Signature</span>
                    <span className="font-black text-black text-xs block truncate font-mono" title="Silent Web Audio API DSP Hardware Signature">
                      {selectedDossierConfession.posterIntelligence.audioFingerprint}
                    </span>
                  </div>
                )}
              </div>

              {/* Unique Tokens */}
              <div className="p-2.5 bg-slate-100 border-2 border-black rounded-xl text-[11px] font-mono space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-bold text-black/70">Persistent Device Token:</span>
                  <span className="font-black text-black bg-white px-1.5 py-0.5 rounded border border-black/40">
                    {selectedDossierConfession.posterIntelligence?.deviceToken || 'N/A'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-bold text-black/70">Hardware Fingerprint Hash:</span>
                  <span className="font-black text-black bg-white px-1.5 py-0.5 rounded border border-black/40">
                    {selectedDossierConfession.posterIntelligence?.fingerprint || selectedDossierConfession.deviceFingerprint || 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            {/* SECTION 3: NETWORK, IP & REFERRAL SIGNALS */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-black uppercase text-black border-b-2 border-black/20 pb-1">
                <Globe className="w-4 h-4 text-black" />
                <span>Network & Location Telemetry</span>
              </div>

              {/* Tor Exit Relay Warning Alert */}
              {(selectedDossierConfession.posterIntelligence?.isTor || (selectedDossierConfession.posterIntelligence?.ip && isTorIp(selectedDossierConfession.posterIntelligence.ip)) || selectedDossierConfession.posterIntelligence?.isp?.toLowerCase().includes('tor')) && (
                <div className="p-3 bg-black text-[#FFE600] border-2 border-black rounded-xl font-mono text-xs shadow-[2px_2px_0px_#000]">
                  <div className="flex items-center gap-2 font-black text-sm text-[#FF1E6E]">
                    <ShieldAlert className="w-4 h-4" />
                    <span>DARKNET / TOR ANONYMITY RELAY DETECTED</span>
                  </div>
                  <p className="mt-1 text-white/90">
                    This confession passed through the decentralized Tor onion routing network (exit relay IP: <span className="text-[#FFE600] font-black">{selectedDossierConfession.posterIntelligence?.ip}</span>).
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                <div className="p-3 bg-blue-50 border-2 border-black rounded-xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-blue-900 font-bold uppercase">Client IP Address</span>
                    {selectedDossierConfession.posterIntelligence?.ip && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(selectedDossierConfession.posterIntelligence?.ip || '');
                          setCopiedIp(true);
                          setTimeout(() => setCopiedIp(false), 2000);
                        }}
                        className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-200 hover:bg-blue-300 text-blue-900 cursor-pointer"
                      >
                        {copiedIp ? 'Copied!' : 'Copy IP'}
                      </button>
                    )}
                  </div>
                  <span className="font-black text-black text-sm block">
                    {selectedDossierConfession.posterIntelligence?.ip || '127.0.0.1 (Local / Proxied)'}
                  </span>
                  {(() => {
                    const carrier = resolveDisplaySimCarrier(selectedDossierConfession.posterIntelligence);
                    return (
                      <div className="pt-1 space-y-0.5">
                        {carrier && (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] ${carrier.badgeClass}`}>
                            {carrier.isSim ? <Radio className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
                            <span>{carrier.label}</span>
                          </span>
                        )}
                        <span className="text-[10px] text-blue-800 font-bold block">
                          ISP / ASN: {selectedDossierConfession.posterIntelligence?.isp || 'Bangalore / Regional Provider'}
                          {selectedDossierConfession.posterIntelligence?.asn ? ` (${selectedDossierConfession.posterIntelligence.asn})` : ''}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                <div className="p-3 bg-gray-50 border-2 border-black rounded-xl space-y-1">
                  <span className="text-[10px] text-black/60 font-bold uppercase block">Referral Traffic Origin</span>
                  <span className="font-black text-black text-xs block truncate" title={selectedDossierConfession.posterIntelligence?.referrer}>
                    {selectedDossierConfession.posterIntelligence?.referrer || (selectedDossierConfession.posterIntelligence?.isInstagramBrowser ? 'Instagram Story / Bio link' : 'Direct Website Visit')}
                  </span>
                  <span className="text-[10px] text-black/60 font-bold block">
                    Timezone: {selectedDossierConfession.posterIntelligence?.timezone || 'Asia/Kolkata'}
                  </span>
                </div>
              </div>
            </div>

            {/* SECTION 4: BEHAVIORAL & TYPING FORENSICS */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-black uppercase text-black border-b-2 border-black/20 pb-1">
                <Clock className="w-4 h-4 text-black" />
                <span>Behavioral Drafting Telemetry</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                <div className="p-2.5 bg-amber-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-amber-900 font-bold uppercase block">Drafting Dwell Time</span>
                  <span className="font-black text-black text-xs block">
                    {selectedDossierConfession.posterIntelligence?.timeSpentDraftingSec
                      ? `${selectedDossierConfession.posterIntelligence.timeSpentDraftingSec} Seconds`
                      : 'Organic Speed'}
                  </span>
                </div>

                <div className="p-2.5 bg-amber-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-amber-900 font-bold uppercase block">Input Method</span>
                  <span className="font-black text-black text-xs inline-flex items-center gap-1">
                    {selectedDossierConfession.posterIntelligence?.wasPasted ? (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Clipboard Paste</span>
                      </>
                    ) : (
                      <>
                        <PenLine className="w-3 h-3" />
                        <span>Organic Key-by-Key</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="p-2.5 bg-amber-50 border-2 border-black rounded-xl space-y-0.5">
                  <span className="text-[10px] text-amber-900 font-bold uppercase block">Exact Timestamp</span>
                  <span className="font-black text-black text-[11px] block">
                    {new Date(selectedDossierConfession.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            </div>

            {/* SECTION 5: PHONE POSTING HISTORY & CROSS-CONFESSION TRACKING */}
            <div className="p-4 bg-purple-50 border-2 border-black rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-purple-900" />
                  <h4 className="text-xs font-mono font-black uppercase text-purple-950">
                    DEVICE SUBMISSION FOOTPRINT (CROSS-POST LINKER)
                  </h4>
                </div>
                <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-purple-200 text-purple-950 border border-purple-400">
                  {selectedDossierConfession.posterIntelligence?.submissionCountFromDevice ||
                    (selectedDossierConfession.deviceFingerprint ? (deviceCounts.get(selectedDossierConfession.deviceFingerprint) || 1) : 1)}{' '}
                  Total Drops
                </span>
              </div>

              <p className="text-xs font-bold text-purple-900/80">
                This exact phone has submitted{' '}
                <span className="font-black text-black underline">
                  {selectedDossierConfession.posterIntelligence?.submissionCountFromDevice ||
                    (selectedDossierConfession.deviceFingerprint ? (deviceCounts.get(selectedDossierConfession.deviceFingerprint) || 1) : 1)}
                </span>{' '}
                confession(s) across campus.
              </p>

              {/* Other tickets dropped by this device */}
              {selectedDossierConfession.posterIntelligence?.otherTicketNumbers &&
                selectedDossierConfession.posterIntelligence.otherTicketNumbers.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs font-mono font-bold text-black/70">Other Tickets:</span>
                    {selectedDossierConfession.posterIntelligence.otherTicketNumbers.map((tk) => (
                      <span
                        key={tk}
                        className="px-2 py-0.5 rounded bg-white border border-black font-mono font-black text-xs text-black shadow-[1px_1px_0px_#000]"
                      >
                        #{tk}
                      </span>
                    ))}
                  </div>
                )}

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const fp = selectedDossierConfession.posterIntelligence?.fingerprint || selectedDossierConfession.deviceFingerprint || '';
                    if (fp) {
                      setSearchQ(fp);
                      setSelectedDossierConfession(null);
                    }
                  }}
                  className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white border-2 border-black rounded-xl font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] cursor-pointer"
                >
                  Filter Main Feed For This Phone Only
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end pt-2 border-t-2 border-black/10">
              <button
                type="button"
                onClick={() => setSelectedDossierConfession(null)}
                className="px-5 py-2 rounded-xl bg-black text-[#FFE600] border-2 border-black font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL: QUICK SUSPECT HARDWARE TIMEOUT & RESTRICTION DIALOG        */}
      {/* ================================================================ */}
      {timeoutModalConfession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="w-full max-w-lg bg-[#FAF4E4] border-4 border-black rounded-3xl shadow-[8px_8px_0px_#000] p-4 sm:p-6 space-y-4 my-4 max-h-[95vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b-[3px] border-black pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#FF1E6E] border-2 border-black flex items-center justify-center text-white shadow-[2px_2px_0px_#000] shrink-0">
                  <Timer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black comic-font uppercase tracking-wider text-black">
                    TIMEOUT SUSPECT DEVICE
                  </h3>
                  <p className="text-xs font-bold text-black/70">
                    Apply hardware submission restriction for issue #{timeoutModalConfession.ticketNumber || 1}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTimeoutModalConfession(null)}
                className="p-1.5 rounded-xl border-2 border-black bg-white hover:bg-[#FFE600] cursor-pointer shadow-[2px_2px_0px_#000]"
              >
                <X className="w-5 h-5 text-black" />
              </button>
            </div>

            {/* Target Preview */}
            <div className="p-3 bg-white border-2 border-black rounded-xl space-y-1 shadow-[2px_2px_0px_#000]">
              <span className="text-[10px] font-mono font-black uppercase text-black/60 block">
                TARGET CONFESSION:
              </span>
              <p className="text-xs font-black text-black leading-snug">
                &ldquo;{timeoutModalConfession.content}&rdquo;
              </p>
              <div className="flex items-center gap-2.5 pt-1 flex-wrap text-[11px] font-mono font-bold text-black/70">
                <span className="inline-flex items-center gap-1"><Smartphone className="w-3 h-3" /> {resolveDisplayDeviceModel(timeoutModalConfession, confessions) || 'Student Device'}</span>
                {timeoutModalConfession.posterIntelligence?.ip && (
                  <span className="inline-flex items-center gap-1"><Globe className="w-3 h-3" /> {timeoutModalConfession.posterIntelligence.ip}</span>
                )}
                {timeoutModalConfession.deviceTag?.taggedName && (
                  <span className="inline-flex items-center gap-1"><UserCheck className="w-3 h-3" /> {timeoutModalConfession.deviceTag.taggedName}</span>
                )}
              </div>
            </div>

            {/* Mode Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono font-black uppercase text-black block">
                TIMEOUT ENFORCEMENT MODE:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTimeoutMode('hard')}
                  className={`p-2.5 rounded-xl border-2 border-black font-mono font-black text-xs uppercase text-left transition cursor-pointer flex flex-col gap-1 ${
                    timeoutMode === 'hard'
                      ? 'bg-[#FF1E6E] text-white shadow-[2px_2px_0px_#000]'
                      : 'bg-white text-black hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <Ban className="w-3.5 h-3.5" />
                    <span>Hard Timeout</span>
                  </span>
                  <span className="text-[10px] font-normal opacity-90">
                    Explicitly rejects submissions with cooldown timer
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTimeoutMode('shadow')}
                  className={`p-2.5 rounded-xl border-2 border-black font-mono font-black text-xs uppercase text-left transition cursor-pointer flex flex-col gap-1 ${
                    timeoutMode === 'shadow'
                      ? 'bg-purple-900 text-[#FFE600] shadow-[2px_2px_0px_#000]'
                      : 'bg-white text-black hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <Ghost className="w-3.5 h-3.5" />
                    <span>Shadow Timeout</span>
                  </span>
                  <span className="text-[10px] font-normal opacity-90">
                    Silently quarantines post away from feed &amp; IG
                  </span>
                </button>
              </div>
            </div>

            {/* Duration Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono font-black uppercase text-black block">
                TIMEOUT DURATION:
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {[
                  { label: '1 Hour', mins: 60 },
                  { label: '6 Hours', mins: 360 },
                  { label: '24 Hours', mins: 1440 },
                  { label: '7 Days', mins: 10080 },
                  { label: 'Permanent', mins: 525600 },
                ].map((preset) => (
                  <button
                    key={preset.mins}
                    type="button"
                    onClick={() => setTimeoutDuration(preset.mins)}
                    className={`py-2 px-1 rounded-xl border-2 border-black font-mono font-black text-xs text-center transition cursor-pointer ${
                      timeoutDuration === preset.mins
                        ? 'bg-[#FFE600] text-black shadow-[2px_2px_0px_#000]'
                        : 'bg-white text-black hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reason Presets */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono font-black uppercase text-black block">
                TIMEOUT REASON:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Harassment or Bullying',
                  'Targeting specific students / defamation',
                  'Kannada slurs / vulgar abuse',
                  'Toxic spam / terminal flooding',
                  'Campus Guidelines Violation',
                ].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setTimeoutReason(r)}
                    className={`text-[10px] font-mono font-bold px-2 py-1 rounded-lg border border-black cursor-pointer ${
                      timeoutReason === r
                        ? 'bg-black text-[#FFE600]'
                        : 'bg-slate-100 text-black hover:bg-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={timeoutReason}
                onChange={(e) => setTimeoutReason(e.target.value)}
                placeholder="Custom reason description..."
                className="w-full bg-white border-2 border-black rounded-xl p-2 text-xs font-bold text-black focus:outline-none mt-1"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t-2 border-black/10">
              <button
                type="button"
                onClick={() => setTimeoutModalConfession(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 border-2 border-black font-mono font-black text-xs uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyTimeout}
                disabled={isApplyingTimeout}
                className="px-5 py-2 rounded-xl bg-[#FF2A4D] hover:bg-red-700 text-white border-2 border-black font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Ban className="w-4 h-4" />
                <span>{isApplyingTimeout ? 'Applying Timeout...' : 'Apply Timeout & Restrict Device'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
