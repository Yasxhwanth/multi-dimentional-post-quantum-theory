import React, { useState, useEffect, useRef } from 'react';
import type { CollegeBranch, Confession, AISettings } from '../types';
import { BRANCH_CONFIGS } from '../services/branchService';
import { BRANCH_STICKERS, type BranchStickerItem } from '../services/branchStickers';
import {
  sanitizeConfession,
  checkSubmissionRateLimit,
  recordSubmissionSuccess,
  hasAdminThreatOrHarassment,
} from '../services/securityEngine';
import {
  getDeviceFingerprint,
  getPersistentDeviceToken,
  getPosterIntelligence,
  checkDeviceSubmissionVelocity,
  recordDeviceSubmissionSuccess,
} from '../services/deviceFingerprint';
import { extractConfessionMood } from '../services/aiEngine';
import { evaluateConfession } from '../services/aiCurationEngine';
import { dispatchToInstagram, generateStoryCardSvg } from '../services/instagramAutoPoster';
import { soundFX } from '../services/soundEffects';
import { setBrowserThemeColor } from '../services/themeColorSync';
import { getNextTicketNumber, getCurrentTicketNumber, saveConfessionToServer } from '../services/storage';
import confetti from 'canvas-confetti';
import {
  RubberStampVerified,
  StickerComicBurst,
  StickerHoloSeal,
  StickerMaskedHero,
  getBranchStickerCluster,
} from './TicketStickers';
import { BranchIcon, StickerIcon } from './BranchIcon';
import {
  Send,
  Smile,
  Sparkles,
  Check,
  AlertTriangle,
  ShieldCheck,
  User,
  Download,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
  Star,
} from 'lucide-react';

interface BranchConfessionTerminalProps {
  onSubmit: (confession: Confession) => void;
  settings: AISettings;
  onOpenShareModal?: (confession: Confession) => void;
  confessions?: Confession[];
  prefilledContent?: string;
  onClearPrefilledContent?: () => void;
  doomMode?: boolean;
}

