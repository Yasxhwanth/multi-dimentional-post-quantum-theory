import React, { useState, useEffect, useRef, lazy, Suspense, Component, type ErrorInfo, type ReactNode } from 'react';
import type { Confession, AISettings } from './types';
import {
  getSavedConfessions,
  saveConfessions,
  getSavedSettings,
  saveSettings,
  syncConfessionsDualStorage,
} from './services/storage';
import {
  verifyAdminPin,
  isSessionAdminActive,
  clearAdminSession,
} from './services/securityEngine';
import { Navbar } from './components/Navbar';
import { BranchConfessionTerminal } from './components/BranchConfessionTerminal';
import { soundFX } from './services/soundEffects';
import { setBrowserThemeColor } from './services/themeColorSync';
import {
  StickerMaskedHero,
  StickerBoombox,
  StickerComicUFO,
  StickerChaiCup,
  StickerSprayCan,
} from './components/TicketStickers';
import { ComicPageBackdrop } from './components/ComicPageBackdrop';
import { DOOM_PREVIEW_EVENT, syncDoomPreviewFromUrl } from './config/theme';
import {
  DoomsdayTakeover,
  DoomMaskSticker,
  type DoomBurnPhase,
} from './components/DoomsdayTakeover';
import { DoomGreenFire } from './components/DoomGreenFire';
import {
  BookOpen,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Lightbulb,
  Flame,
  AlertTriangle,
  RotateCcw,
  ArrowLeft,
} from 'lucide-react';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (err) {
      try {
        const lastReload = Number(sessionStorage.getItem('rnsit_chunk_reload_at') || '0');
        if (Date.now() - lastReload > 10000) {
          sessionStorage.setItem('rnsit_chunk_reload_at', String(Date.now()));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch {}
      throw err;
    }
  });
}

class AdminErrorBoundary extends Component<
  { children: ReactNode; onExitAdmin: () => void },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: ReactNode; onExitAdmin: () => void }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected admin dashboard render error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AdminErrorBoundary] Caught render crash:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 sm:p-8 bg-white border-4 border-black shadow-[6px_6px_0px_#000] space-y-4 text-black max-w-xl mx-auto">
          <div className="text-xl font-black uppercase flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-[#FF2A4D]" />
            <span>Admin HQ Render Recovery</span>
          </div>
          <p className="text-xs font-mono font-bold bg-[#FFF4E0] border-2 border-black p-3 break-words">
            {this.state.errorMessage}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#FFE600] border-2 border-black font-mono font-black text-xs uppercase shadow-[2px_2px_0px_#000] cursor-pointer inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Hard Reload</span>
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                this.props.onExitAdmin();
              }}
              className="px-4 py-2 bg-black text-white border-2 border-black font-mono font-black text-xs uppercase cursor-pointer inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Comic Page</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AdminDashboard = lazyWithRetry(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const InstagramStudioModal = lazyWithRetry(() =>
  import('./components/InstagramStudioModal').then((m) => ({ default: m.InstagramStudioModal }))
);
const SuggestionModal = lazyWithRetry(() =>
  import('./components/SuggestionModal').then((m) => ({ default: m.SuggestionModal }))
);
const CassetteTapeDeck = lazyWithRetry(() =>
  import('./components/CassetteTapeDeck').then((m) => ({ default: m.CassetteTapeDeck }))
);

interface ClickSpark {
  id: number;
  x: number;
  y: number;
  word: string;
  color: string;
}

const COMIC_SPARKS = [
  { word: 'POW!', color: '#FFE600' },
  { word: 'ZAP!', color: '#00E5FF' },
  { word: 'BAM!', color: '#FF1E6E' },
  { word: 'TEA!', color: '#22C55E' },
  { word: 'SHH!', color: '#A855F7' },
];

