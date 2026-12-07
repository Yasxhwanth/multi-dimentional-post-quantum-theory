import React, { useState } from 'react';
import { X, Send, Check, AlertTriangle, ArrowRight, Lightbulb, Hand, PenLine } from 'lucide-react';
import { soundFX } from '../services/soundEffects';
import {
  IndustrialDuctTape,
  StickerSparkleStar,
  StickerPixelSmiley,
  StickerGoldenStar,
  StickerLightning,
} from './TicketStickers';
import {
  hasProhibitedPhoneNumber,
  hasExplicitSolicitation,
  looksLikeConfession,
} from '../services/securityEngine';

interface SuggestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRedirectToConfession?: (text: string) => void;
}

export interface FeatureSuggestion {
  id: string;
  content: string;
  handle?: string;
  createdAt: string;
}

const STORAGE_KEY = 'rnsit_feature_suggestions';

export function saveSuggestion(content: string, handle?: string): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list: FeatureSuggestion[] = raw ? JSON.parse(raw) : [];
    const item: FeatureSuggestion = {
      id: `sug-${Date.now()}`,
      content: content.trim(),
      handle: handle?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    list.unshift(item);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));

    // Sync to backend server
    fetch('/api/suggestions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    }).catch((e) => console.warn('Suggestion sync warning:', e));
  } catch (err) {
    console.error('Failed to save suggestion:', err);
  }
}

