import React, { useState } from 'react';
import type { ThemeStyle, Confession, AIPersonaId } from '../types';
import {
  analyzeSafetyAndModeration,
  extractConfessionMood,
  polishConfessionTone,
  generateAIPersonaResponse,
  AI_PERSONAS,
} from '../services/aiEngine';
import { ShieldCheck, ShieldAlert, Dices, Lock, Lightbulb, Flame } from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import confetti from 'canvas-confetti';
import { soundFX } from '../services/soundEffects';

interface DirectSubmissionCardProps {
  onSubmit: (confession: Confession) => void;
  instagramHandle: string;
  geminiApiKey?: string;
}

const JUICY_PROMPTS = [
  "FAHHHHHH 💀 who is your secret crush that has you down bad fr fr?",
  "Bros cooked... what's the wildest thing you did that nobody knows?",
  "What's your biggest toxic red flag you'll never admit in person?",
  "What is the most unhinged lie you told that spiraled out of hand?",
  "Spill the campus tea right now or you're cooked 🫖",
  "What is something you desperately need to get off your chest at 3 AM?",
];

const RANDOM_ALIASES = [
  'Down Bad Soul',
  'Certified Villain',
  'Ghost in Library',
  'Midnight Menace',
  'Phantom Coder',
  'Overthinker fr',
  'Delulu Bestie',
  'Sneaky Roommate',
];

const RANDOM_AVATARS = ['💀', '🔥', '💌', '🗿', '🦊', '🦉', '🐱', '✨', '☕'];

