import React, { useRef, useState } from 'react';
import type { Confession } from '../types';
import { THEMES } from '../services/storage';
import { X, Download, Copy, Check, Flame } from 'lucide-react';
import { toPng } from 'html-to-image';

interface ShareModalProps {
  confession: Confession | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ confession, onClose }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  if (!confession) return null;

  const themeConfig = THEMES[confession.theme] || THEMES.midnight;

  const handleDownloadImage = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2, // High resolution for mobile screens
      });
      const link = document.createElement('a');
      link.download = `rnsit-confession-${confession.id}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to export image:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(`"${confession.content}" — Confessed anonymously on RNSIT Confessions`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-3xl p-6 sm:p-7 glass-panel border border-white/15 shadow-2xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">✨</span>
            <h3 className="font-bold text-white text-base">Export Social Echo Card</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* The Card Render Box (Target for html-to-image) */}
        <div className="flex justify-center p-2 bg-black/40 rounded-2xl border border-white/5 overflow-hidden">
          <div
            ref={cardRef}
            className={`w-full max-w-[380px] rounded-3xl p-6 text-left relative overflow-hidden bg-gradient-to-br ${themeConfig.cardBg} border border-white/20 shadow-2xl`}
            style={{ minHeight: '380px', backgroundColor: '#090B12' }}
          >
            {/* Ambient Background Radial */}
            <div
              className="absolute -top-10 -right-10 w-44 h-44 rounded-full blur-3xl opacity-40 pointer-events-none"
              style={{ backgroundColor: themeConfig.accent }}
            ></div>

            {/* Top Brand & Alias */}
            <div className="relative z-10 flex items-center justify-between pb-4 border-b border-white/10 mb-5">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl p-2 rounded-2xl bg-white/10 border border-white/10">
                  {confession.avatarEmoji}
                </span>
                <div>
                  <h4 className="font-bold text-white text-sm tracking-wide">
                    {confession.alias}
                  </h4>
                  <span className="text-[10px] text-slate-300">Anonymous Voice</span>
                </div>
              </div>
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-[10px] text-slate-200 font-mono">
                <span>{confession.mood.emoji}</span>
                <span>{confession.mood.label}</span>
              </div>
            </div>

            {/* Confession Quote Text */}
            <div className="relative z-10 my-4">
              <span className="text-4xl text-violet-400/40 font-serif leading-none block -mb-2">“</span>
              <p className="text-white text-sm sm:text-base leading-relaxed font-normal selection:bg-violet-600">
                {confession.content}
              </p>
              <span className="text-4xl text-violet-400/40 font-serif leading-none block -mt-1 text-right">”</span>
            </div>

            {/* Spice and Tags */}
            <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/10 mt-4">
              <div className="flex items-center gap-1.5 text-xs text-rose-300">
                <Flame className="w-3.5 h-3.5" />
                <span className="font-mono text-[11px] font-bold">{confession.mood.spiceLevel}% Spice</span>
              </div>
              <div className="flex items-center gap-1">
                {confession.tags.slice(0, 2).map((t, idx) => (
                  <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-slate-200">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Bottom Watermark */}
            <div className="relative z-10 flex items-center justify-between pt-4 mt-3 border-t border-white/10 text-[10px] text-slate-400">
              <div className="flex items-center gap-1.5 font-bold tracking-wider text-slate-300">
                <span>★ RNSIT CONFESSIONS</span>
              </div>
              <span>zero-trace confession</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-2.5 mt-5">
          <button
            onClick={handleCopyText}
            className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-slate-200 hover:text-white hover:bg-white/[0.08] transition flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Text' : 'Copy Quote'}</span>
          </button>

          <button
            onClick={handleDownloadImage}
            disabled={isExporting}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 active:scale-95 text-xs font-bold text-white transition flex items-center gap-1.5 cursor-pointer shadow-lg shadow-violet-600/30"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Generating Image...' : 'Download Story Card (PNG)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