export const SuggestionModal: React.FC<SuggestionModalProps> = ({
  isOpen,
  onClose,
  onRedirectToConfession,
}) => {
  const [content, setContent] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [confessionWarningDismissed, setConfessionWarningDismissed] = useState(false);

  if (!isOpen) return null;

  // Real-time content validation
  const hasPhone = hasProhibitedPhoneNumber(content);
  const hasExplicit = hasExplicitSolicitation(content);
  const isSuspectedConfession = !confessionWarningDismissed && looksLikeConfession(content);

  let validationError: string | null = null;
  if (hasPhone) {
    validationError = '🚫 Dropping phone numbers is strictly prohibited to protect privacy and prevent spam/harassment.';
  } else if (hasExplicit) {
    validationError = '🚫 Explicit solicitations, "naughty talk" requests, and adult spam are strictly forbidden.';
  }

  const handleDismiss = () => {
    sessionStorage.setItem('rnsit_suggestion_dismissed', 'true');
    onClose();
  };

  const handleMoveToConfession = () => {
    soundFX.playPop();
    sessionStorage.setItem('rnsit_suggestion_dismissed', 'true');
    if (onRedirectToConfession) {
      onRedirectToConfession(content);
    } else {
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || validationError || isSuspectedConfession) return;

    soundFX.playChime();
    saveSuggestion(content);
    setIsSubmitted(true);
    sessionStorage.setItem('rnsit_suggestion_dismissed', 'true');

    setTimeout(() => {
      setIsSubmitted(false);
      setContent('');
      setConfessionWarningDismissed(false);
      onClose();
    }, 1400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 sm:backdrop-blur-xs select-none overflow-y-auto animate-backdrop-fade">
      <div
        className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl p-4 sm:p-8 text-black my-auto animate-neo-pop comic-halftone-ink"
        style={{
          background: '#FFFDF0',
          border: '4px solid #0A0A0A',
          boxShadow: '8px 8px 0px #00E5FF',
        }}
      >
        {/* === AUTHENTIC DIE-CUT STICKERS FOLLOWING DESIGN LANGUAGE === */}
        {/* Top-Left: Industrial Duct Tape Pinning Card */}
        <div className="hidden sm:block absolute -top-3.5 -left-8 z-30 pointer-events-none rotate-[-6deg]">
          <IndustrialDuctTape variant="top-left" className="scale-90" />
        </div>

        {/* Top-Right: Iridescent Sparkle Star Floating Sticker */}
        <div className="absolute -top-4 -right-3 sm:-top-6 sm:-right-5 z-30 pointer-events-none scale-75 sm:scale-100 drop-shadow-[3px_3px_0px_rgba(0,0,0,1)]">
          <StickerSparkleStar size={54} className="rotate-12 animate-sticker-float" />
        </div>

        {/* Bottom-Left: Green Pixel Smiley & Golden Star Accent */}
        <div className="absolute -bottom-5 -left-5 z-30 pointer-events-none drop-shadow-[3px_3px_0px_rgba(0,0,0,1)]">
          <StickerPixelSmiley size={54} className="-rotate-12" />
        </div>
        <div className="absolute -bottom-3 left-10 z-30 pointer-events-none drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
          <StickerGoldenStar size={28} className="rotate-12" />
        </div>

        {/* Bottom-Right: Yellow Voltage Lightning Bolt */}
        <div className="absolute -bottom-5 -right-3 z-30 pointer-events-none drop-shadow-[3px_3px_0px_rgba(0,0,0,1)]">
          <StickerLightning color="#FFE600" size={44} className="rotate-12" />
        </div>

        {/* Close Button */}
        <button
          onClick={handleDismiss}
          className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000] hover:bg-slate-100 active:translate-x-0.5 active:translate-y-0.5 cursor-pointer z-30 transition"
          title="Close / Skip"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>

        {isSubmitted ? (
          /* Success Screen */
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#22C55E] border-3 border-black flex items-center justify-center shadow-[4px_4px_0px_#000]">
              <Check className="w-9 h-9 text-white stroke-[4]" />
            </div>
            <h4 className="font-black display-font text-2xl uppercase tracking-tight pt-2">
              GOT IT! THANKS
            </h4>
            <p className="text-sm font-mono font-bold text-black/70">
              Your feature suggestion was delivered to the creator lab.
            </p>
          </div>
        ) : (
          /* Suggestion Form with Unmistakable Clarity */
          <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
            {/* Clear Warning Callout Banner */}
            <div className="p-2 sm:p-2.5 rounded-xl bg-[#FFE600] border-2 border-black text-black font-mono font-black text-[11px] sm:text-xs shadow-[2px_2px_0px_#000] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>WEBSITE FEEDBACK ONLY • NOT FOR CONFESSIONS</span>
              </div>
            </div>

            <div className="space-y-0.5">
              <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight display-font leading-none flex items-center gap-2">
                <Lightbulb className="w-6 h-6 shrink-0" />
                <span>DROP A FEATURE IDEA</span>
              </h3>
              <p className="text-xs font-mono font-bold text-black/70">
                What should we build or add next to the website? (e.g. dark mode, new stickers).
                <span className="text-red-600 font-black block pt-0.5">DO NOT submit campus confessions or gossip here!</span>
              </p>
            </div>

            {/* Confession Mistake Interceptor Prompt */}
            {isSuspectedConfession && (
              <div className="p-3.5 bg-[#FFF3C4] border-3 border-black rounded-2xl shadow-[3px_3px_0px_#000] space-y-2">
                <div className="flex items-center gap-2">
                  <Hand className="w-4 h-4 shrink-0" />
                  <h4 className="font-black display-font text-sm uppercase text-black">
                    WAIT! THIS LOOKS LIKE A CONFESSION
                  </h4>
                </div>
                <p className="text-[11px] font-mono font-bold text-black/80 leading-relaxed">
                  This box is <strong>only for website feature suggestions</strong>. Secrets written here won't be posted to the Instagram feed or campus terminal!
                </p>
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleMoveToConfession}
                    className="flex-1 py-2 px-3 bg-black text-white rounded-xl border-2 border-black font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 hover:bg-neutral-800 transition cursor-pointer"
                  >
                    <span>POST AS CAMPUS CONFESSION</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfessionWarningDismissed(true)}
                    className="py-2 px-3 bg-white text-black rounded-xl border-2 border-black font-mono font-bold text-xs uppercase hover:bg-slate-100 transition cursor-pointer"
                  >
                    It's a Feature Idea
                  </button>
                </div>
              </div>
            )}

            {/* Validation Error Banner (Phone number / Naughty talk) */}
            {validationError && (
              <div className="p-3 bg-[#FF453A] border-3 border-black rounded-2xl text-white font-mono font-black text-xs shadow-[3px_3px_0px_#000] flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Long & Spacious Textarea */}
            <div>
              <textarea
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  setConfessionWarningDismissed(false);
                }}
                placeholder="Suggest a website feature (e.g. 'Add Spotify song sticker', 'Branch leaderboard', 'Dark theme')... Please post confessions on the main terminal instead!"
                rows={6}
                className="w-full p-4 rounded-2xl bg-white border-3 border-black text-sm font-mono font-bold outline-none resize-y min-h-[160px] sm:min-h-[190px] shadow-[4px_4px_0px_#000] focus:bg-[#FFFDE6] transition placeholder:text-black/35"
              />
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={!content.trim() || Boolean(validationError) || isSuspectedConfession}
                className="flex-1 py-3 px-5 rounded-2xl bg-[#FFE600] border-3 border-black font-mono font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 shadow-[4px_4px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40 cursor-pointer transition hover:bg-white"
              >
                <Send className="w-4 h-4 stroke-[2.5]" />
                <span>SUBMIT FEATURE IDEA</span>
              </button>

              <button
                type="button"
                onClick={handleMoveToConfession}
                className="py-3 px-4 rounded-2xl bg-white border-3 border-black font-mono font-black text-xs sm:text-sm uppercase shadow-[4px_4px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none hover:bg-slate-100 cursor-pointer transition text-black/80 flex items-center gap-1.5"
                title="Switch to confession terminal"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>WRITE CONFESSION</span>
              </button>

              <button
                type="button"
                onClick={handleDismiss}
                className="py-3 px-4 rounded-2xl bg-white border-3 border-black font-mono font-black text-xs sm:text-sm uppercase shadow-[4px_4px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none hover:bg-slate-100 cursor-pointer transition text-black/60"
              >
                SKIP
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
