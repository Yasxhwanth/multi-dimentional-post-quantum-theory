import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { CollegeBranch } from '../types';
import { SEASONAL_CHRISTMAS_MODE } from '../config/theme';
import { StickerSantaHat } from './ChristmasDecor';
import {
  ArcReactorSticker,
  CrackedMjolnirSticker,
  DoomMaskSticker,
  LatveriaSigilSticker,
} from './DoomsdayTakeover';

// ============================================================================
// INDUSTRIAL WRINKLED YELLOW DUCT TAPE
// ============================================================================
export const IndustrialDuctTape: React.FC<{
  className?: string;
  style?: React.CSSProperties;
  variant?: 'top-left' | 'bottom-right';
}> = ({ className = '', style = {}, variant = 'top-left' }) => (
  <div className={`absolute pointer-events-none select-none z-30 ${className}`} style={style}>
    <svg viewBox="0 0 170 54" className="w-full h-full drop-shadow-[2px_3px_6px_rgba(0,0,0,0.5)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`tg-${variant}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%"   stopColor="#B8860B" stopOpacity="0.90" />
          <stop offset="15%"  stopColor="#D4A017" stopOpacity="0.95" />
          <stop offset="42%"  stopColor="#F0C040" stopOpacity="0.93" />
          <stop offset="65%"  stopColor="#E8B520" stopOpacity="0.94" />
          <stop offset="85%"  stopColor="#D09010" stopOpacity="0.93" />
          <stop offset="100%" stopColor="#B07808" stopOpacity="0.90" />
        </linearGradient>
        <clipPath id={`tc-${variant}`}>
          <polygon points="0,6 5,0 11,7 17,1 23,8 29,2 35,7 170,0 170,54 140,54 29,54 24,48 18,54 12,47 6,54 0,48" />
        </clipPath>
      </defs>
      <g clipPath={`url(#tc-${variant})`}>
        <rect x="0" y="0" width="170" height="54" fill={`url(#tg-${variant})`} />
        <rect x="0" y="0" width="170" height="54" fill="#FFF" opacity="0.07" />
        <path d="M 32 0 Q 36 27 28 54"   stroke="rgba(0,0,0,0.25)"   strokeWidth="2.0" strokeLinecap="round" />
        <path d="M 33.5 0 Q 37.5 27 29.5 54" stroke="rgba(255,255,255,0.50)" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M 78 0 Q 86 28 80 54"   stroke="rgba(0,0,0,0.30)"   strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 79.5 0 Q 87.5 28 81.5 54" stroke="rgba(255,255,255,0.58)" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M 128 0 Q 122 22 130 54" stroke="rgba(0,0,0,0.22)"   strokeWidth="1.8" strokeLinecap="round" />
        <path d="M 129.5 0 Q 123.5 22 131.5 54" stroke="rgba(255,255,255,0.44)" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M 55 16 Q 92 24 128 18" stroke="rgba(255,255,255,0.28)" strokeWidth="0.9" strokeDasharray="3 2" />
        <path d="M 44 38 Q 88 44 136 36" stroke="rgba(0,0,0,0.13)" strokeWidth="0.9" />
      </g>
    </svg>
  </div>
);