export const BranchConfessionTerminal: React.FC<BranchConfessionTerminalProps> = ({
  onSubmit,
  settings,
  confessions: _confessions = [],
  prefilledContent,
  onClearPrefilledContent,
  doomMode = false,
}) => {
  const [selectedBranch, setSelectedBranch] = useState<CollegeBranch>(() => {
    try {
      const savedBranch = sessionStorage.getItem('rnsit_confession_draft_branch');
      if (savedBranch && savedBranch in BRANCH_CONFIGS) return savedBranch as CollegeBranch;
    } catch {}
    return 'CAMPUS';
  });
  const [content, setContent] = useState(() => {
    try {
      return sessionStorage.getItem('rnsit_confession_draft') || '';
    } catch {
      return '';
    }
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showFlash, setShowFlash] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [securityWarning, setSecurityWarning] = useState<string | null>(null);
  const [redactionNotice, setRedactionNotice] = useState<string | null>(null);
  const [showStickerDrawer, setShowStickerDrawer] = useState(false);
  const [dispatchedConfession, setDispatchedConfession] = useState<Confession | null>(null);
  const [activeTicketNumber, setActiveTicketNumber] = useState<number>(() => getCurrentTicketNumber());
  const [branchAnimKey, setBranchAnimKey] = useState<number>(0);
  const [postStage, setPostStage] = useState<'idle' | 'stamping' | 'ejecting'>('idle');
  const [postedSealNumber, setPostedSealNumber] = useState<number>(1);
  const [cardTilt, setCardTilt] = useState<{ rx: number; ry: number; gx: number; gy: number }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 50,
  });
  const [asmrEnabled, setAsmrEnabled] = useState<boolean>(() => soundFX.enabled);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dwellStartTimeRef = useRef<number>(Date.now());
  const wasPastedRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      localStorage.removeItem('rnsit_user_banned');
    } catch {}
  }, []);

  useEffect(() => {
    if (prefilledContent && prefilledContent.trim()) {
      setContent(prefilledContent.trim());
      setSecurityWarning(null);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
      onClearPrefilledContent?.();
    }
  }, [prefilledContent, onClearPrefilledContent]);

  const activeBranch = BRANCH_CONFIGS[selectedBranch] || BRANCH_CONFIGS.CAMPUS;
  const branchStickers = BRANCH_STICKERS[selectedBranch] || BRANCH_STICKERS.CAMPUS;
  const displayTicketNumber = activeTicketNumber;
  const stickerCluster = getBranchStickerCluster(selectedBranch, doomMode);

  useEffect(() => {
    setBrowserThemeColor(activeBranch.color || '#FFE600');
  }, [selectedBranch, activeBranch.color]);

  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const t = setInterval(
      () =>
        setCooldownRemaining((p) => {
          if (p <= 1) {
            clearInterval(t);
            return 0;
          }
          return p - 1;
        }),
      1000
    );
    return () => clearInterval(t);
  }, [cooldownRemaining]);

  useEffect(() => {
    try {
      sessionStorage.setItem('rnsit_confession_draft', content);
      sessionStorage.setItem('rnsit_confession_draft_branch', selectedBranch);
    } catch {}
  }, [content, selectedBranch]);

  useEffect(() => {
    if (textareaRef.current) {
      const minH = typeof window !== 'undefined' && window.innerWidth < 640 ? 115 : 155;
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.max(minH, textareaRef.current.scrollHeight)}px`;
    }
  }, [content]);

  const handleBranchSelect = (branch: CollegeBranch) => {
    soundFX.playCardSnap();
    navigator.vibrate?.(12);
    setSelectedBranch(branch);
    setBranchAnimKey((k) => k + 1);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 10;
    const rx = -(py - 0.5) * 10;
    setCardTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const handleCardMouseLeave = () => {
    setCardTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const handleAddPunchline = (s: BranchStickerItem) => {
    soundFX.playPop();
    navigator.vibrate?.(20);
    setContent((p) => (p ? `${p} ${s.punchline}` : s.punchline));
    setShowStickerDrawer(false);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = content.trim();
    if (isSubmitting || cooldownRemaining > 0) return;
    setSecurityWarning(null);
    setRedactionNotice(null);

    if (!text) {
      soundFX.playPop();
      navigator.vibrate?.([80, 50, 80]);
      setSecurityWarning('Type your confession onto the card before minting!');
      return;
    }

    if (hasAdminThreatOrHarassment(text)) {
      soundFX.playPop();
      setSecurityWarning('Prohibited content: Extreme profanity, sexual violence, and admin threats are strictly blocked.');
      return;
    }

    const deviceFp = await getDeviceFingerprint();

    try {
      const tokenCheck = getPersistentDeviceToken();
      const checkRes = await fetch(
        `/api/device/timeout-status?deviceToken=${encodeURIComponent(tokenCheck)}&fingerprint=${encodeURIComponent(deviceFp)}`
      );
      if (checkRes.ok) {
        const timeoutData = await checkRes.json();
        if (timeoutData.timedOut && timeoutData.timeout?.mode !== 'shadow') {
          const remainingMin = timeoutData.remainingMinutes || 1;
          const displayTime =
            remainingMin >= 60 ? `${Math.floor(remainingMin / 60)}h ${remainingMin % 60}m` : `${remainingMin} minutes`;
          soundFX.playPop();
          setSecurityWarning(
            `Device Timeout Active: Moderators placed your phone on cooldown (${displayTime} remaining). Reason: ${timeoutData.timeout?.reason || 'Campus conduct cooldown'}.`
          );
          return;
        }
      }
    } catch {}

    const fpCheck = checkDeviceSubmissionVelocity(deviceFp);
    if (!fpCheck.allowed) {
      soundFX.playPop();
      setSecurityWarning(fpCheck.reason || 'Please wait before submitting.');
      if (fpCheck.remainingSeconds > 0) setCooldownRemaining(fpCheck.remainingSeconds);
      return;
    }

    const rateCheck = checkSubmissionRateLimit(text);
    if (!rateCheck.allowed) {
      soundFX.playPop();
      setSecurityWarning(rateCheck.reason || 'Please wait before submitting.');
      if (rateCheck.remainingSeconds > 0) setCooldownRemaining(rateCheck.remainingSeconds);
      return;
    }

    const mode = settings.curationMode || 'smart_filter';
    const isFilterOff = mode === 'off';
    const enableRedaction = settings.autoRedactPII !== false && !isFilterOff;

    const scan = sanitizeConfession(text, settings.bannedWords, enableRedaction);
    if (!scan.isSafe) {
      soundFX.playPop();
      navigator.vibrate?.([80, 50, 80]);
      setSecurityWarning(scan.blockReason || 'Flagged by safety filter.');
      return;
    }

    const finalContent = scan.sanitizedText.trim();
    const minChars = isFilterOff ? 1 : settings.minCharacterLength || 15;
    const curation = evaluateConfession(finalContent, selectedBranch, mode, minChars);

    if (mode === 'smart_filter' && curation.decision === 'REJECT') {
      soundFX.playPop();
      navigator.vibrate?.([80, 50, 80]);
      if (curation.category === 'spam_too_short') {
        setSecurityWarning(`Too short (${finalContent.length} chars). AI filter requires at least ${minChars} characters.`);
      } else {
        setSecurityWarning(curation.reason);
      }
      return;
    }

    setIsSubmitting(true);
    setSecurityWarning(null);

    try {
      if (scan.totalRedactions > 0 && enableRedaction) {
        setRedactionNotice(`Auto-masked ${scan.totalRedactions} private identifiers.`);
      }
      const mood = extractConfessionMood(finalContent);

      const assignedTicketNumber = activeTicketNumber || getNextTicketNumber();
      setActiveTicketNumber(assignedTicketNumber + 1);
      try {
        localStorage.setItem('rnsit_ticket_counter_v1', String(assignedTicketNumber + 1));
      } catch {}

      const timeSpentDraftingSec = Math.max(1, Math.round((Date.now() - dwellStartTimeRef.current) / 1000));
      const posterIntel = await getPosterIntelligence({
        timeSpentDraftingSec,
        wasPasted: wasPastedRef.current,
      });

      const confession: Confession = {
        id: `confess-${Date.now()}`,
        ticketNumber: assignedTicketNumber,
        deviceFingerprint: deviceFp,
        posterIntelligence: posterIntel,
        content: finalContent,
        originalContent: text !== finalContent ? text : undefined,
        alias: 'Anonymous Hero',
        avatarEmoji: activeBranch.emoji,
        theme: 'midnight',
        targetBranch: selectedBranch,
        tags: [`#${selectedBranch}`, '#RNSIT', '#CampusTea'],
        mood: mood.mood,
        safety: {
          cleared: scan.isSafe,
          score: scan.threatLevel === 'clean' ? 1.0 : 0.8,
          piiRedactedCount: scan.totalRedactions,
        },
        curationScore: isFilterOff ? undefined : curation.score,
        curationReason: isFilterOff ? undefined : curation.reason,
        curationDecision: isFilterOff ? 'AUTO_POST' : curation.decision,
        reactions: { fahhhh: 1, cooked: 0, downbad: 0, real: 1, redflag: 0, spilled: 1 },
        userReactions: { fahhhh: true },
        aiComments: [],
        whispers: [],
        createdAt: new Date().toISOString(),
        views: 1,
        isQueuedForInsta: true,
        isPostedToInsta: false,
        instagramPostStatus: 'queued',
      };

      setPostedSealNumber(assignedTicketNumber);
      setPostStage('stamping');
      soundFX.playPunchStamp();
      navigator.vibrate?.([30, 40, 70]);

      const networkTask = (async () => {
        let serverDecision = confession.curationDecision;
        try {
          const savedServerConfession = await saveConfessionToServer(confession);
          if (savedServerConfession) {
            confession.id = savedServerConfession.id || confession.id;
            confession.ticketNumber = savedServerConfession.ticketNumber || confession.ticketNumber;
            if (savedServerConfession.curationDecision) {
              serverDecision = savedServerConfession.curationDecision;
              confession.curationDecision = savedServerConfession.curationDecision;
            }
            if (savedServerConfession.curationReason) {
              confession.curationReason = savedServerConfession.curationReason;
            }
          }
        } catch (err: any) {
          if (err?.status || err?.message?.includes('Timeout') || err?.message?.includes('cooldown')) {
            throw err;
          }
          console.warn('[Terminal] Could not save to central server:', err);
        }

        const isHeldSussy = serverDecision === 'HOLD_FOR_APPROVAL' || curation.decision === 'HOLD_FOR_APPROVAL';
        const shouldAutoPost =
          settings.autoPostToInstagram !== false &&
          !confession.isShadowbanned &&
          (mode === 'off' || (!isHeldSussy && (mode === 'auto_all' || curation.decision === 'AUTO_POST')));

        if (isHeldSussy) {
          confession.isQueuedForInsta = true;
          confession.isPostedToInsta = false;
          confession.instagramPostStatus = 'queued';
        }

        onSubmit(confession);

        if (shouldAutoPost) {
          try {
            const res = await dispatchToInstagram(confession, settings);
            confession.instagramPostId = res.postId;
            if (res.ticketNumber) {
              confession.ticketNumber = res.ticketNumber;
              setActiveTicketNumber(res.ticketNumber + 1);
              try {
                localStorage.setItem('rnsit_ticket_counter_v1', String(res.ticketNumber + 1));
              } catch {}
            }
            if (res.success && (res.destination === 'webhook' || res.destination === 'meta_api')) {
              confession.isPostedToInsta = true;
              confession.isQueuedForInsta = false;
              confession.instagramPostStatus = 'posted';
              saveConfessionToServer(confession).catch(() => {});
            }
          } catch (igErr) {
            console.warn('[Terminal] Auto-post network issue; preserved in queue:', igErr);
          }
        }
      })();

      await new Promise((resolve) => setTimeout(resolve, 680));
      setPostStage('ejecting');
      soundFX.playReceiptTear();
      setTimeout(() => soundFX.playChime(), 165);

      const burstColors = doomMode
        ? ['#00FF66', '#9A3412', '#143D23', '#D97706']
        : [activeBranch.color, '#FFE600', '#FF1E6E', '#00E5FF', '#22C55E'];
      confetti({
        particleCount: 90,
        spread: 100,
        origin: { y: 0.58 },
        colors: burstColors,
      });

      setTimeout(() => setShowFlash(true), 180);
      setTimeout(() => setShowFlash(false), 540);
      await new Promise((resolve) => setTimeout(resolve, 600));

      try {
        await Promise.race([networkTask, new Promise((resolve) => setTimeout(resolve, 2500))]);
      } catch (err: any) {
        if (err?.status || err?.message?.includes('Timeout') || err?.message?.includes('cooldown')) {
          setSecurityWarning(err.message);
          if (typeof err?.retryAfterSec === 'number' && err.retryAfterSec > 0) {
            setCooldownRemaining(err.retryAfterSec);
          }
          setPostStage('idle');
          setIsSubmitting(false);
          return;
        }
      }

      recordSubmissionSuccess(text);
      recordDeviceSubmissionSuccess(deviceFp);
      setCooldownRemaining(45);

      setPostStage('idle');
      setIsSubmitting(false);
      setDispatchedConfession(confession);
      setContent('');
      setBranchAnimKey((k) => k + 1);
      try {
        sessionStorage.removeItem('rnsit_confession_draft');
      } catch {}
      dwellStartTimeRef.current = Date.now();
      wasPastedRef.current = false;
    } catch {
      setSecurityWarning('Failed to submit confession. Please try again.');
    } finally {
      setPostStage('idle');
      setIsSubmitting(false);
    }
  };

  const teaEnergyPct = Math.min(100, Math.round((content.trim().length / 180) * 100));
  const isDarkBranch = ['ECE', 'MECH', 'CIVIL', 'CAMPUS'].includes(selectedBranch);
  const liveSfxWord =
    postStage !== 'idle'
      ? 'KRAK-THOOM!'
      : content.length > 140
        ? 'SPICY!!'
        : content.length > 40
          ? 'SCRIBBLE!'
          : content.length > 0
            ? 'TAP-TAP!'
            : 'SHHH...';

  return (
    <div className="w-full select-none">
      {showFlash && <div className="fixed inset-0 z-50 bg-white pointer-events-none animate-screen-flash" />}

      {/* ==================================================================== */}
      {/* COLLECTOR VAULT DARK COMIC STAGE                                     */}
      {/* ==================================================================== */}
      <div
        className={`w-full text-white relative px-2.5 py-3.5 sm:px-6 sm:py-5 rounded-2xl sm:rounded-3xl border-4 border-black shadow-[8px_8px_0px_#0A0A0A] comic-halftone-dark ${
          doomMode ? '-rotate-[0.65deg]' : ''
        }`}
        style={{
          backgroundColor: doomMode ? '#052E16' : '#0D0F18',
          overflow: 'visible',
        }}
      >
        {/* ---- TOP VAULT HEADER ---- */}
        <div className="flex items-center justify-between pb-2.5 sm:pb-3 mb-2 border-b-2 border-white/15">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full animate-pulse bg-[#00E5FF] border border-black" />
            <span className="comic-font text-lg sm:text-2xl tracking-wider uppercase text-[#FFE600]">
              RNSIT COMIX VAULT
            </span>
            <span className="hidden sm:inline-block px-2 py-0.5 bg-[#FF1E6E] text-white border border-black font-mono font-black text-[9px] uppercase tracking-widest">
              SLAB SERIES
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !asmrEnabled;
                setAsmrEnabled(next);
                soundFX.setEnabled(next);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-mono font-black uppercase cursor-pointer transition-all active:scale-95 ${
                asmrEnabled
                  ? 'bg-[#FFE600]/20 border-[#FFE600]/60 text-[#FFE600]'
                  : 'bg-white/5 border-white/20 text-white/45'
              }`}
            >
              {asmrEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              <span className="hidden min-[360px]:inline">SFX</span>
            </button>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/10 border border-white/40 flex items-center justify-center">
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/90" />
            </div>
          </div>
        </div>

        {/* ---- BRANCH ISSUE TABS ---- */}
        <div className="relative z-10 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1.5 mb-1">
          {(Object.keys(BRANCH_CONFIGS) as CollegeBranch[]).map((bk) => {
            const cfg = BRANCH_CONFIGS[bk];
            const isSelected = selectedBranch === bk;
            const darkBg = ['ECE', 'MECH', 'CIVIL', 'CAMPUS'].includes(bk);
            return (
              <button
                key={bk}
                type="button"
                onClick={() => handleBranchSelect(bk)}
                style={{ backgroundColor: isSelected ? cfg.color : undefined }}
                className={`shrink-0 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-black uppercase whitespace-nowrap cursor-pointer transition-all duration-150 ${
                  isSelected
                    ? `${darkBg ? 'text-white' : 'text-black'} scale-105 -translate-y-0.5 border-2 border-black shadow-[3px_3px_0px_#FFE600]`
                    : 'bg-white/10 text-white/75 hover:bg-white/20 border border-white/15'
                }`}
              >
                <BranchIcon name={cfg.icon} className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" />
                <span>{cfg.name}</span>
              </button>
            );
          })}
        </div>

        {/* Alerts */}
        {securityWarning && (
          <div className="mt-2 p-2.5 bg-[#FF2A4D] text-white rounded-xl border-2 border-black font-mono font-black text-xs flex items-center justify-between gap-2 animate-shake">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#FFE600] shrink-0" />
              <span>{securityWarning}</span>
            </div>
            <button type="button" onClick={() => setSecurityWarning(null)} className="px-1 font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}
        {redactionNotice && (
          <div className="mt-2 p-2.5 bg-[#FFE600] text-black rounded-xl border-2 border-black font-mono font-black text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-black shrink-0" />
              <span>{redactionNotice}</span>
            </div>
            <button type="button" onClick={() => setRedactionNotice(null)} className="px-1 font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* ================================================================== */}
        {/* 3D HOLOGRAPHIC GRADED COMIC COLLECTOR SLAB STAGE                   */}
        {/* ================================================================== */}
        <div
          onMouseMove={handleCardMouseMove}
          onMouseLeave={handleCardMouseLeave}
          className="relative z-20 flex justify-center pt-6 pb-8 sm:pt-9 sm:pb-11 overflow-visible"
          style={{ perspective: '1200px' }}
        >
          <div
            key={`slab-${branchAnimKey}`}
            className={`relative w-full max-w-[375px] min-[400px]:max-w-[420px] sm:max-w-[500px] ${
              postStage === 'ejecting'
                ? 'animate-receipt-eject pointer-events-none'
                : postStage === 'stamping'
                  ? 'animate-ticket-kick pointer-events-none'
                  : 'animate-ticket-slam'
            }`}
            style={{
              overflow: 'visible',
              transform:
                postStage !== 'idle' || (cardTilt.rx === 0 && cardTilt.ry === 0)
                  ? undefined
                  : `rotateX(${cardTilt.rx}deg) rotateY(${cardTilt.ry}deg)`,
              transition:
                cardTilt.rx === 0 && cardTilt.ry === 0
                  ? 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'transform 0.08s ease-out',
              transformStyle: 'preserve-3d',
            }}
          >
            {/* OUTER COLLECTOR SLAB CASE (Vibrant Rainbow Prism Frame + Bolts) */}
            <div
              className="relative p-2.5 sm:p-3.5 rounded-2xl border-[4px] border-black overflow-visible"
              style={{
                background: doomMode
                  ? 'linear-gradient(135deg, #00FF66 0%, #00E5FF 35%, #7C3AED 70%, #FFE600 100%)'
                  : 'linear-gradient(135deg, #00E5FF 0%, #FFE600 34%, #FF1E6E 68%, #A855F7 100%)',
                boxShadow: `${7 - cardTilt.ry * 0.7}px ${7 + cardTilt.rx * 0.7}px 0px #000`,
              }}
            >
              {/* 4 Corner Slab Rivets */}
              <span className="hidden sm:block absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-black/35 border border-black/50" />
              <span className="hidden sm:block absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-black/35 border border-black/50" />
              <span className="hidden sm:block absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full bg-black/35 border border-black/50" />
              <span className="hidden sm:block absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-black/35 border border-black/50" />

              {/* Holographic Prism Sheen Tracking Cursor */}
              <div
                className="hidden sm:block absolute inset-0 pointer-events-none rounded-2xl z-30 opacity-45 mix-blend-overlay"
                style={{
                  background: `radial-gradient(circle at ${cardTilt.gx}% ${cardTilt.gy}%, rgba(255,255,255,0.95) 0%, rgba(0,229,255,0.35) 28%, rgba(255,30,110,0.25) 55%, transparent 75%)`,
                }}
              />

              {/* Holographic Laser Scan & Mint Stamp During Submit */}
              {postStage !== 'idle' && (
                <>
                  <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none z-40">
                    <div
                      className="w-full h-full animate-thermal-scan"
                      style={{
                        background:
                          'linear-gradient(180deg, transparent 0%, rgba(0,229,255,0.25) 40%, rgba(255,30,110,0.5) 52%, rgba(255,230,0,0.5) 60%, transparent 100%)',
                      }}
                    />
                  </div>
                  <div
                    className="pointer-events-none z-40"
                    style={{ position: 'absolute', top: '52%', left: '50%' }}
                  >
                    <div className="animate-giant-stamp">
                      <StickerComicBurst text={`MINT #${postedSealNumber}`} fill="#FFE600" size={142} />
                    </div>
                  </div>
                </>
              )}

              {/* Die-Cut Comic Stickers Clinging to the Graded Slab */}
              <div
                onClick={() => {
                  soundFX.playStickerPeel();
                  navigator.vibrate?.(10);
                }}
                className="animate-sticker-a hover:scale-125 transition-transform cursor-pointer absolute -top-5 -left-3 sm:-top-7 sm:-left-5 scale-[0.74] sm:scale-100 z-50"
              >
                {stickerCluster.topLeft}
              </div>
              <div
                onClick={() => {
                  soundFX.playStickerPeel();
                  navigator.vibrate?.(10);
                }}
                className="animate-sticker-b hover:scale-125 transition-transform cursor-pointer absolute -top-5 -right-2.5 sm:-top-6 sm:-right-4 scale-[0.74] sm:scale-100 z-50 flex items-start"
              >
                {stickerCluster.topRight}
              </div>
              <div
                onClick={() => {
                  soundFX.playStickerPeel();
                  navigator.vibrate?.(10);
                }}
                className="animate-sticker-a hover:scale-125 transition-transform cursor-pointer absolute top-[44%] -left-4 sm:-left-6 scale-[0.7] sm:scale-95 z-50"
              >
                <StickerMaskedHero color={activeBranch.color} size={54} className="-rotate-[10deg]" />
              </div>
              <div
                onClick={() => {
                  soundFX.playStickerPeel();
                  navigator.vibrate?.(10);
                }}
                className="animate-sticker-wiggle hover:scale-125 transition-transform cursor-pointer absolute top-[28%] -right-3 sm:-right-4 scale-[0.7] sm:scale-95 z-50"
              >
                {stickerCluster.rightEdge}
              </div>
              <div
                onClick={() => {
                  soundFX.playStickerPeel();
                  navigator.vibrate?.(10);
                }}
                className="animate-sticker-wiggle hover:scale-125 transition-transform cursor-pointer absolute -bottom-4 -left-2.5 sm:-bottom-5 sm:-left-3.5 scale-[0.74] sm:scale-100 z-50"
              >
                {stickerCluster.bottomLeft}
              </div>
              <div
                onClick={() => {
                  soundFX.playStickerPeel();
                  navigator.vibrate?.(10);
                }}
                className="animate-sticker-b hover:scale-125 transition-transform cursor-pointer absolute -bottom-4 -right-2.5 sm:-bottom-5 sm:-right-3.5 scale-[0.74] sm:scale-100 z-50"
              >
                {stickerCluster.bottomRight}
              </div>

              {/* ============================================================ */}
              {/* 1. GRADED SLAB TOP LABEL (CGC COLLECTOR CREST)               */}
              {/* ============================================================ */}
              <div className="relative z-20 mb-2.5 rounded-xl border-[3.5px] border-black bg-[#0D0F18] text-white overflow-hidden slab-header-grid shadow-[4px_4px_0px_#000]">
                <div className="flex items-stretch justify-between">
                  {/* Gold Grade Crest Box */}
                  <div className="bg-[#FFE600] text-black px-2.5 sm:px-3.5 py-1.5 border-r-[3.5px] border-black flex flex-col items-center justify-center shrink-0">
                    <span className="comic-font text-xl sm:text-2xl leading-none">10.0</span>
                    <span className="font-mono font-black text-[7px] sm:text-[8px] uppercase tracking-wider leading-none mt-0.5 border-t border-black/40 pt-0.5">
                      GEM MINT
                    </span>
                  </div>

                  {/* Issue Masthead & Serial */}
                  <div className="flex-1 px-2.5 py-1.5 text-center flex flex-col justify-center min-w-0">
                    <div className="comic-font text-base sm:text-xl tracking-wider text-white leading-none truncate">
                      RNSIT COMIX • ISSUE #{displayTicketNumber}
                    </div>
                    <div className="font-mono font-bold text-[8px] sm:text-[9px] text-[#00E5FF] uppercase tracking-widest truncate mt-0.5">
                      1ST PRINT • {activeBranch.fullName}
                    </div>
                    <div className="font-mono text-[7px] text-white/45 tracking-[0.2em] uppercase mt-0.5 hidden sm:block">
                      CERT #RNS-2026-{String(displayTicketNumber).padStart(4, '0')}
                    </div>
                  </div>

                  {/* Branch Edition Crest */}
                  <div
                    className="px-2.5 sm:px-3.5 py-1.5 border-l-[3.5px] border-black flex flex-col items-center justify-center shrink-0"
                    style={{
                      backgroundColor: activeBranch.color,
                      color: isDarkBranch ? '#FFFFFF' : '#0A0A0A',
                    }}
                  >
                    <BranchIcon name={activeBranch.icon} className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="font-mono font-black text-[8px] uppercase leading-none mt-1">
                      {activeBranch.name}
                    </span>
                  </div>
                </div>
              </div>

              {/* ============================================================ */}
              {/* 2. INNER COMIC BOOK ISSUE COVER CARD                         */}
              {/* ============================================================ */}
              <div
                className="relative rounded-xl border-[3.5px] border-black text-black overflow-hidden flex flex-col justify-between min-h-[365px] sm:min-h-[455px] p-3 sm:p-4 gap-2.5"
                style={{
                  background: doomMode
                    ? '#EEFFEE'
                    : '#FAF4E4',
                }}
              >
                {/* Radial Action Speed-Lines + Crosshatched Shadow Corners + Halftone Fade */}
                <div className="absolute inset-0 comic-speed-rays pointer-events-none opacity-70" />
                <div className="absolute inset-0 comic-benday-corner pointer-events-none opacity-80" />
                <div
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 w-32 h-32 comic-crosshatch pointer-events-none opacity-45"
                  style={{ clipPath: 'polygon(0 0, 0 100%, 100% 100%)' }}
                />

                {/* A. Comic Cover Title Header Strip */}
                <div className="relative z-20 flex items-center justify-between gap-2 pb-2 border-b-[2.5px] border-black">
                  <div className="bg-[#FFE600] border-[2.5px] border-black px-2 py-1 shadow-[2px_2px_0px_#000] -rotate-2 shrink-0 text-center leading-none">
                    <div className="font-mono font-black text-[7px] uppercase text-black">ISSUE</div>
                    <div className="comic-font text-base sm:text-lg text-[#FF1E6E] leading-none">
                      #{displayTicketNumber}
                    </div>
                  </div>

                  <div className="text-center min-w-0">
                    <div
                      className="comic-font text-xl min-[380px]:text-2xl sm:text-3xl tracking-wider uppercase leading-none text-[#FF1E6E] truncate"
                      style={{
                        WebkitTextStroke: '1px #0A0A0A',
                        textShadow: '2px 2px 0px #00D4FF, 3.5px 3.5px 0px #0A0A0A',
                      }}
                    >
                      SECRET FILES
                    </div>
                    <div className="font-mono font-black text-[8px] sm:text-[9px] uppercase tracking-widest text-black/75">
                      RNSIT ANONYMOUS ARCHIVE
                    </div>
                  </div>

                  <div className="bg-white border-[2.5px] border-black px-1.5 py-1 shadow-[2px_2px_0px_#000] rotate-2 shrink-0 text-center leading-none">
                    <div className="font-mono font-black text-[7px] uppercase text-black">RATED</div>
                    <div className="font-mono font-black text-[10px] sm:text-xs text-[#0A0A0A] flex items-center justify-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-[#FFE600] text-black" />
                      <span>TEA</span>
                    </div>
                  </div>
                </div>

                {/* B. Main Crosshatched Story Splash Panel (Textarea Window) */}
                <div className="relative z-20 flex-1 flex flex-col justify-center bg-white border-[3px] border-black shadow-[4px_4px_0px_#000] p-4 sm:p-6 mt-2">
                  {/* Overlapping Tilted Yellow Narrator Tag */}
                  <div className="absolute -top-3 left-3 bg-[#FFE600] border-2 border-black px-2 py-0.5 font-mono font-black text-[8px] sm:text-[9px] uppercase tracking-wider shadow-[2px_2px_0px_#000] -rotate-1">
                    PANEL 01 • CLASSIFIED DROP
                  </div>

                  {/* Live Reactive Comic Sound-Effect Onomatopoeia */}
                  <div className="absolute -top-3 right-3 bg-[#00D4FF] text-black border-2 border-black px-2 py-0.5 comic-font text-xs sm:text-sm tracking-wider shadow-[2px_2px_0px_#000] rotate-2">
                    {liveSfxWord}
                  </div>

                  {/* Comic Ink Corner L-Brackets */}
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 border-t-2 border-r-2 border-black/40 pointer-events-none" />
                  <span className="absolute bottom-1.5 left-1.5 w-2.5 h-2.5 border-b-2 border-l-2 border-black/40 pointer-events-none" />
                  <span className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b-2 border-r-2 border-black/40 pointer-events-none" />

                  <textarea
                    ref={textareaRef}
                    value={content}
                    readOnly={postStage !== 'idle' || isSubmitting}
                    maxLength={1000}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      if (nextVal.length !== content.length) {
                        soundFX.playTypeKey(nextVal.length < content.length);
                      }
                      setContent(nextVal);
                      if (securityWarning) setSecurityWarning(null);
                    }}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmit();
                      }
                    }}
                    onPaste={() => {
                      wasPastedRef.current = true;
                    }}
                    placeholder={`SPILL YOUR ${selectedBranch} CONFESSION AT RNSIT...\n\n(NO NAMES • NO SNITCHES • 100% ANONYMOUS)`}
                    className="w-full bg-transparent border-none text-center font-black uppercase text-black placeholder:text-black/35 placeholder:font-bold placeholder:text-[11px] sm:placeholder:text-sm leading-relaxed tracking-wide resize-none outline-none break-words pt-1"
                    style={{
                      fontFamily: "'Space Grotesk', sans-serif",
                      fontSize:
                        content.length > 350
                          ? 'clamp(12px, 2.8vw, 15px)'
                          : content.length > 180
                            ? 'clamp(13px, 3.5vw, 18px)'
                            : 'clamp(15px, 4.2vw, 20px)',
                      minHeight: '185px',
                    }}
                  />
                </div>

                {/* D. Bottom Comic Cover Footer (UPC Barcode Box + Holo Prism Seal + Stamp) */}
                <div className="relative z-20 flex items-center justify-between gap-2 pt-1">
                  <div className="bg-white border-[2.5px] border-black px-2 py-1.5 shadow-[3px_3px_0px_#000] w-[108px] sm:w-[132px] shrink-0">
                    <div className="font-mono font-black text-[6.5px] sm:text-[7.5px] uppercase tracking-wider text-black flex justify-between pb-0.5">
                      <span>DIRECT ED.</span>
                      <span>#{String(displayTicketNumber).padStart(3, '0')}</span>
                    </div>
                    <div className="relative overflow-hidden">
                      <div className="ticket-barcode !h-[20px] sm:!h-[24px] w-full" />
                      <div
                        className="absolute inset-y-0 left-0 w-1.5 pointer-events-none animate-barcode-laser"
                        style={{
                          background: 'linear-gradient(90deg, transparent, #00D4FF, #FF1E6E, transparent)',
                        }}
                      />
                    </div>
                    <div className="font-mono font-bold text-[6px] tracking-widest text-black/70 text-center pt-0.5">
                      RNSIT-COMIX-2026
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-center">
                    <StickerHoloSeal size={48} />
                  </div>

                  <div className="scale-[0.58] sm:scale-[0.68] origin-right -my-4 shrink-0">
                    <RubberStampVerified branch={selectedBranch} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================== */}
        {/* HYPE ENERGY METER BAR                                              */}
        {/* ================================================================== */}
        {content.trim().length > 0 && (
          <div className="mb-2.5 sm:mb-3 animate-pop-in">
            <div className="w-full h-1.5 rounded-full bg-white/10 border border-white/20 overflow-hidden">
              <div
                className="h-full w-full origin-left transition-transform duration-150 ease-out rounded-full"
                style={{
                  transform: `scaleX(${Math.max(0.02, teaEnergyPct / 100)})`,
                  background:
                    teaEnergyPct >= 85
                      ? 'linear-gradient(90deg, #FFE600, #FF1E6E, #00E5FF)'
                      : teaEnergyPct >= 45
                        ? 'linear-gradient(90deg, #00E5FF, #FFE600)'
                        : '#00E5FF',
                }}
              />
            </div>
          </div>
        )}

        {/* Autonomous Press Strip */}
        <div className="mb-2 flex items-center justify-center text-center">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/15 font-mono text-[9px] sm:text-[10px] font-bold tracking-wider uppercase text-white/65">
            <Zap className="w-3 h-3 text-[#00E5FF]" />
            <span>Autonomous RNSIT Press • Auto-Minted Live • Zero Human Admin</span>
          </span>
        </div>

        {/* ---- BOTTOM CONTROL BAR ---- */}
        <div className="flex items-center justify-between gap-2 pt-2.5 sm:pt-3 border-t border-white/10">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowStickerDrawer((p) => !p)}
              className="text-white hover:text-[#FFE600] hover:rotate-12 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
              title="Branch Sticker Pack"
            >
              <Smile className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2]" />
              <span className="text-[10px] font-mono font-black uppercase hidden sm:inline">SFX PACK</span>
            </button>
            <span className="font-mono text-[10px] sm:text-xs font-bold text-white/50 tracking-wider flex items-center gap-1.5 truncate">
              {content.trim().length > 0 && <span>{content.trim().length} CHARS</span>}
              {content.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playPop();
                    setContent('');
                    setSecurityWarning(null);
                  }}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white/70 hover:text-white text-[9px] font-black cursor-pointer transition"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>CLEAR</span>
                </button>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isSubmitting || postStage !== 'idle' || cooldownRemaining > 0}
            className={`relative overflow-hidden comic-font text-lg sm:text-2xl tracking-wider px-5 sm:px-7 py-2 rounded-lg border-[3px] border-black shadow-[4px_4px_0px_#000] hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50 transition-all cursor-pointer flex items-center gap-2 group shrink-0 ${
              doomMode
                ? 'bg-[#00FF66] text-black hover:shadow-[5px_5px_0px_#7C3AED] hover:bg-[#FFE600]'
                : 'bg-[#FFE600] text-black hover:shadow-[5px_5px_0px_#FF1E6E] hover:bg-[#00E5FF]'
            }`}
          >
            <div className="hidden sm:block absolute inset-0 w-1/2 bg-white/50 pointer-events-none animate-shimmer-sweep" />
            <Send className="w-4 h-4 stroke-[2.5] relative z-10" />
            <span className="relative z-10">
              {postStage === 'stamping'
                ? 'GRADING...'
                : postStage === 'ejecting'
                  ? 'MINTING!'
                  : isSubmitting
                    ? 'SENDING...'
                    : cooldownRemaining > 0
                      ? `WAIT ${cooldownRemaining}s`
                      : 'MINT & DROP!'}
            </span>
          </button>
        </div>

        {/* ---- STICKER DRAWER ---- */}
        {showStickerDrawer && (
          <div className="absolute inset-x-0 bottom-0 z-50 bg-[#181A24] rounded-t-3xl border-t-2 border-x-2 border-black p-4 sm:p-5 shadow-[0_-12px_30px_rgba(0,0,0,0.8)] animate-drawer-spring">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="font-mono font-black text-xs sm:text-sm text-white uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FFE600]" />
                {activeBranch.name} COMIC STICKER PACK
              </span>
              <button
                type="button"
                onClick={() => setShowStickerDrawer(false)}
                className="w-7 h-7 rounded-full bg-white/10 text-white/80 hover:text-white flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-[11px] text-white/50 font-mono pt-2 pb-2.5">
              Tap a punchline sticker to drop it onto your card:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 max-h-[50dvh] sm:max-h-56 overflow-y-auto pr-1">
              {branchStickers.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleAddPunchline(s)}
                  className={`p-2 sm:p-2.5 rounded-xl border-2 border-black text-left flex flex-col justify-between shadow-[2px_2px_0px_#000] cursor-pointer transition-all active:scale-95 hover:-translate-y-1 ${s.bg} ${s.textColor}`}
                >
                  <div className="flex items-center justify-between">
                    <StickerIcon id={s.id} className="w-5 h-5" />
                    <span className="font-mono text-[7px] uppercase px-1 py-0.5 rounded border border-black bg-white/70 font-black text-black">
                      {s.shape}
                    </span>
                  </div>
                  <div className="pt-1.5 sm:pt-2">
                    <span className="font-mono text-[9px] font-black uppercase tracking-tight block leading-tight">
                      {s.tag}
                    </span>
                    <span className="font-mono text-[7px] opacity-80 truncate block pt-0.5">{s.subtext}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* SUCCESS MODAL: CARD MINTED!                                          */}
      {/* ==================================================================== */}
      {dispatchedConfession && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4 animate-backdrop-fade">
          <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto bg-[#FFFDF0] border-4 border-black rounded-2xl p-4 sm:p-5 shadow-[8px_8px_0px_#00E5FF] space-y-3 animate-neo-pop">
            <div className="flex items-center justify-between pb-2 border-b-[3px] border-black">
              <div className="flex items-center gap-2">
                <span className="bg-[#FFE600] border-2 border-black px-2 py-0.5 comic-font text-lg text-black">
                  10.0 MINTED!
                </span>
                <span className="font-mono font-black text-xs text-black uppercase">
                  #{dispatchedConfession.ticketNumber || activeTicketNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDispatchedConfession(null);
                  setPostStage('idle');
                  setIsSubmitting(false);
                  setBranchAnimKey((k) => k + 1);
                }}
                className="w-7 h-7 rounded-lg bg-white border-2 border-black font-black text-xs flex items-center justify-center shadow-[2px_2px_0px_#000] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl border-[3px] border-black overflow-hidden shadow-[4px_4px_0px_#000] bg-[#0D0F18] flex items-center justify-center p-2 max-h-[340px]">
              <img
                src={generateStoryCardSvg(dispatchedConfession, settings.instagramHandle)}
                alt="RNSIT Graded Comic Card"
                className="w-full h-auto max-h-[320px] object-contain rounded-lg"
              />
            </div>

            <div className="space-y-2">
              {dispatchedConfession.isPostedToInsta ? (
                <div className="p-2.5 bg-[#22C55E] border-[2.5px] border-black rounded-xl flex items-center justify-center gap-2 shadow-[2px_2px_0px_#000]">
                  <Check className="w-4 h-4 text-black stroke-[3]" />
                  <span className="font-mono font-black text-xs text-black uppercase">
                    PUBLISHED TO COMIC FEED!
                  </span>
                </div>
              ) : (
                <div className="p-2.5 bg-[#00E5FF] border-[2.5px] border-black rounded-xl flex items-center justify-center gap-2 shadow-[2px_2px_0px_#000]">
                  <ShieldCheck className="w-4 h-4 text-black stroke-[2.5]" />
                  <span className="font-mono font-black text-xs text-black uppercase">
                    QUEUED IN COLLECTOR VAULT
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={generateStoryCardSvg(dispatchedConfession, settings.instagramHandle)}
                  download={`rnsit-comic-card-${dispatchedConfession.ticketNumber || '1'}.svg`}
                  className="py-2.5 px-3 rounded-xl bg-white border-[2.5px] border-black font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 shadow-[3px_3px_0px_#000] hover:bg-slate-100 transition cursor-pointer text-black"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>SAVE CARD</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setDispatchedConfession(null);
                    setPostStage('idle');
                    setIsSubmitting(false);
                    setBranchAnimKey((k) => k + 1);
                    setTimeout(() => textareaRef.current?.focus(), 60);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#FFE600] border-[2.5px] border-black font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 shadow-[3px_3px_0px_#000] hover:bg-[#00E5FF] transition cursor-pointer text-black"
                >
                  <span>MINT ANOTHER</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