export const DirectSubmissionCard: React.FC<DirectSubmissionCardProps> = ({
  onSubmit,
  instagramHandle,
  geminiApiKey,
}) => {
  const [content, setContent] = useState('');
  const [alias, setAlias] = useState('Anonymous Voice');
  const [avatar, setAvatar] = useState('💀');
  const theme: ThemeStyle = 'midnight';
  const selectedPersona: AIPersonaId = 'savage';
  const [autoCounsel, setAutoCounsel] = useState(true);
  const [isPolishing, setIsPolishing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedToast, setSubmittedToast] = useState(false);

  const safetyReport = analyzeSafetyAndModeration(content);
  const moodAnalysis = extractConfessionMood(content);

  const randomizeIdentity = () => {
    soundFX.playPop();
    setAlias(RANDOM_ALIASES[Math.floor(Math.random() * RANDOM_ALIASES.length)]);
    setAvatar(RANDOM_AVATARS[Math.floor(Math.random() * RANDOM_AVATARS.length)]);
  };

  const handleSelectPrompt = () => {
    soundFX.playPop();
    const p = JUICY_PROMPTS[Math.floor(Math.random() * JUICY_PROMPTS.length)];
    setContent(`${p}\n\n`);
  };

  const handleAutoRedact = () => {
    soundFX.playPop();
    if (safetyReport.piiFound.length > 0) {
      setContent(safetyReport.redactedText);
    }
  };

  const handlePolish = async (style: 'poetic' | 'dramatic' | 'humorous' | 'stoic') => {
    if (!content.trim()) return;
    soundFX.playPop();
    setIsPolishing(true);
    try {
      const polished = await polishConfessionTone(content, style);
      setContent(polished);
      soundFX.playChime();
    } finally {
      setIsPolishing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !safetyReport.isSafe) return;

    setIsSubmitting(true);

    try {
      const finalContent = safetyReport.piiFound.length > 0 ? safetyReport.redactedText : content.trim();

      const aiComments = [];
      if (autoCounsel) {
        const responseText = await generateAIPersonaResponse(finalContent, selectedPersona, geminiApiKey);
        aiComments.push({
          id: `aic-${Date.now()}`,
          personaId: selectedPersona,
          author: AI_PERSONAS[selectedPersona].name,
          content: responseText,
          timestamp: 'Just now',
          upvotes: 1,
          isAiGenerated: true,
        });
      }

      const newConfession: Confession = {
        id: `confess-${Date.now()}`,
        content: finalContent,
        originalContent: content !== finalContent ? content : undefined,
        alias: alias.trim() || 'Anonymous Whisper',
        avatarEmoji: avatar,
        theme,
        targetBranch: 'CAMPUS',
        tags: moodAnalysis.tags,
        mood: moodAnalysis.mood,
        safety: {
          cleared: safetyReport.isSafe,
          score: safetyReport.score,
          piiRedactedCount: safetyReport.piiFound.length,
        },
        reactions: {
          fahhhh: 1,
          cooked: 0,
          downbad: 0,
          real: 1,
          redflag: 0,
          spilled: 1,
        },
        userReactions: { fahhhh: true },
        aiComments,
        whispers: [],
        createdAt: new Date().toISOString(),
        views: 1,
      };

      onSubmit(newConfession);
      soundFX.playChime();

      confetti({
        particleCount: 80,
        spread: 90,
        origin: { y: 0.5 },
        colors: ['#FFE600', '#FF70A6', '#00F0FF', '#000000'],
      });

      setContent('');
      setSubmittedToast(true);
      setTimeout(() => setSubmittedToast(false), 4000);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto rounded-3xl bg-white border-4 border-black shadow-[8px_8px_0px_0px_#000] p-5 sm:p-7 relative transition-all">
      {/* Top Header Stamp */}
      <div className="flex items-center justify-between pb-3.5 border-b-3 border-black mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#FFE600] border-2 border-black flex items-center justify-center text-xl font-black shadow-[2px_2px_0px_0px_#000]">
            🫖
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-black display-font tracking-tight uppercase">
                SEND ANONYMOUS CONFESSION
              </h2>
            </div>
            <p className="text-[11px] text-black font-mono font-bold flex items-center gap-1">
              <InstagramIcon className="w-3.5 h-3.5" />
              <span>Stories posted to <strong>{instagramHandle}</strong></span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSelectPrompt}
          className="px-3 py-1.5 rounded-xl bg-[#CCFF00] border-2 border-black text-xs font-black text-black shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center gap-1 cursor-pointer shrink-0"
          title="Get a random meme prompt"
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Random Tea</span>
          <span className="sm:hidden">Idea</span>
        </button>
      </div>

      {submittedToast && (
        <div className="mb-4 p-3 rounded-xl bg-[#CCFF00] border-2 border-black shadow-[3px_3px_0px_0px_#000] text-black font-black text-xs uppercase flex items-center justify-between animate-in fade-in duration-150">
          <span>★ DROPPED! Confession is live below & queued for review ★</span>
          <span className="text-sm">🔥</span>
        </div>
      )}

      {/* Main Submission Form */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Alias Selector */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8F5EE] border-2 border-black shadow-[2px_2px_0px_0px_#000]">
          <div className="flex items-center gap-2">
            <span className="text-xl p-1 bg-white border border-black rounded-lg">{avatar}</span>
            <div>
              <span className="text-[9px] uppercase font-mono font-black text-black/60 block">
                ANON ALIAS
              </span>
              <input
                type="text"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                className="text-xs font-black text-black bg-transparent border-none p-0 focus:outline-none font-mono"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={randomizeIdentity}
            className="p-1.5 rounded-lg bg-white border-2 border-black text-black shadow-[1.5px_1.5px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition cursor-pointer"
            title="Randomize Alias"
          >
            <Dices className="w-4 h-4" />
          </button>
        </div>

        {/* Text Area */}
        <div>
          <textarea
            rows={4}
            value={content}
            maxLength={1000}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type your secret or opinion... 100% confidential. No login required. Fahhhhh don't hold back..."
            className="w-full rounded-2xl p-4 bg-white border-3 border-black text-black placeholder-black/40 text-sm font-bold shadow-[4px_4px_0px_0px_#000] focus:outline-none focus:bg-[#FFFBEB] transition resize-none leading-relaxed"
          />

          {/* Real-time Safety & Slang Meter */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {safetyReport.isSafe ? (
                <span className="flex items-center gap-1 text-emerald-800 font-mono font-black text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                  <span>{safetyReport.feedback}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-rose-800 font-mono font-black text-[11px]">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 stroke-[2.5]" />
                  <span>{safetyReport.feedback}</span>
                </span>
              )}

              {safetyReport.piiFound.length > 0 && (
                <button
                  type="button"
                  onClick={handleAutoRedact}
                  className="px-2 py-0.5 rounded-lg bg-[#FF70A6] text-black border-2 border-black font-mono font-black text-[10px] shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-black" />
                  Auto-Mask Names ({safetyReport.piiFound.length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-black font-mono text-xs font-bold">
              {content.length > 0 && (
                <span className="text-[#FF5964] font-black">
                  {moodAnalysis.mood.spiceLevel}% Spice 🌶️
                </span>
              )}
              <span>{content.length}/1000 chars</span>
              {content.length > 200 && (
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-300 font-bold">
                  ✓ Fits Post
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Slang & Persona Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => handlePolish('humorous')}
              disabled={!content.trim() || isPolishing}
              className="px-2.5 py-1 rounded-lg bg-[#F8F5EE] border-2 border-black text-[11px] font-black text-black shadow-[1.5px_1.5px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              💀 Chaotic Meme
            </button>
            <button
              type="button"
              onClick={() => handlePolish('poetic')}
              disabled={!content.trim() || isPolishing}
              className="px-2.5 py-1 rounded-lg bg-[#F8F5EE] border-2 border-black text-[11px] font-black text-black shadow-[1.5px_1.5px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              🥀 Down Bad
            </button>
            <button
              type="button"
              onClick={() => handlePolish('dramatic')}
              disabled={!content.trim() || isPolishing}
              className="px-2.5 py-1 rounded-lg bg-[#F8F5EE] border-2 border-black text-[11px] font-black text-black shadow-[1.5px_1.5px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              🍿 Big Drama
            </button>
          </div>

          <label className="flex items-center gap-1.5 cursor-pointer text-xs font-black text-black font-mono">
            <input
              type="checkbox"
              checked={autoCounsel}
              onChange={(e) => setAutoCounsel(e.target.checked)}
              className="rounded border-2 border-black text-black focus:ring-0 accent-black"
            />
            <span className="text-[11px]">Attach AI Roast</span>
          </label>
        </div>

        {/* Big Chunky Primary Submit Button */}
        <button
          type="submit"
          disabled={!content.trim() || !safetyReport.isSafe || isSubmitting}
          className="w-full py-3.5 rounded-2xl bg-[#FFE600] text-black border-3 border-black font-black text-sm uppercase tracking-wider shadow-[5px_5px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[7px_7px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:pointer-events-none mt-2"
        >
          <Flame className="w-4 h-4 text-black" />
          <span>{isSubmitting ? 'DROPPING ANONYMOUSLY...' : 'DROP THE TEA ★ (100% ANON)'}</span>
        </button>
      </form>
    </div>
  );
};