// ============================================================================
// TICKET PUNCH HOLES — 2 holes length-wise (vertical) & 2 breadth-wise (horizontal)
// ============================================================================
export const TicketPunchHoles: React.FC<{ canvasBg?: string }> = ({ canvasBg = '#121212' }) => (
  <>
    {/* Breadth-wise: TOP EDGE (2 punch holes at 26% and 74% width) */}
    <div
      className="absolute top-0 -translate-y-1/2 z-20 pointer-events-none"
      style={{
        left: '26%',
        width: 26,
        height: 26,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />
    <div
      className="absolute top-0 -translate-y-1/2 z-20 pointer-events-none"
      style={{
        left: '74%',
        width: 26,
        height: 26,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />

    {/* Breadth-wise: BOTTOM EDGE (2 punch holes at 26% and 74% width) */}
    <div
      className="absolute bottom-0 translate-y-1/2 z-20 pointer-events-none"
      style={{
        left: '26%',
        width: 26,
        height: 26,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />
    <div
      className="absolute bottom-0 translate-y-1/2 z-20 pointer-events-none"
      style={{
        left: '74%',
        width: 26,
        height: 26,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />

    {/* Length-wise: LEFT EDGE (2 punch holes at 32% and 68% height) */}
    <div
      className="absolute left-0 -translate-x-1/2 z-20 pointer-events-none"
      style={{
        top: '32%',
        width: 28,
        height: 28,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />
    <div
      className="absolute left-0 -translate-x-1/2 z-20 pointer-events-none"
      style={{
        top: '68%',
        width: 28,
        height: 28,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />

    {/* Length-wise: RIGHT EDGE (2 punch holes at 32% and 68% height) */}
    <div
      className="absolute right-0 translate-x-1/2 z-20 pointer-events-none"
      style={{
        top: '32%',
        width: 28,
        height: 28,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />
    <div
      className="absolute right-0 translate-x-1/2 z-20 pointer-events-none"
      style={{
        top: '68%',
        width: 28,
        height: 28,
        borderRadius: '50%',
        backgroundColor: canvasBg,
        border: '3px solid #111',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)',
      }}
    />
  </>
);

// ============================================================================
// GREEN CIRCULAR RUBBER INK STAMP — "VERIFIED"
// ============================================================================
export const RubberStampVerified: React.FC<{ branch?: CollegeBranch; className?: string }> = ({ branch = 'CAMPUS', className = '' }) => {
  const inner = { CSE: 'COMPILED', AIML: 'CONVERGED', ECE: 'GROUNDED', ISE: 'COMMITTED', MECH: 'TORQUED', CIVIL: 'CERTIFIED', CAMPUS: 'VERIFIED' }[branch] ?? 'VERIFIED';
  return (
    <div className={`relative select-none pointer-events-none transform -rotate-12 ${className}`} style={{ opacity: 0.88 }}>
      <div className="w-24 h-24 rounded-full border-[2.5px] border-dashed border-[#1a9e3f] flex items-center justify-center p-1.5">
        <div className="w-full h-full rounded-full border-[2px] border-solid border-[#1a9e3f] flex flex-col items-center justify-center gap-0.5 px-1">
          <span className="text-[6.5px] font-mono font-black text-[#1a9e3f] uppercase tracking-[0.18em] leading-none pt-1">★ VERIFIED ★</span>
          <div className="border-y-2 border-[#1a9e3f] px-1.5 py-0.5 my-0.5 bg-[#1a9e3f]/10 w-full text-center">
            <span className="font-mono font-black text-[11px] tracking-widest uppercase text-[#1a9e3f] leading-none">{inner}</span>
          </div>
          <span className="text-[6.5px] font-mono font-black text-[#1a9e3f] uppercase tracking-[0.18em] leading-none pb-1">★ VERIFIED ★</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// HOT-PINK RECTANGULAR RUBBER STAMP — "💀 ANONYMOUS"
// ============================================================================
export const RubberStampAnonymous: React.FC<{ branch?: CollegeBranch; className?: string }> = ({ branch = 'CAMPUS', className = '' }) => {
  const label = { CSE: 'NO LOGS', AIML: 'ZERO LOSS', ECE: 'NO SIGNAL', ISE: 'ENCRYPTED', MECH: 'NO RECEIPT', CIVIL: 'ANONYMOUS', CAMPUS: 'ANONYMOUS' }[branch] ?? 'ANONYMOUS';
  return (
    <div className={`relative select-none pointer-events-none transform rotate-6 ${className}`} style={{ opacity: 0.88 }}>
      <div className="px-3 py-1.5 rounded-sm border-[2.5px] border-[#FF007F] bg-[#FF007F]/10 flex items-center gap-1.5 shadow-[0_0_3px_rgba(255,0,127,0.5)]">
        <ShieldAlert className="w-4 h-4 text-[#FF007F] shrink-0" strokeWidth={2.5} />
        <span className="font-mono font-black text-sm tracking-wider uppercase text-[#FF007F] leading-none">{label}</span>
      </div>
    </div>
  );
};

// ============================================================================
// === ALL DIE-CUT VINYL STICKERS — MASSIVE COLLECTION ========================
// ============================================================================

// 1. GREEN PIXEL SMILEY (classic — Santa hat in December, or Dr. Doom Steel Mask + Hood during Doomsday)
export const StickerPixelSmiley: React.FC<{ branch?: CollegeBranch; size?: number; className?: string; hideSantaHat?: boolean }> = ({ branch = 'CAMPUS', size = 68, className = '', hideSantaHat = false }) => {
  if (hideSantaHat) {
    return (
      <div className={`relative select-none ${className}`}>
        <svg viewBox="0 0 88 88" style={{ width: size * 1.15, height: size * 1.15 }} className="relative z-10 drop-shadow-[3px_3px_0px_rgba(0,0,0,0.92)]" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="smileyDoomHood" x1="12" y1="6" x2="76" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#166534" />
              <stop offset="55%" stopColor="#0C351B" />
              <stop offset="100%" stopColor="#041209" />
            </linearGradient>
            <linearGradient id="smileyDoomSteel" x1="18" y1="16" x2="70" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="38%" stopColor="#94A3B8" />
              <stop offset="78%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>

          {/* White Die-Cut Vinyl Backing */}
          <path d="M12 72C9 42 18 9 44 6C70 9 79 42 76 72L60 79L44 77L28 79L12 72Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" strokeLinejoin="round" />

          {/* Latverian Emerald Hood Cowl */}
          <path d="M12 72C9 42 18 9 44 6C70 9 79 42 76 72L60 79L44 77L28 79L12 72Z" fill="url(#smileyDoomHood)" stroke="#0A0A0A" strokeWidth="3" strokeLinejoin="round" />
          <path d="M19 67Q24 44 22 28" stroke="#22C55E" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" />
          <path d="M69 67Q64 44 66 28" stroke="#020A05" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />

          {/* Green Pixel Smiley Face Tucked Inside the Doom Hood */}
          <circle cx="44" cy="46" r="27" fill="#111" />
          <circle cx="44" cy="46" r="25" fill="#3CD070" />

          {/* Iconic Classic Black Pixel Smile Visible Below Mask Bridge */}
          <g fill="#111">
            <rect x="28" y="53" width="6.5" height="4.5" />
            <rect x="34.5" y="57.5" width="6.5" height="4.5" />
            <rect x="41" y="59" width="6" height="4.5" />
            <rect x="47" y="57.5" width="6.5" height="4.5" />
            <rect x="53.5" y="53" width="6.5" height="4.5" />
          </g>

          {/* Riveted Hammered-Steel Dr. Doom Faceplate / Brow Mask Worn Over Upper Face */}
          <path
            d="M19 36C21 21 31 18 44 18C57 18 67 21 69 36L66 50L55 47L44 53L33 47L22 50L19 36Z"
            fill="url(#smileyDoomSteel)"
            stroke="#0A0A0A"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Steel Nose Ridge & Cheek Shading */}
          <path d="M44 21L40 48L44 52L48 48L44 21Z" fill="#F8FAFC" opacity="0.72" />
          <path d="M21 36L34 40L32 47L22 49Z" fill="#334155" opacity="0.45" />
          <path d="M67 36L54 40L56 47L66 49Z" fill="#1E293B" opacity="0.5" />
          {/* Heavy Scowling Brow Line & Rivets */}
          <path d="M22 30L44 36L66 30" stroke="#0A0A0A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="26" cy="25" r="1.5" fill="#1E293B" />
          <circle cx="62" cy="25" r="1.5" fill="#1E293B" />
          {/* Battle Scar */}
          <path d="M25 26L33 32" stroke="#7C2D12" strokeWidth="1.9" strokeLinecap="round" />

          {/* Glowing Slit Eyes Inside Mask */}
          <path d="M25 34L39 38L37 43L26 40Z" fill="#050806" stroke="#0A0A0A" strokeWidth="1.2" />
          <path d="M63 34L49 38L51 43L62 40Z" fill="#050806" stroke="#0A0A0A" strokeWidth="1.2" />
          <path d="M28 36.5L36 39L35 41L28 38.5Z" fill="#00FF66" />
          <path d="M60 36.5L52 39L53 41L60 38.5Z" fill="#00FF66" />
          <path d="M30 37.3L34.5 38.8" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M58 37.3L53.5 38.8" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />

          {/* Gold Hood Collar Clasps */}
          <circle cx="21" cy="70" r="4.8" fill="#F59E0B" stroke="#0A0A0A" strokeWidth="2" />
          <circle cx="67" cy="70" r="4.8" fill="#F59E0B" stroke="#0A0A0A" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative select-none ${className}`}>
      {SEASONAL_CHRISTMAS_MODE && (
        <StickerSantaHat className="absolute -top-[46%] -left-[2%] w-[96%] -rotate-[11deg] z-20" />
      )}
      <svg viewBox="0 0 72 72" style={{ width: size, height: size }} className="relative z-10 drop-shadow-[3px_3px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="36" cy="36" r="34" fill="white" />
        <circle cx="36" cy="36" r="31" fill="#111" />
        <circle cx="36" cy="36" r="29" fill="#3CD070" />
        {branch === 'CSE' ? (
          <g fill="#111">
            <rect x="22" y="23" width="8" height="10" rx="1" />
            <rect x="42" y="23" width="8" height="10" rx="1" />
            <rect x="20" y="41" width="6" height="5" /><rect x="26" y="46" width="8" height="5" /><rect x="34" y="46" width="4" height="5" /><rect x="38" y="41" width="6" height="5" /><rect x="44" y="41" width="8" height="5" />
          </g>
        ) : branch === 'AIML' ? (
          <g fill="#111">
            <rect x="20" y="24" width="12" height="8" rx="1.5" /><rect x="40" y="24" width="12" height="8" rx="1.5" />
            <rect x="22" y="26" width="4" height="4" fill="#3CD070" /><rect x="42" y="26" width="4" height="4" fill="#3CD070" />
            <rect x="20" y="41" width="32" height="6" rx="1" />
            <line x1="27" y1="41" x2="27" y2="47" stroke="#3CD070" strokeWidth="2.5" /><line x1="34" y1="41" x2="34" y2="47" stroke="#3CD070" strokeWidth="2.5" /><line x1="41" y1="41" x2="41" y2="47" stroke="#3CD070" strokeWidth="2.5" />
          </g>
        ) : (
          <g fill="#111">
            <rect x="22" y="22" width="8" height="11" rx="0.5" /><rect x="42" y="22" width="8" height="11" rx="0.5" />
            <rect x="19" y="40" width="7" height="5" /><rect x="26" y="45" width="7" height="5" /><rect x="33" y="47" width="6" height="5" /><rect x="39" y="45" width="7" height="5" /><rect x="46" y="40" width="7" height="5" />
          </g>
        )}
      </svg>
    </div>
  );
};

// 2. IRIDESCENT 4-POINT SPARKLE STAR ✦
export const StickerSparkleStar: React.FC<{ size?: number; className?: string }> = ({ size = 56, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 64 64" style={{ width: size, height: size }} className="drop-shadow-[2px_2px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ssg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A7F3D0" /><stop offset="25%" stopColor="#BAE6FD" />
          <stop offset="55%" stopColor="#DDD6FE" /><stop offset="80%" stopColor="#FBCFE8" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
      </defs>
      <path d="M32 2 Q33 25 56 32 Q33 39 32 62 Q31 39 8 32 Q31 25 32 2Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round" />
      <path d="M32 2 Q33 25 56 32 Q33 39 32 62 Q31 39 8 32 Q31 25 32 2Z" stroke="#000" strokeWidth="2.8" fill="none" strokeLinejoin="round" />
      <path d="M32 5 Q33 24 54 32 Q33 40 32 59 Q31 40 10 32 Q31 24 32 5Z" fill="url(#ssg)" />
      <path d="M32 8 Q32.5 23 48 32 Q32.5 26 32 8Z" fill="#FFF" opacity="0.60" />
    </svg>
  </div>
);

// 3. GOLDEN 5-POINT STAR ★
export const StickerGoldenStar: React.FC<{ size?: number; className?: string }> = ({ size = 36, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 52 52" style={{ width: size, height: size }} className="drop-shadow-[2px_2px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M26 3 L32.5 18 L49 20 L37 31 L40 48 L26 40 L12 48 L15 31 L3 20 L19.5 18Z" fill="white" stroke="white" strokeWidth="5" strokeLinejoin="round" />
      <path d="M26 3 L32.5 18 L49 20 L37 31 L40 48 L26 40 L12 48 L15 31 L3 20 L19.5 18Z" fill="#FFE600" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  </div>
);

// 4. MINI SPARKLE ✦ (accent)
export const StickerMiniSparkle: React.FC<{ color?: string; size?: number; className?: string }> = ({ color = '#C084FC', size = 22, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 32 32" style={{ width: size, height: size }} className="drop-shadow-[1px_1px_0px_rgba(0,0,0,0.8)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 2 Q16.5 12 26 16 Q16.5 20 16 30 Q15.5 20 6 16 Q15.5 12 16 2Z" fill="white" stroke="white" strokeWidth="3" />
      <path d="M16 2 Q16.5 12 26 16 Q16.5 20 16 30 Q15.5 20 6 16 Q15.5 12 16 2Z" fill={color} stroke="#000" strokeWidth="1.3" />
    </svg>
  </div>
);

// 5. COMIC SPEECH BUBBLE "OOPS!" / branch action tag
export const StickerOops: React.FC<{ text?: string; bg?: string; textColor?: string; size?: 'sm' | 'md' | 'lg'; className?: string }> = ({ text = 'OOPS!', bg = 'bg-[#FFE600]', textColor = 'text-black', size = 'md', className = '' }) => {
  const textSize = size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm';
  return (
    <div className={`relative select-none inline-block ${className}`}>
      <div className="p-[4px] rounded-[14px] bg-white border-[2.5px] border-black shadow-[4px_4px_0px_#000]">
        <div className={`px-3.5 py-1.5 rounded-[10px] border-2 border-black ${bg} ${textColor} comic-font ${textSize} tracking-wider uppercase leading-none`}>{text}</div>
      </div>
      <div className="absolute -bottom-3 left-5 w-4 h-3 overflow-hidden">
        <div className="w-5 h-5 bg-white rotate-45 border-r-[2.5px] border-b-[2.5px] border-black transform -translate-y-2.5 translate-x-0.5" />
      </div>
    </div>
  );
};

// 5B. POP-ART COMIC ACTION STARBURST ("POW!", "ZAP!", "TEA!", "BAM!")
export const StickerComicBurst: React.FC<{
  text?: string;
  fill?: string;
  textColor?: string;
  size?: number;
  className?: string;
}> = ({ text = 'POW!', fill = '#FFE600', textColor = '#0A0A0A', size = 66, className = '' }) => (
  <div className={`relative select-none inline-flex items-center justify-center ${className}`}>
    <svg viewBox="0 0 110 92" style={{ width: size, height: size * 0.84 }} className="drop-shadow-[3.5px_3.5px_0px_#000]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="burstDots" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.2" fill="#000000" fillOpacity="0.14" />
        </pattern>
      </defs>
      <polygon
        points="55,3 67,22 90,9 84,31 107,37 88,52 105,71 80,72 86,89 63,76 51,90 44,73 21,86 28,65 5,68 22,49 4,32 28,29 22,9 44,22"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <polygon
        points="55,5 67,23 89,11 83,32 105,38 87,52 103,70 79,71 84,87 63,75 52,88 44,72 22,84 29,64 7,66 23,49 6,33 29,30 23,11 45,23"
        fill={fill}
        stroke="#0A0A0A"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <polygon
        points="55,5 67,23 89,11 83,32 105,38 87,52 103,70 79,71 84,87 63,75 52,88 44,72 22,84 29,64 7,66 23,49 6,33 29,30 23,11 45,23"
        fill="url(#burstDots)"
      />
      <text
        x="56"
        y="57"
        textAnchor="middle"
        fontFamily="'Bangers', 'Space Grotesk', sans-serif"
        fontSize="22"
        letterSpacing="1.5"
        fill="#00E5FF"
      >
        {text}
      </text>
      <text
        x="54"
        y="55"
        textAnchor="middle"
        fontFamily="'Bangers', 'Space Grotesk', sans-serif"
        fontSize="22"
        letterSpacing="1.5"
        fill={textColor}
        stroke="#0A0A0A"
        strokeWidth={textColor === '#FFFFFF' ? '2' : '0.8'}
        paintOrder="stroke fill"
      >
        {text}
      </text>
    </svg>
  </div>
);

// 5C. IRIDESCENT COLLECTOR HOLOGRAM PRISM SEAL
export const StickerHoloSeal: React.FC<{ size?: number; className?: string }> = ({ size = 56, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 72 72" style={{ width: size, height: size }} className="drop-shadow-[2px_2px_0px_#000] animate-holo-seal" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="holoPrismGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFE600" />
          <stop offset="30%" stopColor="#00E5FF" />
          <stop offset="65%" stopColor="#FF1E6E" />
          <stop offset="100%" stopColor="#A3E635" />
        </linearGradient>
      </defs>
      <circle cx="36" cy="36" r="33" fill="#0A0A0A" />
      <circle cx="36" cy="36" r="30" fill="url(#holoPrismGrad)" stroke="#FFFFFF" strokeWidth="2" />
      <polygon points="36,10 43,28 62,36 43,44 36,62 29,44 10,36 29,28" fill="#FFFFFF" fillOpacity="0.85" stroke="#0A0A0A" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="36" cy="36" r="10" fill="#0A0A0A" />
      <text x="36" y="39" textAnchor="middle" fontFamily="monospace" fontWeight="900" fontSize="8" fill="#FFE600">MINT</text>
    </svg>
  </div>
);

// 5D. MASKED COMIC HERO DIE-CUT STICKER
export const StickerMaskedHero: React.FC<{ color?: string; size?: number; className?: string }> = ({ color = '#00E5FF', size = 56, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 76 76" style={{ width: size, height: size }} className="drop-shadow-[3px_3px_0px_#000]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="38" cy="38" r="35" fill="#FFFFFF" />
      <circle cx="38" cy="38" r="31" fill={color} stroke="#0A0A0A" strokeWidth="3.5" />
      <path d="M16 64 C18 46 26 42 38 42 C50 42 58 46 60 64 Z" fill="#0A0A0A" />
      <circle cx="38" cy="30" r="16" fill="#0A0A0A" />
      <path d="M22 28 C27 23 33 24 38 28 C43 24 49 23 54 28 L51 36 C45 38 41 34 38 32 C35 34 31 38 25 36 Z" fill="#FFE600" stroke="#0A0A0A" strokeWidth="2" />
      <polygon points="26,29 34,31 32,34 26,33" fill="#FFFFFF" />
      <polygon points="50,29 42,31 44,34 50,33" fill="#FFFFFF" />
    </svg>
  </div>
);

// 6. HOLOGRAPHIC HEART 💜 (love / drama sticker)
export const StickerHeart: React.FC<{ size?: number; className?: string }> = ({ size = 52, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 56" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="hg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F472B6" /><stop offset="50%" stopColor="#C084FC" /><stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
      </defs>
      <path d="M30 51 L6 28 C1 23 1 14 8 10 C14 6 21 9 25 14 L30 20 L35 14 C39 9 46 6 52 10 C59 14 59 23 54 28 Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round" />
      <path d="M30 51 L6 28 C1 23 1 14 8 10 C14 6 21 9 25 14 L30 20 L35 14 C39 9 46 6 52 10 C59 14 59 23 54 28 Z" fill="url(#hg)" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M20 18 Q22 24 30 30 Q22 20 20 18Z" fill="white" opacity="0.55" />
    </svg>
  </div>
);

// 7. PIXEL LIGHTNING BOLT ⚡
export const StickerLightning: React.FC<{ color?: string; size?: number; className?: string }> = ({ color = '#FFE600', size = 48, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 44 60" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M28 2 L6 34 L20 34 L14 58 L40 24 L26 24 Z" fill="white" stroke="white" strokeWidth="5" strokeLinejoin="round" />
      <path d="M28 2 L6 34 L20 34 L14 58 L40 24 L26 24 Z" fill={color} stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M28 6 L12 30 L22 28Z" fill="white" opacity="0.45" />
    </svg>
  </div>
);

// 8. FLAME 🔥 (spice level / MECH power)
export const StickerFlame: React.FC<{ size?: number; className?: string }> = ({ size = 50, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 50 62" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="fg" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FBBF24" /><stop offset="45%" stopColor="#EF4444" /><stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
      </defs>
      {/* White die-cut shell */}
      <path d="M25 2 C30 10 42 8 38 22 C36 28 42 30 40 36 C38 44 30 50 25 60 C20 50 12 44 10 36 C8 30 14 28 12 22 C8 8 20 10 25 2Z" fill="white" stroke="white" strokeWidth="5" strokeLinejoin="round"/>
      <path d="M25 2 C30 10 42 8 38 22 C36 28 42 30 40 36 C38 44 30 50 25 60 C20 50 12 44 10 36 C8 30 14 28 12 22 C8 8 20 10 25 2Z" fill="url(#fg)" stroke="#000" strokeWidth="2.5" strokeLinejoin="round"/>
      {/* Inner core flame */}
      <path d="M25 20 C27 24 32 24 30 30 C29 34 25 38 25 44 C25 38 21 34 20 30 C18 24 23 24 25 20Z" fill="#FEF3C7" opacity="0.80"/>
    </svg>
  </div>
);

// 9. PIXELATED BOMB 💣
export const StickerBomb: React.FC<{ size?: number; className?: string }> = ({ size = 50, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 60" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut */}
      <circle cx="28" cy="36" r="21" fill="white" stroke="white" strokeWidth="6" />
      {/* Bomb body */}
      <circle cx="28" cy="36" r="18" fill="#222" stroke="#000" strokeWidth="2.5" />
      {/* Shine */}
      <circle cx="22" cy="30" r="4" fill="white" opacity="0.25" />
      {/* Fuse */}
      <path d="M42 24 Q52 14 46 6" stroke="white" strokeWidth="5" strokeLinecap="round" fill="none"/>
      <path d="M42 24 Q52 14 46 6" stroke="#000" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
      {/* Fuse spark */}
      <circle cx="45" cy="7" r="4" fill="#FFE600" stroke="#000" strokeWidth="2"/>
      <line x1="43" y1="4" x2="41" y2="1" stroke="#FF6B00" strokeWidth="2" strokeLinecap="round"/>
      <line x1="47" y1="4" x2="49" y2="1" stroke="#FF6B00" strokeWidth="2" strokeLinecap="round"/>
      <line x1="45" y1="3" x2="45" y2="0" stroke="#FFE600" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  </div>
);

// 10. GLITCHY GHOST 👻
export const StickerGhost: React.FC<{ size?: number; className?: string }> = ({ size = 52, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 56 64" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut shell */}
      <path d="M28 4 C12 4 4 16 4 28 L4 56 L11 50 L18 56 L25 50 L32 56 L39 50 L46 56 L46 50 L52 56 L52 28 C52 16 44 4 28 4Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round"/>
      {/* Ghost body */}
      <path d="M28 6 C14 6 6 17 6 28 L6 54 L12 48 L18 54 L24 48 L30 54 L36 48 L42 54 L48 48 L48 54 L50 54 L50 28 C50 17 42 6 28 6Z" fill="#E0E7FF" stroke="#000" strokeWidth="2.5" strokeLinejoin="round"/>
      {/* Eyes */}
      <ellipse cx="21" cy="28" rx="5" ry="6" fill="#312E81"/>
      <ellipse cx="35" cy="28" rx="5" ry="6" fill="#312E81"/>
      <circle cx="23" cy="27" r="1.5" fill="white"/>
      <circle cx="37" cy="27" r="1.5" fill="white"/>
    </svg>
  </div>
);

// 11. CROWN 👑
export const StickerCrown: React.FC<{ size?: number; className?: string }> = ({ size = 48, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 48" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut shell */}
      <path d="M4 44 L6 20 L18 32 L30 6 L42 32 L54 20 L56 44 Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round"/>
      <path d="M4 44 L6 20 L18 32 L30 6 L42 32 L54 20 L56 44 Z" fill="#FFE600" stroke="#000" strokeWidth="2.5" strokeLinejoin="round"/>
      {/* Band */}
      <rect x="4" y="40" width="52" height="8" rx="2" fill="#D97706" stroke="#000" strokeWidth="2.5"/>
      {/* Gems */}
      <circle cx="30" cy="12" r="3.5" fill="#EC4899" stroke="#000" strokeWidth="1.5"/>
      <circle cx="16" cy="31" r="2.5" fill="#3B82F6" stroke="#000" strokeWidth="1.5"/>
      <circle cx="44" cy="31" r="2.5" fill="#10B981" stroke="#000" strokeWidth="1.5"/>
    </svg>
  </div>
);

// 12. RETRO TV / GLITCH SCREEN 📺
export const StickerRetroTV: React.FC<{ size?: number; className?: string }> = ({ size = 54, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 64 56" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut */}
      <rect x="2" y="2" width="60" height="52" rx="8" fill="white" stroke="white" strokeWidth="6"/>
      {/* TV body */}
      <rect x="4" y="4" width="56" height="48" rx="6" fill="#1E1B4B" stroke="#000" strokeWidth="2.5"/>
      {/* Screen */}
      <rect x="10" y="8" width="38" height="28" rx="3" fill="#000" stroke="#4F46E5" strokeWidth="1.5"/>
      {/* Glitch lines */}
      <rect x="10" y="14" width="38" height="2" fill="#3CD070" opacity="0.8"/>
      <rect x="10" y="22" width="38" height="1" fill="#38BDF8" opacity="0.6"/>
      <rect x="10" y="30" width="38" height="1.5" fill="#FF007F" opacity="0.7"/>
      {/* Text on screen */}
      <text x="29" y="24" textAnchor="middle" fontSize="6" fill="#FFE600" fontFamily="monospace" fontWeight="bold">NO LOGS</text>
      {/* Antenna */}
      <line x1="22" y1="8" x2="14" y2="2" stroke="#000" strokeWidth="2.5" strokeLinecap="round"/>
      <line x1="38" y1="8" x2="46" y2="2" stroke="#000" strokeWidth="2.5" strokeLinecap="round"/>
      {/* Controls */}
      <circle cx="54" cy="18" r="3" fill="#FF007F" stroke="#000" strokeWidth="1.5"/>
      <circle cx="54" cy="28" r="3" fill="#FFE600" stroke="#000" strokeWidth="1.5"/>
      {/* Legs */}
      <rect x="20" y="44" width="6" height="8" rx="1" fill="#374151" stroke="#000" strokeWidth="2"/>
      <rect x="38" y="44" width="6" height="8" rx="1" fill="#374151" stroke="#000" strokeWidth="2"/>
    </svg>
  </div>
);

// 13. CASSETTE TAPE 📼
export const StickerCassette: React.FC<{ size?: number; className?: string }> = ({ size = 52, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 72 48" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut shell */}
      <rect x="2" y="2" width="68" height="44" rx="6" fill="white" stroke="white" strokeWidth="6"/>
      {/* Body */}
      <rect x="4" y="4" width="64" height="40" rx="4" fill="#FF007F" stroke="#000" strokeWidth="2.5"/>
      {/* Window */}
      <rect x="14" y="10" width="44" height="20" rx="3" fill="black" stroke="#000" strokeWidth="2"/>
      {/* Reels */}
      <circle cx="26" cy="20" r="7" fill="#222" stroke="white" strokeWidth="1.5"/>
      <circle cx="46" cy="20" r="7" fill="#222" stroke="white" strokeWidth="1.5"/>
      <circle cx="26" cy="20" r="2.5" fill="white"/>
      <circle cx="46" cy="20" r="2.5" fill="white"/>
      {/* Tape string */}
      <path d="M 26 20 Q 36 26 46 20" stroke="white" strokeWidth="1.5" fill="none" strokeDasharray="2 1"/>
      {/* Text */}
      <text x="36" y="38" textAnchor="middle" fontSize="5.5" fill="white" fontFamily="monospace" fontWeight="bold">NO SNITCHES</text>
    </svg>
  </div>
);

// 14. EYES (suspicious / judging) 👀
export const StickerEyes: React.FC<{ size?: number; className?: string }> = ({ size = 56, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 72 36" style={{ width: size, height: size * 0.5 }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut */}
      <ellipse cx="20" cy="18" rx="17" ry="14" fill="white" stroke="white" strokeWidth="6"/>
      <ellipse cx="52" cy="18" rx="17" ry="14" fill="white" stroke="white" strokeWidth="6"/>
      {/* Eye whites */}
      <ellipse cx="20" cy="18" rx="14" ry="11" fill="white" stroke="#000" strokeWidth="2.5"/>
      <ellipse cx="52" cy="18" rx="14" ry="11" fill="white" stroke="#000" strokeWidth="2.5"/>
      {/* Irises */}
      <circle cx="22" cy="19" r="6" fill="#1E40AF"/>
      <circle cx="54" cy="19" r="6" fill="#1E40AF"/>
      {/* Pupils */}
      <circle cx="23" cy="19" r="3" fill="#000"/>
      <circle cx="55" cy="19" r="3" fill="#000"/>
      {/* Glint */}
      <circle cx="24.5" cy="17.5" r="1.2" fill="white"/>
      <circle cx="56.5" cy="17.5" r="1.2" fill="white"/>
    </svg>
  </div>
);

// 15. DRIP "100" (clout sticker)
export const StickerHundred: React.FC<{ size?: number; className?: string }> = ({ size = 48, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 56" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="hund" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EF4444"/><stop offset="100%" stopColor="#B91C1C"/>
        </linearGradient>
      </defs>
      {/* White die-cut */}
      <rect x="2" y="2" width="56" height="52" rx="10" fill="white" stroke="white" strokeWidth="6"/>
      <rect x="4" y="4" width="52" height="48" rx="8" fill="url(#hund)" stroke="#000" strokeWidth="2.5"/>
      {/* 100 text */}
      <text x="30" y="30" textAnchor="middle" fontSize="20" fill="white" fontFamily="monospace" fontWeight="900" letterSpacing="1">100</text>
      {/* Drip drops */}
      <path d="M15 44 Q15 50 15 50 Q12 50 12 47 Q12 44 15 44Z" fill="#B91C1C" stroke="#000" strokeWidth="1.5"/>
      <path d="M28 46 Q28 53 28 53 Q25 53 25 50 Q25 46 28 46Z" fill="#B91C1C" stroke="#000" strokeWidth="1.5"/>
      <path d="M42 44 Q42 51 42 51 Q39 51 39 48 Q39 44 42 44Z" fill="#B91C1C" stroke="#000" strokeWidth="1.5"/>
      {/* Stars */}
      <text x="8" y="20" fontSize="8" fill="#FFE600">★</text>
      <text x="49" y="20" fontSize="8" fill="#FFE600">★</text>
    </svg>
  </div>
);

// 16. CHERRY 🍒 (cute/campus)
export const StickerCherry: React.FC<{ size?: number; className?: string }> = ({ size = 48, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 64" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Stems */}
      <path d="M20 30 Q28 10 38 14" stroke="white" strokeWidth="6" strokeLinecap="round" fill="none"/>
      <path d="M40 30 Q38 14 38 14" stroke="white" strokeWidth="6" strokeLinecap="round" fill="none"/>
      <path d="M20 30 Q28 10 38 14" stroke="#2D6A4F" strokeWidth="3" strokeLinecap="round" fill="none"/>
      <path d="M40 30 Q38 14 38 14" stroke="#2D6A4F" strokeWidth="3" strokeLinecap="round" fill="none"/>
      {/* Leaf */}
      <path d="M38 14 Q46 8 44 18 Q40 16 38 14Z" fill="white" stroke="white" strokeWidth="3"/>
      <path d="M38 14 Q46 8 44 18 Q40 16 38 14Z" fill="#3CD070" stroke="#000" strokeWidth="2"/>
      {/* Cherry left */}
      <circle cx="17" cy="40" r="13" fill="white" stroke="white" strokeWidth="6"/>
      <circle cx="17" cy="40" r="11" fill="#EF4444" stroke="#000" strokeWidth="2.5"/>
      <ellipse cx="13" cy="36" rx="3" ry="2" fill="white" opacity="0.4"/>
      {/* Cherry right */}
      <circle cx="43" cy="42" r="13" fill="white" stroke="white" strokeWidth="6"/>
      <circle cx="43" cy="42" r="11" fill="#EF4444" stroke="#000" strokeWidth="2.5"/>
      <ellipse cx="39" cy="38" rx="3" ry="2" fill="white" opacity="0.4"/>
    </svg>
  </div>
);

// 17. ALIEN HEAD 👽 (retro neon extraterrestrial)
export const StickerAlien: React.FC<{ size?: number; className?: string }> = ({ size = 50, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 54 60" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut outline */}
      <path d="M27 3 C10 3 2 17 2 31 C2 44 18 57 27 57 C36 57 52 44 52 31 C52 17 44 3 27 3 Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round" />
      {/* Alien head green fill */}
      <path d="M27 5 C12 5 4 18 4 31 C4 43 19 55 27 55 C35 55 50 43 50 31 C50 18 42 5 27 5 Z" fill="#A3E635" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Left eye */}
      <ellipse cx="18" cy="32" rx="6.5" ry="11" transform="rotate(-20 18 32)" fill="#111" stroke="#000" strokeWidth="1.5" />
      <ellipse cx="16.5" cy="28" rx="2" ry="4" transform="rotate(-20 16.5 28)" fill="white" opacity="0.8" />
      {/* Right eye */}
      <ellipse cx="36" cy="32" rx="6.5" ry="11" transform="rotate(20 36 32)" fill="#111" stroke="#000" strokeWidth="1.5" />
      <ellipse cx="37.5" cy="28" rx="2" ry="4" transform="rotate(20 37.5 28)" fill="white" opacity="0.8" />
      {/* Nostrils */}
      <circle cx="25" cy="46" r="1" fill="#111" />
      <circle cx="29" cy="46" r="1" fill="#111" />
    </svg>
  </div>
);

// 18. TILTED NEO-BRUTAL DICE 🎲
export const StickerDice: React.FC<{ size?: number; className?: string }> = ({ size = 48, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 56 56" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White die-cut outline */}
      <rect x="5" y="5" width="46" height="46" rx="10" fill="white" stroke="white" strokeWidth="6" />
      {/* Dice body */}
      <rect x="5" y="5" width="46" height="46" rx="9" fill="#FDFBF7" stroke="#000" strokeWidth="3" />
      {/* Dots (5-pip pattern) */}
      <circle cx="16" cy="16" r="4" fill="#111" />
      <circle cx="40" cy="16" r="4" fill="#111" />
      <circle cx="28" cy="28" r="4.5" fill="#EF4444" />
      <circle cx="16" cy="40" r="4" fill="#111" />
      <circle cx="40" cy="40" r="4" fill="#111" />
    </svg>
  </div>
);

// 19. MAGIC 8-BALL 🎱
export const StickerMagic8Ball: React.FC<{ size?: number; className?: string }> = ({ size = 50, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 56 56" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="28" cy="28" r="25" fill="white" stroke="white" strokeWidth="6" />
      <circle cx="28" cy="28" r="24" fill="#1A1A1A" stroke="#000" strokeWidth="2.5" />
      {/* Spherical glint */}
      <ellipse cx="20" cy="16" rx="7" ry="4" fill="white" opacity="0.25" transform="rotate(-30 20 16)" />
      {/* White center circle */}
      <circle cx="28" cy="28" r="12" fill="white" stroke="#000" strokeWidth="1.5" />
      {/* Number 8 */}
      <text x="28" y="34" textAnchor="middle" fontSize="17" fontFamily="sans-serif" fontWeight="900" fill="#111">8</text>
    </svg>
  </div>
);

// 20. CYBER BUTTERFLY 🦋 (Y2K holographic)
export const StickerButterfly: React.FC<{ size?: number; className?: string }> = ({ size = 52, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 54" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bfg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="50%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      {/* White die-cut outline */}
      <path d="M30 18 Q20 2 4 8 Q0 24 16 30 Q6 46 22 48 Q28 44 30 36 Q32 44 38 48 Q54 46 44 30 Q60 24 56 8 Q40 2 30 18 Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round" />
      <path d="M30 18 Q20 2 4 8 Q0 24 16 30 Q6 46 22 48 Q28 44 30 36 Q32 44 38 48 Q54 46 44 30 Q60 24 56 8 Q40 2 30 18 Z" fill="url(#bfg)" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Body */}
      <ellipse cx="30" cy="28" rx="2.5" ry="12" fill="#111" />
      {/* Antennae */}
      <path d="M29 16 Q24 8 20 8" stroke="#111" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M31 16 Q36 8 40 8" stroke="#111" strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* Wing markings */}
      <circle cx="16" cy="18" r="4" fill="white" opacity="0.6" />
      <circle cx="44" cy="18" r="4" fill="white" opacity="0.6" />
    </svg>
  </div>
);

// 21. POP-ART KISS LIPS 💋
export const StickerKissLips: React.FC<{ size?: number; className?: string }> = ({ size = 50, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 44" style={{ width: size, height: size * 0.75 }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 22 C10 12 20 10 26 15 C28 17 32 17 34 15 C40 10 50 12 56 22 C50 34 38 40 30 40 C22 40 10 34 4 22 Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round" />
      <path d="M4 22 C10 12 20 10 26 15 C28 17 32 17 34 15 C40 10 50 12 56 22 C50 34 38 40 30 40 C22 40 10 34 4 22 Z" fill="#FF007F" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Lip divider line */}
      <path d="M7 22 Q20 26 30 23 Q40 26 53 22" stroke="#111" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      {/* Glints */}
      <ellipse cx="20" cy="16" rx="4" ry="2" fill="white" opacity="0.6" transform="rotate(-15 20 16)" />
      <ellipse cx="38" cy="32" rx="5" ry="2" fill="white" opacity="0.5" transform="rotate(10 38 32)" />
    </svg>
  </div>
);

// 22. BROKEN HEART WITH BANDAID 💔
export const StickerBrokenHeart: React.FC<{ size?: number; className?: string }> = ({ size = 50, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 56 52" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M28 47 L6 25 C1 20 1 12 7 8 C13 4 20 7 24 12 L28 17 L32 12 C36 7 43 4 49 8 C55 12 55 20 50 25 Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round" />
      <path d="M28 47 L6 25 C1 20 1 12 7 8 C13 4 20 7 24 12 L28 17 L32 12 C36 7 43 4 49 8 C55 12 55 20 50 25 Z" fill="#EF4444" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Broken lightning crack */}
      <path d="M28 17 L25 24 L31 28 L26 35 L28 46" stroke="#111" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      {/* Bandaid patch */}
      <rect x="18" y="22" width="20" height="8" rx="2" fill="#FFE600" stroke="#000" strokeWidth="1.8" transform="rotate(-15 28 26)" />
      <circle cx="26" cy="26" r="1" fill="#111" />
      <circle cx="30" cy="26" r="1" fill="#111" />
    </svg>
  </div>
);

// 23. BARBED WIRE CYBER HEART 🖤
export const StickerBarbedWireHeart: React.FC<{ size?: number; className?: string }> = ({ size = 50, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 56 52" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M28 47 L6 25 C1 20 1 12 7 8 C13 4 20 7 24 12 L28 17 L32 12 C36 7 43 4 49 8 C55 12 55 20 50 25 Z" fill="white" stroke="white" strokeWidth="6" strokeLinejoin="round" />
      <path d="M28 47 L6 25 C1 20 1 12 7 8 C13 4 20 7 24 12 L28 17 L32 12 C36 7 43 4 49 8 C55 12 55 20 50 25 Z" fill="#18181B" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Neon barbed wire wrap */}
      <path d="M8 20 Q28 14 48 22" stroke="#22C55E" strokeWidth="2.5" fill="none" />
      <path d="M12 28 Q28 36 44 26" stroke="#22C55E" strokeWidth="2.5" fill="none" />
      {/* Barbs */}
      <line x1="20" y1="14" x2="24" y2="22" stroke="#22C55E" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="36" y1="16" x2="32" y2="24" stroke="#22C55E" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  </div>
);

// 24. PEACE SYMBOL ✌️
export const StickerPeaceSign: React.FC<{ size?: number; className?: string }> = ({ size = 48, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 54 54" style={{ width: size, height: size }} className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="27" cy="27" r="23" fill="white" stroke="white" strokeWidth="6" />
      <circle cx="27" cy="27" r="22" fill="#FFE600" stroke="#000" strokeWidth="2.5" />
      <circle cx="27" cy="27" r="16" stroke="#111" strokeWidth="3" fill="none" />
      <line x1="27" y1="11" x2="27" y2="43" stroke="#111" strokeWidth="3" strokeLinecap="round" />
      <line x1="27" y1="27" x2="16" y2="38" stroke="#111" strokeWidth="3" strokeLinecap="round" />
      <line x1="27" y1="27" x2="38" y2="38" stroke="#111" strokeWidth="3" strokeLinecap="round" />
    </svg>
  </div>
);

// 25. GRAFFITI SPRAY PAINT CAN (Pop-Art street comic sticker)
export const StickerSprayCan: React.FC<{ size?: number; className?: string }> = ({ size = 56, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 64 76" style={{ width: size * 0.85, height: size }} className="drop-shadow-[3px_3px_0px_#000]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White Die-Cut Border */}
      <rect x="14" y="20" width="36" height="50" rx="6" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
      <rect x="24" y="6" width="16" height="14" rx="2" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
      {/* Spray Cloud */}
      <circle cx="10" cy="14" r="5" fill="#00E5FF" stroke="#0A0A0A" strokeWidth="2" />
      <circle cx="4" cy="22" r="3.5" fill="#FF1E6E" stroke="#0A0A0A" strokeWidth="1.5" />
      {/* Nozzle */}
      <rect x="25" y="7" width="14" height="12" rx="2" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="2.5" />
      <rect x="22" y="10" width="5" height="5" fill="#0A0A0A" />
      {/* Dome */}
      <path d="M16 25 C16 19 48 19 48 25 Z" fill="#FFE600" stroke="#0A0A0A" strokeWidth="2.5" />
      {/* Can Body */}
      <rect x="15" y="24" width="34" height="45" rx="4" fill="#FF1E6E" stroke="#0A0A0A" strokeWidth="3" />
      <rect x="15" y="34" width="34" height="22" fill="#00E5FF" stroke="#0A0A0A" strokeWidth="2.5" />
      <polygon points="32,37 27,46 32,46 29,54 38,44 33,44" fill="#FFE600" stroke="#0A0A0A" strokeWidth="1.5" />
      <rect x="19" y="27" width="4" height="36" rx="2" fill="#FFFFFF" opacity="0.45" />
    </svg>
  </div>
);

// 26. RETRO COMIC BOOMBOX (Hip-Hop / OST sticker)
export const StickerBoombox: React.FC<{ size?: number; className?: string }> = ({ size = 62, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 76 56" style={{ width: size, height: size * 0.74 }} className="drop-shadow-[3px_3px_0px_#000]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* White Die-Cut Backing */}
      <rect x="4" y="14" width="68" height="38" rx="6" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
      <path d="M22 14 V6 H54 V14" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      {/* Handle */}
      <path d="M22 14 V6 H54 V14" stroke="#0A0A0A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Body */}
      <rect x="5" y="15" width="66" height="36" rx="5" fill="#FFE600" stroke="#0A0A0A" strokeWidth="3" />
      {/* Left Speaker */}
      <circle cx="19" cy="34" r="11" fill="#0A0A0A" />
      <circle cx="19" cy="34" r="7" fill="#00E5FF" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="19" cy="34" r="2.5" fill="#0A0A0A" />
      {/* Right Speaker */}
      <circle cx="57" cy="34" r="11" fill="#0A0A0A" />
      <circle cx="57" cy="34" r="7" fill="#FF1E6E" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="57" cy="34" r="2.5" fill="#0A0A0A" />
      {/* Tape Deck Center */}
      <rect x="32" y="26" width="12" height="16" rx="2" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="2" />
      <line x1="34" y1="34" x2="42" y2="34" stroke="#0A0A0A" strokeWidth="2" />
      {/* EQ Dots */}
      <rect x="33" y="19" width="3" height="4" fill="#FF1E6E" />
      <rect x="37" y="18" width="3" height="5" fill="#00E5FF" />
      <rect x="41" y="20" width="3" height="3" fill="#0A0A0A" />
    </svg>
  </div>
);

// 27. RETRO ALIEN UFO (Abducting campus tea)
export const StickerComicUFO: React.FC<{ size?: number; className?: string }> = ({ size = 60, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 76 66" style={{ width: size, height: size * 0.87 }} className="drop-shadow-[3px_3px_0px_#000]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Tractor Beam */}
      <polygon points="24,36 52,36 64,62 12,62" fill="#A3E635" fillOpacity="0.65" stroke="#0A0A0A" strokeWidth="2.5" strokeLinejoin="round" />
      {/* White Die-Cut Saucer */}
      <ellipse cx="38" cy="30" rx="34" ry="12" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
      <path d="M22 26 C22 10 54 10 54 26 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
      {/* Glass Dome */}
      <path d="M23 26 C23 11 53 11 53 26 Z" fill="#00E5FF" stroke="#0A0A0A" strokeWidth="2.8" />
      <path d="M29 18 Q35 14 42 16" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      {/* Saucer Ring */}
      <ellipse cx="38" cy="30" rx="33" ry="11" fill="#A855F7" stroke="#0A0A0A" strokeWidth="3" />
      {/* Porthole Lights */}
      <circle cx="18" cy="30" r="3" fill="#FFE600" stroke="#0A0A0A" strokeWidth="1.5" />
      <circle cx="38" cy="33" r="3.5" fill="#FFE600" stroke="#0A0A0A" strokeWidth="1.5" />
      <circle cx="58" cy="30" r="3" fill="#FFE600" stroke="#0A0A0A" strokeWidth="1.5" />
    </svg>
  </div>
);

// 28. RNSIT CANTEEN CHAI GLASS ("HOT TEA")
export const StickerChaiCup: React.FC<{ size?: number; className?: string }> = ({ size = 54, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 60 68" style={{ width: size * 0.88, height: size }} className="drop-shadow-[3px_3px_0px_#000]" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Steam Lines */}
      <path d="M22 16 Q18 10 23 5" stroke="#0A0A0A" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M31 14 Q35 8 30 3" stroke="#FF1E6E" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M40 16 Q36 10 41 5" stroke="#0A0A0A" strokeWidth="2.5" strokeLinecap="round" />
      {/* White Die-Cut Backing */}
      <polygon points="12,22 48,22 43,62 17,62" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
      {/* Glass Cup */}
      <polygon points="13,22 47,22 42,61 18,61" fill="#FDE68A" stroke="#0A0A0A" strokeWidth="3" strokeLinejoin="round" />
      {/* Chai Liquid */}
      <polygon points="15,31 45,31 41,59 19,59" fill="#D97706" stroke="#0A0A0A" strokeWidth="2" />
      {/* Foam Top */}
      <rect x="15" y="29" width="30" height="5" rx="2" fill="#FFFBEB" stroke="#0A0A0A" strokeWidth="1.8" />
      {/* TEA Stamp */}
      <rect x="19" y="40" width="22" height="12" rx="2" fill="#FFE600" stroke="#0A0A0A" strokeWidth="2" />
      <text x="30" y="49" textAnchor="middle" fontFamily="monospace" fontWeight="900" fontSize="8" fill="#0A0A0A">TEA</text>
    </svg>
  </div>
);

// 29. POP-ART SHOCKED COMIC EYES
export const StickerPopArtEyes: React.FC<{ size?: number; className?: string }> = ({ size = 62, className = '' }) => (
  <div className={`relative select-none ${className}`}>
    <svg viewBox="0 0 76 48" style={{ width: size, height: size * 0.63 }} className="drop-shadow-[3px_3px_0px_#000]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="68" height="40" rx="14" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" />
      <rect x="5" y="5" width="66" height="38" rx="12" fill="#FFE600" stroke="#0A0A0A" strokeWidth="3" />
      {/* Left Eye */}
      <ellipse cx="24" cy="24" rx="12" ry="13" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="2.8" />
      <circle cx="26" cy="24" r="6.5" fill="#00E5FF" stroke="#0A0A0A" strokeWidth="2" />
      <circle cx="26" cy="24" r="3" fill="#0A0A0A" />
      <circle cx="24" cy="21" r="1.8" fill="#FFFFFF" />
      {/* Right Eye */}
      <ellipse cx="52" cy="24" rx="12" ry="13" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="2.8" />
      <circle cx="50" cy="24" r="6.5" fill="#FF1E6E" stroke="#0A0A0A" strokeWidth="2" />
      <circle cx="50" cy="24" r="3" fill="#0A0A0A" />
      <circle cx="48" cy="21" r="1.8" fill="#FFFFFF" />
    </svg>
  </div>
);

// ============================================================================
// BRANCH-SPECIFIC STICKER CLUSTER — returns a set of stickers for a branch
// ============================================================================
export interface BranchStickerCluster {
  topLeft:    React.ReactNode;   // overlaps tape + ticket top-left corner
  topRight:   React.ReactNode;   // sits on top-right edge / scalloped border
  rightEdge:  React.ReactNode;   // clings to right vertical edge
  leftEdge:   React.ReactNode;   // clings to left vertical edge
  bottomLeft: React.ReactNode;   // overlaps bottom-left edge (OOPS bubble)
  bottomRight:React.ReactNode;   // overlaps bottom-right edge / tape
}

export function getBranchStickerCluster(branch: CollegeBranch, hideSantaHat = false): BranchStickerCluster {
  if (hideSantaHat) {
    const doomOopsText: Record<CollegeBranch, string> = {
      CSE: 'GIT PUSH!',
      AIML: 'OVERFIT!',
      ECE: 'SHORTED!',
      ISE: 'DROP TABLE!',
      MECH: '9000 RPM!',
      CIVIL: 'LOAD MAX!',
      CAMPUS: 'OOPS!',
    };
    return {
      topLeft: <StickerComicBurst text="DOOM!" fill="#00FF66" size={68} className="-rotate-[10deg]" />,
      topRight: <ArcReactorSticker size={62} className="rotate-[10deg]" />,
      rightEdge: <LatveriaSigilSticker size={46} className="rotate-[12deg]" />,
      leftEdge: <CrackedMjolnirSticker size={50} className="-rotate-[14deg]" />,
      bottomLeft: <StickerOops text={doomOopsText[branch] ?? 'OOPS!'} bg="bg-[#00FF66]" textColor="text-black" />,
      bottomRight: <DoomMaskSticker size={54} className="rotate-[14deg]" />,
    };
  }

  switch (branch) {
    case 'CSE':
      return {
        topLeft:    <StickerComicBurst text="COMMIT!" fill="#00E5FF" size={68} className="-rotate-[10deg]" />,
        topRight:   <><StickerComicUFO size={56} className="rotate-[8deg]" /><StickerMiniSparkle color="#00E5FF" size={22} className="-ml-2 mt-4 rotate-45" /></>,
        rightEdge:  <StickerPopArtEyes size={54} className="-rotate-[8deg]" />,
        leftEdge:   <StickerAlien size={42} className="-rotate-[12deg]" />,
        bottomLeft: <StickerOops text="GIT PUSH!" bg="bg-[#00E5FF]" />,
        bottomRight:<StickerSprayCan size={52} className="rotate-[14deg]" />,
      };
    case 'AIML':
      return {
        topLeft:    <StickerComicBurst text="BRAIN!" fill="#22C55E" size={68} className="-rotate-[8deg]" />,
        topRight:   <><StickerComicUFO size={56} className="rotate-[12deg]" /><StickerMiniSparkle color="#22C55E" size={22} className="-ml-1 mt-3 -rotate-12" /></>,
        rightEdge:  <StickerPopArtEyes size={54} className="-rotate-[6deg]" />,
        leftEdge:   <StickerDice size={40} className="rotate-[14deg]" />,
        bottomLeft: <StickerOops text="OVERFIT!" bg="bg-[#22C55E]" />,
        bottomRight:<StickerBoombox size={56} className="rotate-[10deg]" />,
      };
    case 'ECE':
      return {
        topLeft:    <StickerComicBurst text="ZAP!" fill="#FF2A4D" textColor="#FFFFFF" size={68} className="-rotate-[12deg]" />,
        topRight:   <><StickerLightning color="#FFE600" size={50} className="rotate-[8deg]" /><StickerMiniSparkle color="#FFE600" size={24} className="-ml-1 mt-4 rotate-[25deg]" /></>,
        rightEdge:  <StickerSprayCan size={52} className="rotate-[10deg]" />,
        leftEdge:   <StickerFlame size={40} className="-rotate-[10deg]" />,
        bottomLeft: <StickerOops text="SHORTED!" bg="bg-[#FF2A4D]" textColor="text-white" />,
        bottomRight:<StickerMagic8Ball size={44} className="-rotate-[15deg]" />,
      };
    case 'ISE':
      return {
        topLeft:    <StickerComicBurst text="BAM!" fill="#FFE600" size={68} className="-rotate-[10deg]" />,
        topRight:   <><StickerSparkleStar size={52} className="rotate-[6deg]" /><StickerMiniSparkle color="#FACC15" size={24} className="-ml-1 mt-3 rotate-[30deg]" /></>,
        rightEdge:  <StickerBoombox size={56} className="-rotate-[8deg]" />,
        leftEdge:   <StickerCassette size={44} className="rotate-[12deg]" />,
        bottomLeft: <StickerOops text="DROP TABLE!" bg="bg-[#FFE600]" textColor="text-black" />,
        bottomRight:<StickerHundred size={42} className="rotate-[18deg]" />,
      };
    case 'MECH':
      return {
        topLeft:    <StickerComicBurst text="CLANG!" fill="#FF6B00" textColor="#FFFFFF" size={68} className="-rotate-[10deg]" />,
        topRight:   <><StickerFlame size={50} className="rotate-[10deg]" /><StickerMiniSparkle color="#FB923C" size={24} className="-ml-1 mt-4 rotate-[45deg]" /></>,
        rightEdge:  <StickerPopArtEyes size={54} className="-rotate-[8deg]" />,
        leftEdge:   <StickerBarbedWireHeart size={40} className="rotate-[10deg]" />,
        bottomLeft: <StickerOops text="9000 RPM!" bg="bg-[#FF6B00]" textColor="text-white" />,
        bottomRight:<StickerBomb size={44} className="rotate-[14deg]" />,
      };
    case 'CIVIL':
      return {
        topLeft:    <StickerComicBurst text="CRUSH!" fill="#A855F7" textColor="#FFFFFF" size={68} className="-rotate-[10deg]" />,
        topRight:   <><StickerCrown size={48} className="rotate-[8deg]" /><StickerMiniSparkle color="#E879F9" size={24} className="-ml-1 mt-4 -rotate-12" /></>,
        rightEdge:  <StickerChaiCup size={50} className="rotate-[8deg]" />,
        leftEdge:   <StickerBrokenHeart size={42} className="rotate-[12deg]" />,
        bottomLeft: <StickerOops text="LOAD MAX!" bg="bg-[#A855F7]" textColor="text-white" />,
        bottomRight:<StickerHeart size={42} className="-rotate-[12deg]" />,
      };
    case 'CAMPUS':
    default:
      return {
        topLeft:    <StickerComicBurst text="SPILL!" fill="#FFE600" size={68} className="-rotate-[10deg]" />,
        topRight:   <><StickerChaiCup size={52} className="rotate-[10deg]" /><StickerMiniSparkle color="#FF1E6E" size={22} className="-ml-1 mt-4 rotate-45" /></>,
        rightEdge:  <StickerPopArtEyes size={56} className="-rotate-[8deg]" />,
        leftEdge:   <StickerKissLips size={42} className="-rotate-[12deg]" />,
        bottomLeft: <StickerOops text="NO CAP!" bg="bg-[#FF1E6E]" textColor="text-white" />,
        bottomRight:<StickerSprayCan size={52} className="rotate-[14deg]" />,
      };
  }
}
