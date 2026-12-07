import React, { useState } from 'react';
import type { AISettings, AIPersonaId } from '../types';
import { AI_PERSONAS, generateAIPersonaResponse } from '../services/aiEngine';
import {
  X,
  Bot,
  Key,
  ShieldCheck,
  Check,
  Send,
  Eye,
  EyeOff,
  Volume2,
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';

interface AIAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AISettings;
  onUpdateSettings: (newSettings: AISettings) => void;
}

export const AIAssistantDrawer: React.FC<AIAssistantDrawerProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  const [apiKey, setApiKey] = useState(settings.geminiApiKey || '');
  const [showKey, setShowKey] = useState(false);
  const [autoCounsel, setAutoCounsel] = useState(settings.enableAutoCounsel);
  const [autoRedact, setAutoRedact] = useState(settings.autoRedactPII);
  const [instaHandle, setInstaHandle] = useState(settings.instagramHandle || '@rnsit.confessions');
  const [soundEnabled, setSoundEnabled] = useState(settings.soundEffectsEnabled);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [testPersona, setTestPersona] = useState<AIPersonaId>('savage');
  const [testInput, setTestInput] = useState('');
  const [testOutput, setTestOutput] = useState('');
  const [isTesting, setIsTesting] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...settings,
      geminiApiKey: apiKey.trim(),
      enableAutoCounsel: autoCounsel,
      autoRedactPII: autoRedact,
      instagramHandle: instaHandle.trim() || '@rnsit.confessions',
      soundEffectsEnabled: soundEnabled,
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleRunTest = async () => {
    if (!testInput.trim()) return;
    setIsTesting(true);
    setTestOutput('');
    try {
      const response = await generateAIPersonaResponse(testInput, testPersona, apiKey.trim());
      setTestOutput(response);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md h-full overflow-y-auto bg-[#F8F5EE] border-l-4 border-black p-6 shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-150">
        <div>
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-4 border-b-3 border-black">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FFE600] border-2 border-black flex items-center justify-center text-lg font-black shadow-[2px_2px_0px_0px_#000]">
                ★
              </div>
              <div>
                <h3 className="font-black text-black text-lg display-font">AI SANCTUARY CONFIG</h3>
                <p className="text-xs text-black/70 font-mono font-bold">Autonomous Moderation & Personas</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border-2 border-black bg-white hover:bg-slate-200 text-black shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer font-black"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Settings */}
          <form onSubmit={handleSave} className="mt-6 space-y-4">
            {/* Instagram Account Handle */}
            <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-black flex items-center gap-1.5 font-mono uppercase">
                  <InstagramIcon className="w-4 h-4 text-black" />
                  Instagram Page Handle
                </span>
                <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-[#FF70A6] text-black border border-black">
                  Watermark
                </span>
              </div>
              <input
                type="text"
                value={instaHandle}
                onChange={(e) => setInstaHandle(e.target.value)}
                placeholder="@yourpage.confessions"
                className="w-full bg-[#F8F5EE] border-2 border-black rounded-lg px-3 py-1.5 text-xs font-black text-black focus:outline-none focus:bg-white font-mono"
              />
              <p className="text-[10px] text-black/70 font-medium">
                Automatically stamped on all exported Instagram Story and Post images.
              </p>
            </div>

            {/* Tactile Sound Effects Toggle */}
            <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-black flex items-center gap-1.5 font-mono uppercase">
                  <Volume2 className="w-4 h-4 text-black" />
                  Tactile Sound Effects
                </span>
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="rounded border-2 border-black text-black accent-black focus:ring-0"
                />
              </div>
              <p className="text-[10px] text-black/70 font-medium">
                Plays micro-pops and futuristic chimes on reactions and modal interactions.
              </p>
            </div>

            {/* Auto PII Redact Toggle */}
            <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-black flex items-center gap-1.5 font-mono uppercase">
                  <ShieldCheck className="w-4 h-4 text-black" />
                  Auto-Mask Names & Phones (PII)
                </span>
                <input
                  type="checkbox"
                  checked={autoRedact}
                  onChange={(e) => setAutoRedact(e.target.checked)}
                  className="rounded border-2 border-black text-black accent-black focus:ring-0"
                />
              </div>
              <p className="text-[10px] text-black/70 font-medium">
                Prevents doxxing by immediately masking personal contacts and real names.
              </p>
            </div>

            {/* Auto AI Counsel Toggle */}
            <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-black flex items-center gap-1.5 font-mono uppercase">
                  <Bot className="w-4 h-4 text-black" />
                  Instant AI Counsel Responses
                </span>
                <input
                  type="checkbox"
                  checked={autoCounsel}
                  onChange={(e) => setAutoCounsel(e.target.checked)}
                  className="rounded border-2 border-black text-black accent-black focus:ring-0"
                />
              </div>
              <p className="text-[10px] text-black/70 font-medium">
                Automatically attaches an AI persona's reply to every new confession.
              </p>
            </div>

            {/* Optional Gemini API Key */}
            <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-black flex items-center gap-1.5 font-mono uppercase">
                  <Key className="w-4 h-4 text-black" />
                  Gemini API Key (Optional)
                </span>
                <span className="text-[9px] uppercase font-black px-1.5 py-0.5 rounded bg-[#CCFF00] text-black border border-black font-mono">
                  Offline Active
                </span>
              </div>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full bg-[#F8F5EE] border-2 border-black rounded-lg px-3 py-1.5 text-xs font-black text-black placeholder-black/40 pr-9 focus:outline-none focus:bg-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-black hover:text-slate-600"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Save Button */}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#FFE600] text-black border-2 border-black font-black text-xs uppercase tracking-wider shadow-[3px_3px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savedSuccess ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>SETTINGS SAVED! ★</span>
                </>
              ) : (
                <span>SAVE CONFIGURATION ★</span>
              )}
            </button>
          </form>

          {/* AI Persona Playground */}
          <div className="mt-8 pt-6 border-t-3 border-black space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-black flex items-center gap-1.5 font-mono">
              <Bot className="w-4 h-4 text-black" />
              AI Persona Test Box
            </h4>

            <div className="grid grid-cols-4 gap-1.5">
              {(Object.keys(AI_PERSONAS) as AIPersonaId[]).map((pId) => {
                const p = AI_PERSONAS[pId];
                return (
                  <button
                    key={pId}
                    type="button"
                    onClick={() => setTestPersona(pId)}
                    className={`p-2 rounded-xl border-2 border-black flex flex-col items-center gap-1 transition text-center cursor-pointer ${
                      testPersona === pId
                        ? 'bg-[#FFE600] shadow-none translate-x-0.5 translate-y-0.5'
                        : 'bg-white shadow-[2px_2px_0px_0px_#000] hover:-translate-y-0.5'
                    }`}
                  >
                    <span className="text-lg">{p.avatar}</span>
                    <span className="text-[10px] font-black line-clamp-1">{p.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder="Test confession: e.g. I have a crush on my TA..."
                  className="w-full bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] rounded-xl px-3 py-2 text-xs font-bold text-black placeholder-black/40 pr-8 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRunTest}
                  disabled={!testInput.trim() || isTesting}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-[#FFE600] border border-black text-black hover:bg-[#CCFF00] disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>

              {isTesting && (
                <div className="p-3 rounded-xl bg-white border-2 border-black font-mono font-black text-xs text-black animate-pulse">
                  Consulting {AI_PERSONAS[testPersona].name}...
                </div>
              )}

              {testOutput && (
                <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] text-xs font-bold text-black leading-relaxed">
                  <div className="flex items-center gap-1.5 font-black text-black mb-1 font-mono uppercase">
                    <span>{AI_PERSONAS[testPersona].avatar}</span>
                    <span>{AI_PERSONAS[testPersona].name}:</span>
                  </div>
                  "{testOutput}"
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pt-6 border-t-3 border-black text-center">
          <p className="text-[10px] text-black font-mono font-black">
            AURA SANCTUARY • NEO-BRUTALIST CREATIVE ENGINE
          </p>
        </div>
      </div>
    </div>
  );
};
