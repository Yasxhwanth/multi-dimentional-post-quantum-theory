import React, { useRef, useState } from 'react';
import type { Confession } from '../types';
import { soundFX } from '../services/soundEffects';
import {
  X,
  Download,
  Copy,
  Check,
  Sparkles,
  Smartphone,
  Square,
  Flame,
  Bot,
  Sliders,
  BookmarkCheck,
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { toPng } from 'html-to-image';

interface InstagramStudioModalProps {
  confession: Confession | null;
  onClose: () => void;
  instagramHandle: string;
  onToggleQueue?: (id: string) => void;
  onTogglePosted?: (id: string) => void;
}

type AspectRatio = 'story' | 'portrait' | 'square';
type CardStyle = 'canary' | 'bubblegum' | 'mint' | 'lime' | 'paper';

export const InstagramStudioModal: React.FC<InstagramStudioModalProps> = ({
  confession,
  onClose,
  instagramHandle,
  onToggleQueue,
  onTogglePosted,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('story');
  const [cardStyle, setCardStyle] = useState<CardStyle>('canary');
  const [handle, setHandle] = useState(instagramHandle || '@rnsit.confessions');
  const [headerTitle, setHeaderTitle] = useState('CONFESSION ARCHIVE');
  const [includeAIComment, setIncludeAIComment] = useState(true);
  const [selectedAICaptionIdx, setSelectedAICaptionIdx] = useState(0);
  const [textSizeMode, setTextSizeMode] = useState<'auto' | 'compact' | 'normal' | 'large'>('auto');

  const [copiedCaption, setCopiedCaption] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<'visual' | 'caption'>('visual');

  if (!confession) return null;

  const getComputedTypography = () => {
    if (textSizeMode === 'compact') {
      return 'text-[11px] sm:text-[12px] leading-tight';
    }
    if (textSizeMode === 'normal') {
      return 'text-[13px] sm:text-[15px] leading-snug';
    }
    if (textSizeMode === 'large') {
      return 'text-[16px] sm:text-[18px] leading-snug';
    }

    // Auto Mode: adapts to content length, aspect ratio, and AI comment
    const len = confession.content.length;
    const hasAI = includeAIComment && confession.aiComments.length > 0;

    if (aspectRatio === 'square') {
      if (hasAI) {
        if (len > 300) return 'text-[9.5px] leading-[13px]';
        if (len > 200) return 'text-[10.5px] leading-[14px]';
        if (len > 120) return 'text-[11.5px] leading-[15px]';
        if (len > 60) return 'text-[13px] leading-[17px]';
        return 'text-[14.5px] leading-snug';
      } else {
        if (len > 400) return 'text-[10px] leading-[13px]';
        if (len > 280) return 'text-[11px] leading-[14px]';
        if (len > 160) return 'text-[12.5px] leading-[16px]';
        if (len > 80) return 'text-[14px] leading-snug';
        return 'text-[16.5px] leading-snug';
      }
    }

    if (aspectRatio === 'portrait') {
      if (hasAI) {
        if (len > 380) return 'text-[10.5px] leading-[14px]';
        if (len > 250) return 'text-[12px] leading-[15px]';
        if (len > 140) return 'text-[13.5px] leading-[17px]';
        if (len > 70) return 'text-[15px] leading-snug';
        return 'text-[17px] leading-snug';
      } else {
        if (len > 450) return 'text-[11.5px] leading-[15px]';
        if (len > 280) return 'text-[13px] leading-[17px]';
        if (len > 150) return 'text-[15px] leading-snug';
        return 'text-[18px] leading-snug';
      }
    }

    // Story (9:16)
    if (len > 500) return 'text-[12.5px] leading-[16px]';
    if (len > 300) return 'text-[14.5px] leading-[19px]';
    if (len > 150) return 'text-[16.5px] leading-snug';
    return 'text-[19px] leading-snug';
  };

  const viralCaptions = [
    {
      label: '🍿 Tea Spiller (Max Comments)',
      caption: `Y'all need to be investigated for this one... 💀😭\n\nBe honest in the comments: are they in the wrong or did they have no choice? Drop your unfiltered take below 👇\n\nDM your own anonymous secret to be featured on our page. 100% confidential. 🔒\n\n#confessions #storytime #unspokenfeelings #explorepage #viral #collegelife #offmychest`,
    },
    {
      label: '🥀 Vulnerable & Relatable (High Shares)',
      caption: `"Some words are whispered to the dark because the silence was killing me." 🌙💔\n\nHow many of us are carrying secrets we can never say out loud? Send this to someone who understands silent battles.\n\nSend your anonymous confession via the link in our bio. ☁️✨\n\n#deepthoughts #relatable #heartbreak #nightthoughts #healingjourney #unspokenwords #explore`,
    },
    {
      label: '💀 Savage / Meme (Viral Saves)',
      caption: `The audacity here is Olympic tier and honestly? I respect the hustle 😭🏆\n\nTag that one friend who would 1000% pull this stunt without flinching. 💀\n\nWant your secret judged by the AI Sanctuary? Link in bio! 📲\n\n#chaotic #memesdaily #roommatestories #collegehumor #confessionpage #funnymemes`,
    },
  ];

  const styleStyles: Record<CardStyle, { bg: string; badgeBg: string; text: string }> = {
    canary: { bg: '#FFE600', badgeBg: '#FFFFFF', text: '#000000' },
    bubblegum: { bg: '#FF70A6', badgeBg: '#FFFFFF', text: '#000000' },
    mint: { bg: '#70D6FF', badgeBg: '#FFFFFF', text: '#000000' },
    lime: { bg: '#CCFF00', badgeBg: '#FFFFFF', text: '#000000' },
    paper: { bg: '#FFFFFF', badgeBg: '#FFE600', text: '#000000' },
  };

  const currentTheme = styleStyles[cardStyle];

  const aspectConfig: Record<AspectRatio, { aspectClass: string; label: string; icon: React.ReactNode; widthPx: number; heightPx: number }> = {
    story: {
      aspectClass: 'w-[330px] h-[585px]',
      label: 'Story (9:16)',
      icon: <Smartphone className="w-3.5 h-3.5" />,
      widthPx: 1080,
      heightPx: 1920,
    },
    portrait: {
      aspectClass: 'w-[330px] h-[415px]',
      label: 'Post (4:5)',
      icon: <Square className="w-3.5 h-3.5" />,
      widthPx: 1080,
      heightPx: 1350,
    },
    square: {
      aspectClass: 'w-[330px] h-[330px]',
      label: 'Square (1:1)',
      icon: <Square className="w-3.5 h-3.5" />,
      widthPx: 1080,
      heightPx: 1080,
    },
  };

  const handleDownloadHighRes = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    soundFX.playPop();

    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 3,
      });

      const link = document.createElement('a');
      link.download = `neo-confession-${aspectRatio}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      soundFX.playChime();
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyCaption = () => {
    soundFX.playPop();
    const cap = viralCaptions[selectedAICaptionIdx].caption;
    navigator.clipboard.writeText(cap);
    setCopiedCaption(true);
    soundFX.playChime();
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl p-5 sm:p-7 bg-[#F8F5EE] border-4 border-black shadow-[8px_8px_0px_0px_#000] my-6 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b-3 border-black mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FF70A6] border-2 border-black flex items-center justify-center text-black shadow-[3px_3px_0px_0px_#000]">
              <InstagramIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-black text-xl display-font uppercase">
                  INSTAGRAM CREATOR STUDIO ★
                </h3>
              </div>
              <p className="text-xs text-black/70 font-mono font-bold">
                Export 1080p Neo-Brutalist Poster Slides & Viral Captions
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundFX.playTick();
              onClose();
            }}
            className="p-1.5 rounded-lg border-2 border-black bg-white hover:bg-slate-200 text-black shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer font-black"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Card Preview Box */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center p-4 rounded-xl bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000] min-h-[460px]">
            {/* The Node for html-to-image */}
            <div
              ref={cardRef}
              className={`${aspectConfig[aspectRatio].aspectClass} relative rounded-2xl p-4 sm:p-5 flex flex-col justify-between overflow-hidden border-4 border-black shadow-[8px_8px_0px_0px_#000] transition-all`}
              style={{
                backgroundColor: currentTheme.bg,
                color: currentTheme.text,
              }}
            >
              {/* Card Top Header */}
              <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b-3 border-black shrink-0">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <span className="text-xl sm:text-2xl p-1 sm:p-1.5 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000]">
                    {confession.avatarEmoji}
                  </span>
                  <div>
                    <div className="text-[9px] sm:text-[10px] uppercase font-mono font-black tracking-widest text-black/60 truncate max-w-[130px]">
                      ★ {headerTitle} ★
                    </div>
                    <div className="text-xs sm:text-sm font-black text-black display-font truncate max-w-[130px]">
                      {confession.alias}
                    </div>
                  </div>
                </div>

                <span className="text-[10px] sm:text-xs font-black font-mono px-2 py-0.5 rounded-md border-2 border-black bg-black text-white shrink-0">
                  {confession.mood.label}
                </span>
              </div>

              {/* Main Text with Auto-Fit Typography & Scroll Protection */}
              <div className="flex-1 min-h-0 my-auto py-2 flex flex-col justify-center overflow-y-auto no-scrollbar">
                <p
                  className={`font-black tracking-tight ${getComputedTypography()}`}
                  style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}
                >
                  "{confession.content}"
                </p>

                {includeAIComment && confession.aiComments.length > 0 && (
                  <div className="mt-2 sm:mt-2.5 p-2 sm:p-2.5 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] shrink-0">
                    <div className="flex items-center gap-1.5 text-[9px] sm:text-[11px] font-black text-black mb-0.5 font-mono uppercase">
                      <Bot className="w-3 h-3 text-black shrink-0" />
                      <span className="truncate">{confession.aiComments[0].author}:</span>
                    </div>
                    <p className="text-[9.5px] sm:text-[11px] font-bold text-black italic leading-tight line-clamp-3">
                      "{confession.aiComments[0].content}"
                    </p>
                  </div>
                )}
              </div>

              {/* Footer Stamp with Handle */}
              <div className="pt-2 sm:pt-2.5 border-t-3 border-black flex items-center justify-between shrink-0">
                <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-black tracking-wide font-mono bg-white border-2 border-black px-2 py-0.5 rounded shadow-[1.5px_1.5px_0px_0px_#000]">
                  <InstagramIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black shrink-0" />
                  <span className="truncate max-w-[120px]">{handle}</span>
                </div>

                <div className="flex items-center gap-1 text-[10px] sm:text-xs font-mono font-black bg-black text-[#FFE600] px-2 py-0.5 rounded shrink-0">
                  <Flame className="w-3 h-3 text-[#FFE600] shrink-0" />
                  <span>{confession.mood.spiceLevel}% SPICE</span>
                </div>
              </div>
            </div>

            <span className="text-xs font-mono font-bold text-black/60 mt-3">
              Export resolution: {aspectConfig[aspectRatio].widthPx} × {aspectConfig[aspectRatio].heightPx}px
            </span>
          </div>

          {/* Controls Column */}
          <div className="lg:col-span-6 space-y-4">
            {/* Tabs */}
            <div className="flex items-center gap-2 p-1 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000]">
              <button
                type="button"
                onClick={() => {
                  soundFX.playTick();
                  setActiveTab('visual');
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-black uppercase transition cursor-pointer ${
                  activeTab === 'visual'
                    ? 'bg-[#FFE600] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000]'
                    : 'text-black/60 hover:text-black'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 inline mr-1" />
                Poster Design
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playTick();
                  setActiveTab('caption');
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-black uppercase transition cursor-pointer ${
                  activeTab === 'caption'
                    ? 'bg-[#FF70A6] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000]'
                    : 'text-black/60 hover:text-black'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 inline mr-1" />
                AI Viral Captions
              </button>
            </div>

            {activeTab === 'visual' ? (
              <div className="space-y-4">
                {/* Ratio Selector */}
                <div>
                  <label className="text-xs font-black text-black block mb-1 font-mono uppercase">
                    1. Format Ratio:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(aspectConfig) as AspectRatio[]).map((asp) => {
                      const isSel = aspectRatio === asp;
                      const c = aspectConfig[asp];
                      return (
                        <button
                          key={asp}
                          onClick={() => {
                            soundFX.playTick();
                            setAspectRatio(asp);
                          }}
                          className={`p-2.5 rounded-xl border-2 border-black flex flex-col items-center gap-1 transition cursor-pointer ${
                            isSel
                              ? 'bg-[#FFE600] shadow-none translate-x-0.5 translate-y-0.5'
                              : 'bg-white shadow-[3px_3px_0px_0px_#000] hover:-translate-y-0.5'
                          }`}
                        >
                          {c.icon}
                          <span className="text-xs font-black">{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color Style */}
                <div>
                  <label className="text-xs font-black text-black block mb-1 font-mono uppercase">
                    2. Poster Color:
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {(
                      [
                        { id: 'canary', label: 'Canary', bg: '#FFE600' },
                        { id: 'bubblegum', label: 'Pink', bg: '#FF70A6' },
                        { id: 'mint', label: 'Mint', bg: '#70D6FF' },
                        { id: 'lime', label: 'Lime', bg: '#CCFF00' },
                        { id: 'paper', label: 'Paper', bg: '#FFFFFF' },
                      ] as { id: CardStyle; label: string; bg: string }[]
                    ).map((st) => (
                      <button
                        key={st.id}
                        onClick={() => {
                          soundFX.playTick();
                          setCardStyle(st.id);
                        }}
                        className={`p-2 rounded-xl border-2 border-black flex flex-col items-center gap-1 transition cursor-pointer ${
                          cardStyle === st.id
                            ? 'bg-black text-white shadow-none translate-x-0.5 translate-y-0.5'
                            : 'bg-white text-black shadow-[2px_2px_0px_0px_#000]'
                        }`}
                      >
                        <div
                          className="w-5 h-5 rounded border border-black shadow-[1px_1px_0px_0px_#000]"
                          style={{ backgroundColor: st.bg }}
                        ></div>
                        <span className="text-[10px] font-black">{st.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Branding */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-black block mb-1 font-mono uppercase">
                      Handle:
                    </label>
                    <input
                      type="text"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      className="w-full bg-white border-2 border-black rounded-lg px-3 py-1.5 text-xs font-black text-black font-mono shadow-[2px_2px_0px_0px_#000]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-black block mb-1 font-mono uppercase">
                      Stamp Title:
                    </label>
                    <input
                      type="text"
                      value={headerTitle}
                      onChange={(e) => setHeaderTitle(e.target.value)}
                      className="w-full bg-white border-2 border-black rounded-lg px-3 py-1.5 text-xs font-black text-black font-mono shadow-[2px_2px_0px_0px_#000]"
                    />
                  </div>
                </div>

                {/* Text Size & Post Auto-Fit Control */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-black text-black font-mono uppercase">
                      3. Text Size & Post Fit:
                    </label>
                    <span className="text-[10px] font-mono font-black bg-black text-[#FFE600] px-2 py-0.5 rounded">
                      {confession.content.length} chars
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'Auto Fit' },
                        { id: 'compact', label: 'Compact' },
                        { id: 'normal', label: 'Normal' },
                        { id: 'large', label: 'Large' },
                      ] as { id: 'auto' | 'compact' | 'normal' | 'large'; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundFX.playTick();
                          setTextSizeMode(opt.id);
                        }}
                        className={`py-1.5 px-2 rounded-lg border-2 border-black text-xs font-black transition cursor-pointer ${
                          textSizeMode === opt.id
                            ? 'bg-[#FFE600] text-black shadow-none translate-x-0.5 translate-y-0.5'
                            : 'bg-white text-black shadow-[2px_2px_0px_0px_#000] hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] font-mono font-bold text-black/60 mt-1">
                    {textSizeMode === 'auto'
                      ? `✓ Auto-scaled for ${aspectConfig[aspectRatio].label} so long confessions never overflow.`
                      : `Manual scale override (${textSizeMode}).`}
                  </p>
                </div>

                {/* Toggle AI Sticker */}
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAIComment}
                    onChange={(e) => setIncludeAIComment(e.target.checked)}
                    className="rounded border-2 border-black accent-black"
                  />
                  <span className="text-xs font-black text-black">
                    Include AI Counsel Roast sticker on story
                  </span>
                </label>

                {/* Export CTA */}
                <button
                  onClick={handleDownloadHighRes}
                  disabled={isExporting}
                  className="w-full py-3.5 rounded-xl bg-[#FFE600] text-black border-3 border-black font-black text-xs uppercase tracking-wider shadow-[4px_4px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4 stroke-[2.5]" />
                  <span>
                    {isExporting ? 'RENDERING POSTER...' : `DOWNLOAD ${aspectConfig[aspectRatio].label} (PNG)`}
                  </span>
                </button>
              </div>
            ) : (
              /* Captions Tab */
              <div className="space-y-3">
                <span className="text-xs font-black text-black block font-mono uppercase">
                  Select Viral Hook:
                </span>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {viralCaptions.map((cap, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        soundFX.playTick();
                        setSelectedAICaptionIdx(idx);
                      }}
                      className={`p-3 rounded-xl border-2 border-black transition cursor-pointer ${
                        selectedAICaptionIdx === idx
                          ? 'bg-[#FF70A6] shadow-[3px_3px_0px_0px_#000]'
                          : 'bg-white shadow-[2px_2px_0px_0px_#000] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-black text-black">{cap.label}</span>
                        {selectedAICaptionIdx === idx && (
                          <span className="text-[10px] font-mono font-black uppercase flex items-center gap-1 bg-black text-white px-1.5 py-0.2 rounded">
                            <Check className="w-3 h-3 text-[#FFE600]" /> Selected
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-black/80 whitespace-pre-line line-clamp-3">
                        {cap.caption}
                      </p>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleCopyCaption}
                  className="w-full py-3.5 rounded-xl bg-[#CCFF00] text-black border-3 border-black font-black text-xs uppercase tracking-wider shadow-[4px_4px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copiedCaption ? (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>CAPTION COPIED TO CLIPBOARD! ★</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>COPY CAPTION & HASHTAGS ★</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Curator Tools */}
            <div className="pt-3 border-t-2 border-black flex items-center justify-between text-xs">
              <span className="font-mono font-black text-black uppercase">PAGE CURATOR:</span>
              <div className="flex items-center gap-2">
                {onToggleQueue && (
                  <button
                    onClick={() => {
                      soundFX.playPop();
                      onToggleQueue(confession.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl border-2 border-black font-black text-xs transition cursor-pointer flex items-center gap-1 ${
                      confession.isQueuedForInsta
                        ? 'bg-[#FF70A6] text-black shadow-none translate-x-0.5 translate-y-0.5'
                        : 'bg-white text-black shadow-[2px_2px_0px_0px_#000] hover:-translate-y-0.5'
                    }`}
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    <span>{confession.isQueuedForInsta ? 'Queued ★' : 'Queue Story'}</span>
                  </button>
                )}

                {onTogglePosted && (
                  <button
                    onClick={() => {
                      soundFX.playChime();
                      onTogglePosted(confession.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl border-2 border-black font-black text-xs transition cursor-pointer flex items-center gap-1 ${
                      confession.isPostedToInsta
                        ? 'bg-[#CCFF00] text-black shadow-none translate-x-0.5 translate-y-0.5'
                        : 'bg-white text-black shadow-[2px_2px_0px_0px_#000] hover:-translate-y-0.5'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{confession.isPostedToInsta ? 'Posted ★' : 'Mark Live'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
