import React, { useState, useEffect } from 'react';
import type {
  ThemeStyle,
  Confession,
  AIPersonaId,
} from '../types';
import { THEMES } from '../services/storage';
import {
  analyzeSafetyAndModeration,
  extractConfessionMood,
  polishConfessionTone,
  generateAIPersonaResponse,
  AI_PERSONAS,
} from '../services/aiEngine';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Dices,
  Flame,
  Wand2,
  Lock,
  Bot,
  Lightbulb,
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import confetti from 'canvas-confetti';
import { soundFX } from '../services/soundEffects';

interface SubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (confession: Confession) => void;
  geminiApiKey?: string;
  instagramHandle?: string;
}

const RANDOM_ALIASES = [
  'Ghost in Library',
  'Down Bad Senior',
  'Phantom Coder',
  'Velvet Nomad',
  'Midnight Menace',
  'Late Night Overthinker',
  'Quiet Observer',
  'Certified Villain',
  'Anonymous Soul',
  'Sneaky Roommate',
];

const RANDOM_AVATARS = ['🔥', '💀', '💌', '🦊', '🦉', '🐱', '✨', '🪐', '☕', '🎭'];

const JUICY_PROMPTS = [
  "Who is your secret campus crush and why will you never tell them?",
  "What is the wildest thing you got away with this semester?",
  "What's your most toxic red flag you hide from everyone?",
  "What's a lie you told that spiraled way out of hand?",
  "What's something you desperately need to get off your chest at 3 AM?",
];

