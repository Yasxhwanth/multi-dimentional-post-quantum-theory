import React, { useState } from 'react';
import type {
  Confession,
  ReactionType,
  AIPersonaId,
} from '../types';
import { THEMES } from '../services/storage';
import { BRANCH_CONFIGS } from '../services/branchService';
import { AI_PERSONAS, generateAIPersonaResponse } from '../services/aiEngine';
import { soundFX } from '../services/soundEffects';
import {
  ShieldCheck,
  Volume2,
  VolumeX,
  MessageCircle,
  Sparkles,
  Bot,
  Send,
  Eye,
  BookmarkCheck,
  Skull,
  Flame,
  HeartCrack,
  Shield,
  Flag,
  Coffee,
} from 'lucide-react';
import { BranchIcon } from './BranchIcon';
import { InstagramIcon } from './InstagramIcon';
import confetti from 'canvas-confetti';

interface ConfessionCardProps {
  confession: Confession;
  onReact: (id: string, reaction: ReactionType) => void;
  onAddWhisper: (id: string, text: string) => void;
  onAddAIComment: (id: string, personaId: AIPersonaId, commentText: string) => void;
  onOpenShareModal: (confession: Confession) => void;
  geminiApiKey?: string;
}

export const ConfessionCard: React.FC<ConfessionCardProps> = ({
  confession,
  onReact,
  onAddWhisper,
  onAddAIComment,
  onOpenShareModal,
  geminiApiKey,
}) => {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [showWhispers, setShowWhispers] = useState(false);
  const [whisperText, setWhisperText] = useState('');
  const [isGeneratingAI, setIsGeneratingAI] = useState<AIPersonaId | null>(null);
  const [showPersonaSelector, setShowPersonaSelector] = useState(false);

  const themeConfig = THEMES[confession.theme] || THEMES.midnight;
  const branchConfig = BRANCH_CONFIGS[confession.targetBranch || 'CAMPUS'];

  // Handle Text-to-Speech
  const handleToggleSpeech = () => {
    soundFX.playPop();
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported on this browser.');
      return;
    }

    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    } else {
      window.speechSynthesis.cancel();
      const cleanNarration = confession.content
        .replace(/✦\[REDACTED-.*?\]✦/g, 'someone unnamed')
        .replace(/[#@]/g, '');

      const utterance = new SpeechSynthesisUtterance(cleanNarration);
      utterance.rate = 1.0;
      utterance.pitch = 0.95;

      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);

      window.speechSynthesis.speak(utterance);
      setIsPlayingAudio(true);
    }
  };

  // Handle Reaction
  const handleReactionClick = (e: React.MouseEvent, type: ReactionType) => {
    soundFX.playPop();
    onReact(confession.id, type);

    const rect = e.currentTarget.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    confetti({
      particleCount: 20,
      spread: 50,
      origin: { x, y },
      ticks: 80,
      colors: ['#FFE600', '#FF70A6', '#00F0FF', '#000000'],
      disableForReducedMotion: true,
    });
  };

  // Handle Summon AI Persona
  const handleSummonAI = async (personaId: AIPersonaId) => {
    soundFX.playPop();
    setIsGeneratingAI(personaId);
    setShowPersonaSelector(false);
    try {
      const response = await generateAIPersonaResponse(confession.content, personaId, geminiApiKey);
      onAddAIComment(confession.id, personaId, response);
      soundFX.playChime();
    } catch (err) {
      console.error(err);
    } finally {
      setIsGeneratingAI(null);
    }
  };

  const handleSubmitWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperText.trim()) return;
    soundFX.playPop();
    onAddWhisper(confession.id, whisperText.trim());
    setWhisperText('');
    setShowWhispers(true);
  };

  const reactionIcons: Record<ReactionType, { icon: React.ReactNode; label: string; activeColor: string }> = {
    fahhhh: { icon: <Skull className="w-3.5 h-3.5" />, label: 'FAHHHH', activeColor: 'bg-[#FFE600] text-black shadow-[3px_3px_0px_0px_#000]' },
    cooked: { icon: <Flame className="w-3.5 h-3.5" />, label: 'COOKED', activeColor: 'bg-[#FF9F1C] text-black shadow-[3px_3px_0px_0px_#000]' },
    downbad: { icon: <HeartCrack className="w-3.5 h-3.5" />, label: 'DOWN BAD', activeColor: 'bg-[#FF70A6] text-black shadow-[3px_3px_0px_0px_#000]' },
    real: { icon: <Shield className="w-3.5 h-3.5" />, label: 'REAL FR', activeColor: 'bg-[#70D6FF] text-black shadow-[3px_3px_0px_0px_#000]' },
    redflag: { icon: <Flag className="w-3.5 h-3.5" />, label: 'RED FLAG', activeColor: 'bg-[#FF5964] text-white shadow-[3px_3px_0px_0px_#000]' },
    spilled: { icon: <Coffee className="w-3.5 h-3.5" />, label: 'SPILLED', activeColor: 'bg-[#CCFF00] text-black shadow-[3px_3px_0px_0px_#000]' },
  };

  const renderRedactedContent = (text: string) => {
    const parts = text.split(/(✦\[REDACTED-.*?\]✦)/g);
    return parts.map((part, index) => {
      if (part.startsWith('✦[REDACTED-') && part.endsWith(']✦')) {
        const label = part.replace('✦[REDACTED-', '').replace(']✦', '');
        return (
          <span
            key={index}
            className="inline-flex items-center px-2 py-0.5 mx-1 rounded bg-black text-[#FFE600] border border-black font-mono font-black text-xs uppercase shadow-[1.5px_1.5px_0px_0px_#FFE600]"
            title="Redacted for anonymity"
          >
            ★ [{label}]
          </span>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div
      className={`group relative rounded-xl p-6 sm:p-7 border-4 border-black shadow-[6px_6px_0px_0px_#00E5FF] hover:-translate-y-1 hover:shadow-[8px_8px_0px_0px_#FF1E6E] transition-all duration-150 comic-halftone-ink ${themeConfig.cardBg}`}
    >
      {/* Top Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-white border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_0px_#000] shrink-0">
            <BranchIcon name={branchConfig.icon} className="w-6 h-6 text-black" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-black text-lg tracking-tight display-font">
                {confession.alias}
              </span>

              {/* Branch Badge */}
              <span
                className="px-2.5 py-0.5 rounded-lg text-xs font-black uppercase font-mono tracking-wider border-2 border-black shadow-[2px_2px_0px_0px_#000] inline-flex items-center gap-1"
                style={{
                  backgroundColor: branchConfig.color,
                  color: ['ISE', 'CSE', 'AIML'].includes(confession.targetBranch) ? '#000000' : '#FFFFFF',
                }}
              >
                <BranchIcon name={branchConfig.icon} className="w-3.5 h-3.5" />
                <span>{confession.targetBranch || 'CAMPUS'}</span>
              </span>

              {/* Mood Sticker Badge */}
              <span className="px-2.5 py-0.5 rounded-lg text-xs font-black uppercase font-mono tracking-wider bg-black text-white shadow-[2px_2px_0px_0px_#000] inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#FFE600]" />
                <span>{confession.mood.label}</span>
              </span>

              {confession.isQueuedForInsta && (
                <span className="px-2 py-0.5 rounded-lg text-xs font-black font-mono bg-[#FF70A6] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-center gap-1">
                  <InstagramIcon className="w-3 h-3" />
                  Queued for Story
                </span>
              )}

              {confession.isPostedToInsta && (
                <span className="px-2 py-0.5 rounded-lg text-xs font-black font-mono bg-[#CCFF00] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-center gap-1">
                  <BookmarkCheck className="w-3 h-3 text-black stroke-[2.5]" />
                  Live on Insta
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 mt-1 text-xs font-bold text-black/60 font-mono">
              <span>{new Date(confession.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {confession.views.toLocaleString()} views
              </span>
            </div>
          </div>
        </div>

        {/* Right Shield Badge */}
        <div className="flex flex-col items-end gap-1">
          <span className="px-2.5 py-1 rounded-lg text-xs font-black font-mono bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-center gap-1 text-black">
            <ShieldCheck className="w-3.5 h-3.5 text-black stroke-[2.5]" />
            <span>
              {confession.safety.piiRedactedCount > 0
                ? `${confession.safety.piiRedactedCount} PII Redacted`
                : '100% Anonymous'}
            </span>
          </span>
        </div>
      </div>

      {/* Confession Body Text */}
      <div className="my-4">
        <p className="text-black text-base sm:text-lg font-bold leading-snug tracking-tight selection:bg-[#FFE600]">
          {renderRedactedContent(confession.content)}
        </p>
      </div>

      {/* Mini Audio Tape Bar */}
      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] mb-4">
        <button
          onClick={handleToggleSpeech}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-black border-2 border-black shadow-[2px_2px_0px_0px_#000] transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer ${
            isPlayingAudio ? 'bg-[#FFE600] text-black' : 'bg-[#F8F5EE] hover:bg-slate-100 text-black'
          }`}
        >
          {isPlayingAudio ? (
            <>
              <VolumeX className="w-4 h-4" />
              <span>Stop Voice</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-black" />
              <span>Play AI Voice Reader</span>
            </>
          )}
        </button>

        {/* Waveform Equalizer */}
        <div className="flex items-center gap-1">
          {[4, 14, 8, 18, 6, 16, 10, 20, 5, 12].map((h, i) => (
            <span
              key={i}
              className={`w-1 rounded-full transition-all ${
                isPlayingAudio ? 'bg-black animate-pulse' : 'bg-black/30'
              }`}
              style={{
                height: `${isPlayingAudio ? Math.max(6, (h * 1.5) % 22) : h}px`,
                animationDelay: `${i * 70}ms`,
              }}
            ></span>
          ))}
        </div>

        {/* Tags */}
        <div className="hidden sm:flex items-center gap-1.5">
          {confession.tags.map((tag, idx) => (
            <span
              key={idx}
              className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded border border-black bg-white text-black"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Action Row: Jelly Reaction Buttons + Pro Instagram Studio CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t-2 border-black">
        {/* Reaction Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(reactionIcons) as ReactionType[]).map((type) => {
            const r = reactionIcons[type];
            const isUserReacted = !!confession.userReactions[type];
            const count = confession.reactions[type] || 0;

            return (
              <button
                key={type}
                onClick={(e) => handleReactionClick(e, type)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border-2 border-black cursor-pointer transition-all ${
                  isUserReacted
                    ? r.activeColor
                    : 'bg-white text-black shadow-[2px_2px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none'
                }`}
                title={r.label}
              >
                {r.icon}
                <span className="font-mono text-xs">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Right Tools: Instagram Story & Whispers */}
        <div className="flex items-center gap-2">
          {/* Pro Instagram Story Button */}
          <button
            onClick={() => {
              soundFX.playPop();
              onOpenShareModal(confession);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-[#FF70A6] text-black border-2 border-black shadow-[3px_3px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer uppercase"
          >
            <InstagramIcon className="w-4 h-4 stroke-[2.5]" />
            <span>POST TO STORY</span>
          </button>

          {/* Whispers Toggle */}
          <button
            onClick={() => {
              soundFX.playPop();
              setShowWhispers(!showWhispers);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border-2 border-black transition cursor-pointer ${
              showWhispers
                ? 'bg-black text-white shadow-none translate-x-0.5 translate-y-0.5'
                : 'bg-white text-black shadow-[2px_2px_0px_0px_#000] hover:bg-slate-100'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span className="font-mono">{confession.whispers.length}</span>
          </button>
        </div>
      </div>

      {/* AI Sanctuary Counsel Responses (Neo-Brutalist Speech Bubble) */}
      <div className="mt-5 space-y-2.5">
        {confession.aiComments.map((comment) => {
          const persona = AI_PERSONAS[comment.personaId] || AI_PERSONAS.healer;
          return (
            <div
              key={comment.id}
              className="rounded-xl p-4 bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000]"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-black shrink-0" />
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-black display-font">
                      {persona.name}
                    </span>
                    <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#FFE600] text-black border border-black shadow-[1px_1px_0px_0px_#000]">
                      {persona.badge}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] text-black/60 font-mono font-bold">{comment.timestamp}</span>
              </div>

              <p className="text-xs sm:text-sm text-black leading-relaxed pl-8 font-bold">
                "{comment.content}"
              </p>
            </div>
          );
        })}

        {/* Summon AI Button */}
        <div>
          {!showPersonaSelector ? (
            <button
              onClick={() => {
                soundFX.playPop();
                setShowPersonaSelector(true);
              }}
              disabled={isGeneratingAI !== null}
              className="text-xs font-black text-black flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer uppercase"
            >
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>
                {isGeneratingAI
                  ? `Summoning ${AI_PERSONAS[isGeneratingAI].name}...`
                  : 'GET ANOTHER AI ROAST / ADVICE'}
              </span>
            </button>
          ) : (
            <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[4px_4px_0px_0px_#000] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-black flex items-center gap-1.5 font-mono">
                  <Bot className="w-4 h-4 text-black" />
                  SELECT AN AI COUNSEL PERSONA:
                </span>
                <button
                  onClick={() => setShowPersonaSelector(false)}
                  className="text-black font-black hover:text-rose-600 text-sm"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(AI_PERSONAS) as AIPersonaId[]).map((pId) => {
                  const p = AI_PERSONAS[pId];
                  return (
                    <button
                      key={pId}
                      onClick={() => handleSummonAI(pId)}
                      className="flex flex-col items-center p-2.5 rounded-xl bg-[#F8F5EE] border-2 border-black hover:bg-[#FFE600] shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all text-center cursor-pointer"
                    >
                      <span className="text-xl mb-0.5">{p.avatar}</span>
                      <span className="text-xs font-black text-black">{p.name}</span>
                      <span className="text-[10px] text-black/70 font-mono font-bold">{p.badge}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Anonymous Whispers Thread Drawer */}
      {showWhispers && (
        <div className="mt-5 pt-4 border-t-2 border-black space-y-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-black flex items-center gap-1.5 font-mono">
            <MessageCircle className="w-4 h-4 text-black" />
            Anonymous Whispers ({confession.whispers.length})
          </h4>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {confession.whispers.length === 0 ? (
              <p className="text-xs text-black/70 italic py-2 font-bold">
                No whispers yet. Drop the first anonymous reply below.
              </p>
            ) : (
              confession.whispers.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-start gap-2.5 text-xs"
                >
                  <span className="text-base">{w.avatar}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-[10px] text-black/70 mb-0.5 font-mono font-bold">
                      <span className="font-black text-black">{w.author}</span>
                      <span>{w.timestamp}</span>
                    </div>
                    <p className="text-black font-bold">{w.content}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSubmitWhisper} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={whisperText}
              onChange={(e) => setWhisperText(e.target.value)}
              placeholder="Drop an anonymous whisper..."
              className="flex-1 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] rounded-xl px-4 py-2.5 text-xs text-black font-bold placeholder-black/40 focus:outline-none focus:bg-[#FFE600]/20"
            />
            <button
              type="submit"
              disabled={!whisperText.trim()}
              className="p-2.5 rounded-xl bg-[#FFE600] border-2 border-black shadow-[2px_2px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40 text-black transition cursor-pointer"
            >
              <Send className="w-4 h-4 text-black" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