export const App: React.FC = () => {
  const [confessions, setConfessions] = useState<Confession[]>(() => getSavedConfessions());
  const [totalDrops, setTotalDrops] = useState<number>(() => getSavedConfessions().length);
  const [settings, setSettings] = useState<AISettings>(() => getSavedSettings());
  const [isAdminView, setIsAdminView] = useState(false);
  const [shareConfession, setShareConfession] = useState<Confession | null>(null);
  const [showSuggestionModal, setShowSuggestionModal] = useState(false);
  const [prefilledConfession, setPrefilledConfession] = useState<string>('');
  const [clickSparks, setClickSparks] = useState<ClickSpark[]>([]);
  const [doomPreviewEnabled, setDoomPreviewEnabled] = useState<boolean>(() => syncDoomPreviewFromUrl());
  const [burnPhase, setBurnPhase] = useState<DoomBurnPhase>('idle');
  const burnRevealRef = useRef<HTMLDivElement | null>(null);
  const scrollSyncRef = useRef<HTMLDivElement | null>(null);

  const isDoomBurning = doomPreviewEnabled && burnPhase === 'burning' && !isAdminView;
  const isDoomVisualActive = doomPreviewEnabled && burnPhase === 'burned' && !isAdminView;

  useEffect(() => {
    const onToggle = (e: Event) => {
      const enabled = Boolean((e as CustomEvent)?.detail?.enabled);
      setDoomPreviewEnabled(enabled);
      if (!enabled) setBurnPhase('idle');
    };
    window.addEventListener(DOOM_PREVIEW_EVENT, onToggle);
    return () => window.removeEventListener(DOOM_PREVIEW_EVENT, onToggle);
  }, []);

  useEffect(() => {
    if (!isDoomBurning) return;
    const syncScroll = () => {
      if (!scrollSyncRef.current) return;
      const y = window.scrollY;
      scrollSyncRef.current.style.transform = y > 0 ? `translate3d(0, -${y}px, 0)` : 'none';
    };
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, [isDoomBurning]);

  const spawnClickSpark = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isAdminView) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'BUTTON') return;
    const id = Date.now() + Math.random();
    const pick = COMIC_SPARKS[Math.floor(Math.random() * COMIC_SPARKS.length)];
    setClickSparks((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY, ...pick }]);
    setTimeout(() => {
      setClickSparks((prev) => prev.filter((s) => s.id !== id));
    }, 620);
  };

  const handleRedirectToConfession = (text: string) => {
    setShowSuggestionModal(false);
    setPrefilledConfession(text);
  };

  useEffect(() => {
    const runSync = () => {
      const activeAdminToken = isSessionAdminActive()
        ? (sessionStorage.getItem('aura_admin_session_token') || settings.adminPasscode || undefined)
        : undefined;
      syncConfessionsDualStorage(activeAdminToken).then((result) => {
        if (typeof result.total === 'number' && result.total > 0) {
          setTotalDrops(result.total);
        }
        if (result.isAdmin && result.confessions && result.confessions.length > 0) {
          setIsAdminView(true);
          setConfessions(result.confessions);
        }
      });
    };

    const syncTimer = setTimeout(runSync, isSessionAdminActive() ? 0 : 750);

    const handleFocusSync = () => {
      const token = isSessionAdminActive()
        ? (sessionStorage.getItem('aura_admin_session_token') || settings.adminPasscode || undefined)
        : undefined;
      syncConfessionsDualStorage(token).then((result) => {
        if (typeof result.total === 'number' && result.total > 0) {
          setTotalDrops(result.total);
        }
        if (result.isAdmin && result.syncedWithServer && result.confessions.length > 0) {
          setConfessions(result.confessions);
        }
      });
    };
    window.addEventListener('focus', handleFocusSync);

    return () => {
      clearTimeout(syncTimer);
      window.removeEventListener('focus', handleFocusSync);
    };
  }, []);

  const updateConfessions = (newList: Confession[]) => {
    setConfessions(newList);
    setTotalDrops((prev) => Math.max(prev, newList.length));
    saveConfessions(newList);
  };

  const handleUpdateSettings = (newSettings: AISettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleAddConfession = (newConfession: Confession) => {
    const updated = [newConfession, ...confessions];
    setConfessions(updated);
    setTotalDrops((prev) => prev + 1);
    saveConfessions(updated);
  };

  const handleSecretAdminTrigger = async () => {
    const pin = prompt('Passcode:');
    if (pin === null) return;

    const result = await verifyAdminPin(pin, settings.adminPasscode || undefined);
    if (result.success) {
      soundFX.playChime();
      setIsAdminView(true);
      syncConfessionsDualStorage(result.token).then((res) => {
        if (res.confessions && res.confessions.length > 0) {
          updateConfessions(res.confessions);
        }
      });
    } else {
      soundFX.playPop();
      alert(result.error || 'Access Denied: Incorrect PIN');
    }
  };

  const handleExitAdmin = () => {
    clearAdminSession();
    setIsAdminView(false);
    if (window.location.search.includes('admin') || window.location.hash.includes('admin')) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  };

  useEffect(() => {
    setBrowserThemeColor(isAdminView ? '#121212' : isDoomVisualActive ? '#141B14' : '#FFE600');
  }, [isAdminView, isDoomVisualActive]);

  const renderStage = (useDoomVisuals: boolean, isOverlay = false) => (
    <div
      onPointerDown={isOverlay ? undefined : spawnClickSpark}
      className={`min-h-[100dvh] flex flex-col relative overflow-x-hidden ${
        useDoomVisuals ? 'bg-[#1D1612] text-[#E6DDD0]' : 'bg-[#FFFDF5] text-[#0A0A0A]'
      }`}
    >
      {/* Full-Bleed Multi-Panel Comic Book Page Backdrop */}
      <ComicPageBackdrop doomMode={useDoomVisuals} />
      {/* Floating Kinetic Comic Sound Sparks */}
      {!isOverlay &&
        clickSparks.map((spark) => (
          <div
            key={spark.id}
            style={{ left: spark.x, top: spark.y, backgroundColor: spark.color }}
            className="fixed z-50 pointer-events-none select-none px-2 py-0.5 border-2 border-black comic-font text-base text-black shadow-[2px_2px_0px_#000] animate-click-spark"
          >
            {spark.word}
          </div>
        ))}

      <Navbar
        instagramHandle={settings.instagramHandle}
        totalConfessions={totalDrops}
        onSecretAdminTrigger={handleSecretAdminTrigger}
        doomMode={useDoomVisuals}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-2.5 sm:px-6 pt-4 sm:pt-6 pb-16 space-y-5 relative z-10">
        {isAdminView ? (
          <AdminErrorBoundary onExitAdmin={handleExitAdmin}>
            <Suspense
              fallback={
                <div className="p-8 text-center bg-white border-4 border-black shadow-[6px_6px_0px_#000] font-mono font-black text-sm">
                  LOADING ADMIN HQ...
                </div>
              }
            >
              <AdminDashboard
                confessions={confessions}
                settings={settings}
                onUpdateConfessions={updateConfessions}
                onUpdateSettings={handleUpdateSettings}
                onOpenShareModal={(c) => setShareConfession(c)}
                onExitAdmin={handleExitAdmin}
              />
            </Suspense>
          </AdminErrorBoundary>
        ) : (
          <>
            {/* AUTHENTIC COMIC BOOK COVER MASTHEAD */}
            <section
              className={`relative comic-panel overflow-hidden p-3.5 sm:p-5 animate-hero-slap ${
                useDoomVisuals ? 'bg-[#072A18] text-[#D8FFE6]' : 'bg-[#FAF4E4]'
              }`}
            >
              {useDoomVisuals && !isOverlay && <DoomGreenFire />}

              {/* Crosshatched Ink Shadow Corners + Ben-Day Corner Fade */}
              <div aria-hidden="true" className="absolute inset-0 comic-benday-corner pointer-events-none" />
              <div aria-hidden="true" className="absolute top-0 right-0 w-36 h-36 comic-crosshatch pointer-events-none opacity-65" style={{ clipPath: 'polygon(100% 0, 0 0, 100% 100%)' }} />

              {/* Top Publisher Bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b-[3px] border-black">
                <span className="comic-narrator-box px-2.5 py-0.5 font-mono font-black text-[10px] sm:text-xs uppercase tracking-wider inline-flex items-center gap-1.5 text-black">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{useDoomVisuals ? 'MEANWHILE IN DOOMSTADT, RNSIT...' : 'MEANWHILE AT RNSIT, CHANNASANDRA...'}</span>
                </span>
                <span className="bg-black text-[#FFE600] px-2.5 py-0.5 font-mono font-black text-[10px] uppercase tracking-widest">
                  {useDoomVisuals ? 'SECRET WARS • ISSUE #DOOM' : '4-COLOR OFFSET • 100% ANON'}
                </span>
              </div>

              {/* Cover Grid: Corner Box | Series Masthead | Comics Code Authority Seal */}
              <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-5">
                {/* Classic Corner Box with Hero/Doom Bust */}
                <div className="hidden sm:flex flex-col items-center bg-white text-black border-[3px] border-black shadow-[4px_4px_0px_#000] p-1.5 shrink-0 w-24">
                  <div className={`w-full font-mono font-black text-[9px] text-center py-0.5 ${useDoomVisuals ? 'bg-black text-[#00FF66]' : 'bg-black text-[#FFE600]'}`}>
                    {useDoomVisuals ? 'DOOM • #01' : 'RNSIT • #01'}
                  </div>
                  <div className="py-1">
                    {useDoomVisuals ? (
                      <DoomMaskSticker size={52} />
                    ) : (
                      <StickerMaskedHero color="#00D4FF" size={50} />
                    )}
                  </div>
                  <div className="w-full border-t-2 border-black font-mono font-black text-[8px] text-center pt-0.5 uppercase">
                    {useDoomVisuals ? 'DOOMSDAY' : '1ST PRINT'}
                  </div>
                </div>

                {/* Center Cover Title */}
                <div className="flex-1 text-center">
                  <div className={`inline-block border-[2.5px] border-black px-2.5 py-0.5 font-mono font-black text-[9px] sm:text-[10px] uppercase tracking-[0.2em] shadow-[2px_2px_0px_#000] -rotate-1 mb-1 text-black ${useDoomVisuals ? 'bg-[#00FF66]' : 'bg-[#FFE600]'}`}>
                    {useDoomVisuals ? 'DOOM RULES THE ARCHIVE' : 'THE UNCANNY & UNFILTERED'}
                  </div>
                  <h1
                    className={`comic-font text-[38px] min-[380px]:text-[48px] sm:text-[68px] leading-[0.88] tracking-wider uppercase select-none ${
                      useDoomVisuals
                        ? 'text-[#00FF66] animate-doom-fire'
                        : 'text-[#FFE600] animate-cyber-glitch'
                    }`}
                    style={{ WebkitTextStroke: '2.2px #0A0A0A' }}
                  >
                    RNSIT CONFESSIONS
                  </h1>
                  <p className="mt-2 inline-block bg-white text-black border-[2.5px] border-black px-3 py-0.5 font-mono font-black text-[10px] sm:text-xs uppercase tracking-wider shadow-[3px_3px_0px_#000]">
                    {useDoomVisuals ? 'LATVERIA EDITION • ANONYMOUS COMIC COLLECTOR SERIES' : "CHANNASANDRA'S ANONYMOUS COMIC COLLECTOR SERIES"}
                  </p>
                </div>

                {/* Comics Code Authority Seal */}
                <div className="hidden md:flex flex-col items-center justify-center bg-white text-black border-[3px] border-black shadow-[4px_4px_0px_#000] p-2 shrink-0 w-24 text-center rotate-2">
                  <div className="font-mono font-black text-[7px] uppercase tracking-tight border-b border-black pb-0.5 w-full">
                    {useDoomVisuals ? 'DECREED BY' : 'APPROVED BY'}
                  </div>
                  <ShieldCheck className={`w-7 h-7 my-1 ${useDoomVisuals ? 'text-[#16A34A]' : 'text-[#0A0A0A]'}`} strokeWidth={2.5} />
                  <div className="font-mono font-black text-[8px] uppercase leading-tight">
                    {useDoomVisuals ? 'LATVERIA CODE' : 'RNSIT TEA CODE'}
                  </div>
                </div>
              </div>
            </section>

            {/* 3D HOLOGRAPHIC GRADED COMIC CARD TERMINAL */}
            <BranchConfessionTerminal
              onSubmit={handleAddConfession}
              settings={settings}
              onOpenShareModal={(c) => setShareConfession(c)}
              confessions={confessions}
              prefilledContent={prefilledConfession}
              onClearPrefilledContent={() => setPrefilledConfession('')}
              doomMode={useDoomVisuals}
            />

            {/* BOTTOM 2-PANEL COMIC STRIP */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
              <div className="lg:col-span-5 comic-panel bg-[#FAF4E4] p-4 flex flex-col justify-between gap-3 relative overflow-hidden">
                <div aria-hidden="true" className="absolute bottom-0 right-0 w-24 h-24 comic-crosshatch pointer-events-none opacity-60" />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="comic-narrator-box px-2 py-0.5 font-mono font-black text-[10px] uppercase">
                    HOW THIS COMIC WORKS
                  </span>
                  <span className="bg-black text-[#FFE600] px-1.5 py-0.5 font-mono font-black text-[10px]">3 PANELS</span>
                </div>
                <div className="relative z-10 grid grid-cols-3 gap-2">
                  <div className="border-[2.5px] border-black bg-white p-2 text-center shadow-[3px_3px_0px_#000] flex flex-col items-center">
                    <MessageSquare className="w-5 h-5 text-[#FF1E6E]" strokeWidth={2.5} />
                    <div className="comic-font text-sm text-black mt-1">1. THINK</div>
                    <p className="font-mono text-[9px] font-bold text-black/75 leading-tight">
                      Pick branch &amp; write tea
                    </p>
                  </div>
                  <div className="border-[2.5px] border-black bg-[#E0F7FF] p-2 text-center shadow-[3px_3px_0px_#000] flex flex-col items-center">
                    <ShieldCheck className="w-5 h-5 text-black" strokeWidth={2.5} />
                    <div className="comic-font text-sm text-black mt-1">2. INK-SCRUB</div>
                    <p className="font-mono text-[9px] font-bold text-black/80 leading-tight">
                      AI masks phone &amp; USN
                    </p>
                  </div>
                  <div className="border-[2.5px] border-black bg-[#FFE600] p-2 text-center shadow-[3px_3px_0px_#000] flex flex-col items-center">
                    <Sparkles className="w-5 h-5 text-black" strokeWidth={2.5} />
                    <div className="comic-font text-sm text-black mt-1">3. PRINT!</div>
                    <p className="font-mono text-[9px] font-bold text-black/80 leading-tight">
                      Graded issue + IG drop
                    </p>
                  </div>
                </div>
              </div>

              <div
                className={`lg:col-span-7 comic-panel p-5 relative overflow-hidden flex flex-col justify-between gap-3 ${
                  useDoomVisuals ? 'bg-[#00FF66] text-black' : 'bg-[#FFE600]'
                }`}
              >
                <div aria-hidden="true" className="absolute inset-0 comic-speed-rays pointer-events-none opacity-80" />
                <div aria-hidden="true" className="absolute top-0 right-0 w-28 h-28 comic-crosshatch pointer-events-none opacity-45" />
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                  <span className="bg-white text-black border-2 border-black px-2.5 py-0.5 font-mono font-black text-[10px] uppercase shadow-[2px_2px_0px_#000]">
                    TO BE CONTINUED IN ISSUE #02...
                  </span>
                  <span className="bg-black text-[#FFE600] px-2 py-0.5 font-mono font-black text-[10px] uppercase">
                    {useDoomVisuals ? 'LATVERIA PRESS' : 'RNSIT PRESS'}
                  </span>
                </div>

                <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Flame className={`w-7 h-7 sm:w-9 sm:h-9 shrink-0 ${useDoomVisuals ? 'text-[#052E16]' : 'text-[#FF1E6E]'}`} strokeWidth={2.5} />
                    <h3
                      className="comic-font text-2xl sm:text-4xl uppercase tracking-wider leading-none text-white"
                      style={{ WebkitTextStroke: '1.8px #0A0A0A', textShadow: '3px 3px 0px #0A0A0A' }}
                    >
                      WE ARE COOKING SOMETHING SOON!
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={isOverlay ? undefined : () => setShowSuggestionModal(true)}
                    className={`shrink-0 px-4 py-2 border-[3px] border-black font-mono font-black text-xs uppercase shadow-[4px_4px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer inline-flex items-center gap-1.5 ${
                      useDoomVisuals
                        ? 'bg-[#7C3AED] text-white hover:bg-[#FFE600] hover:text-black'
                        : 'bg-[#FF1E6E] text-white hover:bg-[#00E5FF] hover:text-black'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>PITCH A PLOT TWIST</span>
                  </button>
                </div>

                {/* Cool Collectible Vinyl Stickers Overlapping Bottom Comic Panel */}
                <div className="relative z-20 flex items-center justify-between pt-2 border-t-2 border-black/15">
                  <div className="flex items-center gap-3">
                    <div
                      onClick={isOverlay ? undefined : () => { soundFX.playStickerPeel(); navigator.vibrate?.(10); }}
                      className="cursor-pointer hover:scale-125 transition-transform -rotate-6"
                    >
                      <StickerBoombox size={46} />
                    </div>
                    <div
                      onClick={isOverlay ? undefined : () => { soundFX.playStickerPeel(); navigator.vibrate?.(10); }}
                      className="cursor-pointer hover:scale-125 transition-transform rotate-6"
                    >
                      <StickerChaiCup size={42} />
                    </div>
                    <div
                      onClick={isOverlay ? undefined : () => { soundFX.playStickerPeel(); navigator.vibrate?.(10); }}
                      className="cursor-pointer hover:scale-125 transition-transform -rotate-12 hidden sm:block"
                    >
                      <StickerComicUFO size={46} />
                    </div>
                    <div
                      onClick={isOverlay ? undefined : () => { soundFX.playStickerPeel(); navigator.vibrate?.(10); }}
                      className="cursor-pointer hover:scale-125 transition-transform rotate-12 hidden sm:block"
                    >
                      <StickerSprayCan size={44} />
                    </div>
                  </div>
                  <span className="font-mono font-black text-[9px] uppercase text-black/70 tracking-wider">
                    TAP STICKERS TO PEEL
                  </span>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t-4 border-black bg-[#0A0A0A] text-[#FFE600] py-3 px-4 text-center font-mono text-[10px] sm:text-xs font-black uppercase tracking-widest relative z-10">
        RNSIT COMIX VAULT • CHANNASANDRA, BENGALURU • ZERO TRACKERS • ZERO SNITCHES
      </footer>
    </div>
  );

  return (
    <>
      {renderStage(isDoomVisualActive)}

      {isDoomBurning && (
        <div
          ref={burnRevealRef}
          aria-hidden="true"
          className="fixed inset-0 overflow-hidden pointer-events-none z-[60]"
          style={{
            clipPath: 'circle(0% at 0% 100%)',
            transform: 'translateZ(0)',
            contain: 'layout paint style',
            willChange: 'clip-path',
          }}
        >
          <div ref={scrollSyncRef} className="w-full min-h-[100dvh]">
            {renderStage(true, true)}
          </div>
        </div>
      )}

      {!isAdminView && (
        <DoomsdayTakeover
          active={doomPreviewEnabled}
          burnRevealRef={burnRevealRef}
          onBurnPhaseChange={setBurnPhase}
        />
      )}

      {!isAdminView && !isDoomBurning && (
        <Suspense fallback={null}>
          <CassetteTapeDeck doomMode={isDoomVisualActive} />
        </Suspense>
      )}

      {showSuggestionModal && (
        <Suspense fallback={null}>
          <SuggestionModal
            isOpen={showSuggestionModal}
            onClose={() => setShowSuggestionModal(false)}
            onRedirectToConfession={handleRedirectToConfession}
          />
        </Suspense>
      )}

      {shareConfession && (
        <Suspense fallback={null}>
          <InstagramStudioModal
            confession={shareConfession}
            onClose={() => setShareConfession(null)}
            instagramHandle={settings.instagramHandle}
            onToggleQueue={(id) => {
              const updated = confessions.map((c) =>
                c.id === id ? { ...c, isQueuedForInsta: !c.isQueuedForInsta } : c
              );
              updateConfessions(updated);
            }}
            onTogglePosted={(id) => {
              const updated = confessions.map((c) =>
                c.id === id ? { ...c, isPostedToInsta: !c.isPostedToInsta } : c
              );
              updateConfessions(updated);
            }}
          />
        </Suspense>
      )}
    </>
  );
};

export default App;