export const SubmissionModal: React.FC<SubmissionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  geminiApiKey,
  instagramHandle = '@rnsit.confessions',
}) => {
  const [content, setContent] = useState('');
  const [alias, setAlias] = useState('');
  const [avatar, setAvatar] = useState('🔥');
  const [theme, setTheme] = useState<ThemeStyle>('midnight');
  const [selectedPersona, setSelectedPersona] = useState<AIPersonaId>('savage');
  const [autoCounsel, setAutoCounsel] = useState(true);
  const [isPolishing, setIsPolishing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      randomizeIdentity();
    }
  }, [isOpen]);

  const randomizeIdentity = () => {
    soundFX.playPop();
    const randomName = RANDOM_ALIASES[Math.floor(Math.random() * RANDOM_ALIASES.length)];
    const randomEmoji = RANDOM_AVATARS[Math.floor(Math.random() * RANDOM_AVATARS.length)];
    setAlias(randomName);
    setAvatar(randomEmoji);
  };

  const handleSelectPrompt = () => {
    soundFX.playPop();
    const p = JUICY_PROMPTS[Math.floor(Math.random() * JUICY_PROMPTS.length)];
    setContent(`Prompt: ${p}\n\n`);
  };

  const safetyReport = analyzeSafetyAndModeration(content);
  const moodAnalysis = extractConfessionMood(content);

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
        origin: { y: 0.6 },
        colors: ['#FFE600', '#FF70A6', '#00F0FF', '#000000'],
      });

      setContent('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-xl rounded-2xl p-6 sm:p-8 bg-white border-4 border-black shadow-[8px_8px_0px_0px_#000] my-6 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b-3 border-black mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FFE600] border-2 border-black flex items-center justify-center text-xl shadow-[3px_3px_0px_0px_#000] font-black">
              ★
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-black text-black display-font tracking-tight uppercase">
                  SPILL ANONYMOUS TEA
                </h3>
              </div>
              <p className="text-xs text-black/70 font-mono font-bold flex items-center gap-1.5 mt-0.5">
                <InstagramIcon className="w-3.5 h-3.5 text-black" />
                Featured on {instagramHandle}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundFX.playTick();
              onClose();
            }}
            className="p-1.5 rounded-lg border-2 border-black bg-[#F8F5EE] hover:bg-slate-200 text-black shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer font-black"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Identity & Prompt Generator Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F8F5EE] border-2 border-black shadow-[2px_2px_0px_0px_#000]">
            <div className="flex items-center gap-2">
              <span className="text-2xl p-1 bg-white border border-black rounded-lg">{avatar}</span>
              <div>
                <span className="text-[10px] uppercase font-mono font-black text-black/60 tracking-wider block">
                  SECRET ALIAS
                </span>
                <input
                  type="text"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  className="text-xs font-black text-black bg-transparent border-none p-0 focus:outline-none font-mono"
                  placeholder="Anonymous Voice"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectPrompt}
                className="px-2.5 py-1.5 rounded-lg bg-[#FFE600] border-2 border-black text-xs text-black font-mono font-black shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center gap-1 cursor-pointer"
                title="Get random prompt"
              >
                <Lightbulb className="w-3.5 h-3.5 text-black" />
                <span>Prompt Idea</span>
              </button>

              <button
                type="button"
                onClick={randomizeIdentity}
                className="p-1.5 rounded-lg bg-white border-2 border-black text-black shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
                title="Randomize Alias"
              >
                <Dices className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Text Area */}
          <div>
            <textarea
              rows={4}
              value={content}
              maxLength={1000}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Spill everything. No names, no accounts, no trace. What happened?..."
              className="w-full rounded-xl p-4 bg-white border-3 border-black text-black placeholder-black/40 text-sm font-bold shadow-[4px_4px_0px_0px_#000] focus:outline-none focus:bg-[#FFFBEB] transition resize-none leading-relaxed"
            />

            {/* Live AI Safety & PII Bar */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {safetyReport.isSafe ? (
                  <span className="flex items-center gap-1 text-emerald-800 font-mono font-black text-xs">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
                    <span>{safetyReport.feedback}</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-rose-800 font-mono font-black text-xs">
                    <ShieldAlert className="w-4 h-4 text-rose-600 stroke-[2.5]" />
                    <span>{safetyReport.feedback}</span>
                  </span>
                )}

                {safetyReport.piiFound.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoRedact}
                    className="px-2.5 py-0.5 rounded-lg bg-[#FF70A6] text-black border-2 border-black font-mono font-black text-xs shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer"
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

          {/* AI Tone Shifter Pills */}
          <div className="space-y-1.5">
            <span className="text-xs font-black text-black flex items-center gap-1 font-mono uppercase">
              <Wand2 className="w-3.5 h-3.5 text-black" />
              AI Tone Rewrite:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handlePolish('poetic')}
                disabled={!content.trim() || isPolishing}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EE] border-2 border-black text-xs font-black text-black shadow-[2px_2px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition disabled:opacity-40 cursor-pointer"
              >
                🥀 Poetic / Down Bad
              </button>
              <button
                type="button"
                onClick={() => handlePolish('humorous')}
                disabled={!content.trim() || isPolishing}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EE] border-2 border-black text-xs font-black text-black shadow-[2px_2px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition disabled:opacity-40 cursor-pointer"
              >
                💀 Chaotic & Unhinged
              </button>
              <button
                type="button"
                onClick={() => handlePolish('dramatic')}
                disabled={!content.trim() || isPolishing}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EE] border-2 border-black text-xs font-black text-black shadow-[2px_2px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition disabled:opacity-40 cursor-pointer"
              >
                🍿 Maximum Drama
              </button>
            </div>
          </div>

          {/* Card Aura Themes */}
          <div className="space-y-1.5">
            <span className="text-xs font-black text-black block font-mono uppercase">
              Card Color Accent:
            </span>
            <div className="grid grid-cols-6 gap-2">
              {(Object.keys(THEMES) as ThemeStyle[]).map((tKey) => {
                const t = THEMES[tKey];
                const isSelected = theme === tKey;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      setTheme(tKey);
                    }}
                    className={`p-2 rounded-xl border-2 border-black flex flex-col items-center gap-1 transition cursor-pointer ${
                      isSelected
                        ? 'bg-black text-white shadow-none translate-x-0.5 translate-y-0.5'
                        : 'bg-white text-black shadow-[2px_2px_0px_0px_#000] hover:-translate-y-0.5'
                    }`}
                  >
                    <div
                      className="w-5 h-5 rounded-md border border-black shadow-[1px_1px_0px_0px_#000]"
                      style={{ backgroundColor: t.accent }}
                    ></div>
                    <span className="text-[9px] font-mono font-bold line-clamp-1">
                      {t.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* AI Counsel Roast Selector */}
          <div className="p-3.5 rounded-xl bg-[#F8F5EE] border-2 border-black shadow-[2px_2px_0px_0px_#000] space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-black text-black font-mono">
                <input
                  type="checkbox"
                  checked={autoCounsel}
                  onChange={(e) => setAutoCounsel(e.target.checked)}
                  className="rounded border-2 border-black text-black focus:ring-black accent-black"
                />
                <span className="flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-black" />
                  ATTACH INSTANT AI COUNSEL ROAST
                </span>
              </label>
            </div>

            {autoCounsel && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {(Object.keys(AI_PERSONAS) as AIPersonaId[]).map((pId) => {
                  const p = AI_PERSONAS[pId];
                  const isSelected = selectedPersona === pId;
                  return (
                    <button
                      key={pId}
                      type="button"
                      onClick={() => {
                        soundFX.playPop();
                        setSelectedPersona(pId);
                      }}
                      className={`p-2 rounded-xl border-2 border-black flex flex-col items-center text-center transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFE600] shadow-none translate-x-0.5 translate-y-0.5'
                          : 'bg-white shadow-[2px_2px_0px_0px_#000]'
                      }`}
                    >
                      <span className="text-xl mb-0.5">{p.avatar}</span>
                      <span className="text-xs font-black text-black">{p.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Instagram Story Disclaimer */}
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FF70A6]/20 border-2 border-black text-black text-xs font-bold shadow-[2px_2px_0px_0px_#000]">
            <InstagramIcon className="w-4 h-4 text-black shrink-0" />
            <span className="text-xs leading-snug">
              Top anonymous secrets are featured nightly on <strong>{instagramHandle}</strong>. All identities are automatically scrubbed by AI.
            </span>
          </div>

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t-2 border-black">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-black text-black hover:bg-slate-200 border-2 border-transparent transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!content.trim() || !safetyReport.isSafe || isSubmitting}
              className="px-7 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-black bg-[#FFE600] border-2 border-black shadow-[4px_4px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
            >
              <Flame className="w-4 h-4 text-black" />
              <span>{isSubmitting ? 'DROPPING...' : 'DROP CONFESSION ★'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
