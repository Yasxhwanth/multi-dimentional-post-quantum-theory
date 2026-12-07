import React from 'react';

// ============================================================================
// NEO-BRUTALIST CHRISTMAS STICKERS & DECOR (DECEMBER EDITION)
// Matches TicketStickers.tsx: #111 thick ink strokes, crisp white die-cut
// sticker borders, and hard offset drop shadows.
// ============================================================================

/** Tilted Santa hat designed to perch cleanly on top of StickerPixelSmiley */
export const StickerSantaHat: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`pointer-events-none select-none ${className}`}>
    <svg
      viewBox="0 0 74 52"
      className="w-full h-full drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Red cone */}
      <path
        d="M12 37 C17 12, 39 2, 61 13 C50 22, 51 30, 57 37 Z"
        fill="#E82130"
        stroke="#111"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Glossy red highlight */}
      <path
        d="M21 30 C24 18, 37 12, 48 16"
        stroke="#FF8A92"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.65"
      />
      {/* Fluffy pom-pom */}
      <circle cx="62" cy="14" r="7.5" fill="#FFFDF7" stroke="#111" strokeWidth="2.8" />
      {/* Fluffy fur brim */}
      <rect x="8" y="34" width="52" height="13" rx="6.5" fill="#FFFDF7" stroke="#111" strokeWidth="3.2" />
      <path d="M22 40.5 A 4.5 4.5 0 0 0 30 40.5" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M40 41 A 4.5 4.5 0 0 0 48 41" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  </div>
);

/** Die-cut striped Candy Cane sticker */
export const StickerCandyCane: React.FC<{ size?: number; className?: string }> = ({
  size = 46,
  className = '',
}) => (
  <div className={`relative select-none ${className}`}>
    <svg
      viewBox="0 0 54 64"
      style={{ width: size * 0.85, height: size }}
      className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* White die-cut border */}
      <path
        d="M19 52 L19 22 C19 10 38 10 38 22 L38 26"
        stroke="white"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Outer black stroke */}
      <path
        d="M19 52 L19 22 C19 10 38 10 38 22 L38 26"
        stroke="#111"
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Cream candy cane fill */}
      <path
        d="M19 52 L19 22 C19 10 38 10 38 22 L38 26"
        stroke="#FFFDF7"
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bold festive red stripes strictly along centerline */}
      <path
        d="M19 52 L19 22 C19 10 38 10 38 22 L38 26"
        stroke="#EB1C2D"
        strokeWidth="9.0"
        strokeDasharray="6 7"
        strokeDashoffset="1"
        strokeLinecap="butt"
      />
    </svg>
  </div>
);

/** Die-cut Holly leaves & glossy red berries sticker */
export const StickerHolly: React.FC<{ size?: number; className?: string }> = ({
  size = 46,
  className = '',
}) => (
  <div className={`relative select-none ${className}`}>
    <svg
      viewBox="0 0 64 56"
      style={{ width: size, height: size * 0.88 }}
      className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* White die-cut shell */}
      <g stroke="white" strokeWidth="8" strokeLinejoin="round" fill="white">
        <path d="M26 28 C16 14 22 6 35 6 C35 14 42 16 48 13 C45 22 49 28 34 31 Z" />
        <path d="M26 28 C34 19 49 23 56 34 C46 37 46 44 48 50 C37 45 31 46 26 32 Z" />
        <circle cx="24" cy="27" r="6.5" />
        <circle cx="31" cy="33" r="6.5" />
        <circle cx="21" cy="34" r="6.5" />
      </g>
      {/* Left/top holly leaf */}
      <path
        d="M26 28 C16 14 22 6 35 6 C35 14 42 16 48 13 C45 22 49 28 34 31 Z"
        fill="#1B9E44"
        stroke="#111"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M29 26 L41 14" stroke="#0F5B25" strokeWidth="1.8" strokeLinecap="round" />
      {/* Right/bottom holly leaf */}
      <path
        d="M26 28 C34 19 49 23 56 34 C46 37 46 44 48 50 C37 45 31 46 26 32 Z"
        fill="#168036"
        stroke="#111"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M31 31 L48 36" stroke="#0B471C" strokeWidth="1.8" strokeLinecap="round" />
      {/* Berries */}
      <circle cx="24" cy="27" r="5.5" fill="#EB1C2D" stroke="#111" strokeWidth="2.2" />
      <circle cx="31" cy="33" r="5.5" fill="#EB1C2D" stroke="#111" strokeWidth="2.2" />
      <circle cx="21" cy="34" r="5.5" fill="#EB1C2D" stroke="#111" strokeWidth="2.2" />
      {/* Shine */}
      <circle cx="22.3" cy="25.3" r="1.4" fill="white" />
      <circle cx="29.3" cy="31.3" r="1.4" fill="white" />
      <circle cx="19.3" cy="32.3" r="1.4" fill="white" />
    </svg>
  </div>
);

/** Die-cut Mini Pine Christmas Tree with ornaments & yellow star */
export const StickerMiniTree: React.FC<{ size?: number; className?: string }> = ({
  size = 44,
  className = '',
}) => (
  <div className={`relative select-none ${className}`}>
    <svg
      viewBox="0 0 56 64"
      style={{ width: size * 0.88, height: size }}
      className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* White die-cut */}
      <path
        d="M28 5 L42 25 L34 25 L48 44 L34 44 L34 55 L22 55 L22 44 L8 44 L22 25 L14 25 Z"
        fill="white"
        stroke="white"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      {/* Trunk */}
      <rect x="23" y="42" width="10" height="12" rx="1.5" fill="#8C4D23" stroke="#111" strokeWidth="2.4" />
      {/* Pine tiers */}
      <path
        d="M28 11 L40 27 L33 27 L46 44 L10 44 L23 27 L16 27 Z"
        fill="#1DAB52"
        stroke="#111"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Baubles */}
      <circle cx="24" cy="28" r="2.7" fill="#FF2A4D" stroke="#111" strokeWidth="1.4" />
      <circle cx="33" cy="36" r="2.7" fill="#FF007F" stroke="#111" strokeWidth="1.4" />
      <circle cx="20" cy="38" r="2.7" fill="#38BDF8" stroke="#111" strokeWidth="1.4" />
      {/* Yellow topper star */}
      <path
        d="M28 2 L30.3 7.5 L36 8.2 L31.6 12 L33 17.5 L28 14.5 L23 17.5 L24.4 12 L20 8.2 L25.7 7.5 Z"
        fill="#FFE600"
        stroke="#111"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

/** Die-cut Wrapped Gift Box sticker */
export const StickerGiftBox: React.FC<{ size?: number; className?: string }> = ({
  size = 42,
  className = '',
}) => (
  <div className={`relative select-none ${className}`}>
    <svg
      viewBox="0 0 56 56"
      style={{ width: size, height: size }}
      className="drop-shadow-[2.5px_2.5px_0px_rgba(0,0,0,0.9)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* White die-cut */}
      <rect x="9" y="13" width="38" height="36" rx="5" fill="white" stroke="white" strokeWidth="7" />
      <circle cx="22" cy="12" r="6" fill="white" stroke="white" strokeWidth="5" />
      <circle cx="34" cy="12" r="6" fill="white" stroke="white" strokeWidth="5" />
      {/* Ribbon loops */}
      <path d="M28 17 C19 6 12 15 26 17 Z" fill="#FFE600" stroke="#111" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M28 17 C37 6 44 15 30 17 Z" fill="#FFE600" stroke="#111" strokeWidth="2.2" strokeLinejoin="round" />
      {/* Box base */}
      <rect x="12" y="21" width="32" height="26" rx="3" fill="#EB1C2D" stroke="#111" strokeWidth="2.6" />
      {/* Lid */}
      <rect x="9.5" y="16" width="37" height="8" rx="2.5" fill="#FF384A" stroke="#111" strokeWidth="2.6" />
      {/* Yellow center ribbon */}
      <rect x="24" y="16" width="8" height="31" fill="#FFE600" stroke="#111" strokeWidth="2.2" />
      {/* Knot */}
      <circle cx="28" cy="16.5" r="3.8" fill="#FFE600" stroke="#111" strokeWidth="2" />
    </svg>
  </div>
);

/** Cartoon Neo-Brutalist Snow Cap for top center of Receipt Card */
export const SnowCapCard: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`pointer-events-none select-none ${className}`}>
    <svg viewBox="0 0 140 28" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M8 14 C16 4, 34 4, 44 11 C58 3, 82 3, 95 11 C108 4, 125 5, 133 14 C128 21, 117 22, 111 17 C103 23, 93 25, 87 18 C75 22, 61 27, 55 18 C44 22, 34 21, 28 17 C20 22, 11 20, 8 14 Z"
        fill="#F4FAFF"
        stroke="#111"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M20 11 Q30 8 38 12 M62 9 Q74 6 84 10"
        stroke="#CFE8FA"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

/** Compact Cartoon Snow Cap for active branch pill */
export const SnowCapPill: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`pointer-events-none select-none ${className}`}>
    <svg viewBox="0 0 76 20" className="w-full h-full drop-shadow-[0_1px_0_#111]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M3 12 C8 3, 24 2, 32 8 C42 2, 59 2, 73 12 C68 17, 58 17, 53 14 C45 18, 36 17, 31 14 C23 18, 10 16, 3 12 Z"
        fill="#FFFFFF"
        stroke="#111"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

const BULB_PALETTE = [
  { color: '#FFE600', glow: 'rgba(255, 230, 0, 0.72)' },
  { color: '#FF2A4D', glow: 'rgba(255, 42, 77, 0.72)' },
  { color: '#2DFF7C', glow: 'rgba(45, 255, 124, 0.70)' },
  { color: '#FF007F', glow: 'rgba(255, 0, 127, 0.72)' },
  { color: '#38BDF8', glow: 'rgba(56, 189, 248, 0.72)' },
];

/** Draped evergreen garland + twinkling colorful fairy lights along top of dark stage */
export const FairyLightGarland: React.FC = () => {
  // Evenly distributed across width; dips neatly in scalloped waves
  const bulbs = [5, 13, 21, 29, 38, 47, 56, 65, 74, 83, 92];

  return (
    <div className="relative w-full h-7 sm:h-9 pointer-events-none select-none z-0 -mt-0.5 mb-1 overflow-visible">
      {/* Stretched evergreen wire + pine tufts */}
      <svg
        viewBox="0 0 600 32"
        preserveAspectRatio="none"
        className="w-full h-6 sm:h-7 overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M0 7 Q75 20 150 9 T300 9 T450 9 T600 7"
          stroke="#155E31"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M0 7 Q75 20 150 9 T300 9 T450 9 T600 7"
          stroke="#0A0A0A"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Crisp evergreen needles along wire */}
        {Array.from({ length: 38 }).map((_, idx) => {
          const x = 10 + idx * 15.6;
          const phase = (x / 150) * Math.PI;
          const y = 7 + Math.abs(Math.sin(phase)) * 7.2;
          return (
            <g key={idx} stroke={idx % 2 === 0 ? '#1E8C45' : '#11592B'} strokeWidth="2.2" strokeLinecap="round">
              <line x1={x} y1={y} x2={x - 5} y2={y - 6} />
              <line x1={x} y1={y} x2={x + 5} y2={y + 6} />
              <line x1={x + 4} y1={y} x2={x - 3} y2={y + 6} />
            </g>
          );
        })}
      </svg>

      {/* Proportional un-stretched twinkling teardrop bulbs */}
      {bulbs.map((pct, i) => {
        const b = BULB_PALETTE[i % BULB_PALETTE.length];
        const phase = (pct / 25) * Math.PI;
        const dropPx = 5 + Math.round(Math.abs(Math.sin(phase)) * 7);
        const tilt = i % 2 === 0 ? '-6deg' : '6deg';
        return (
          <div
            key={pct}
            style={{
              left: `${pct}%`,
              top: `${dropPx}px`,
              transform: `translateX(-50%) rotate(${tilt})`,
              animationDelay: `${(i % 5) * 0.35}s`,
            }}
            className="absolute animate-xmas-twinkle"
          >
            {/* Subtle glow halo */}
            <div
              className="absolute -inset-1.5 rounded-full blur-[5px]"
              style={{ background: b.glow }}
            />
            <svg width="13" height="19" viewBox="0 0 14 21" className="relative" fill="none">
              <rect x="4" y="0.5" width="6" height="4.5" rx="1.2" fill="#27272A" stroke="#09090B" strokeWidth="1.6" />
              <path
                d="M3.5 5 C1 10.5 2.5 18 7 19.5 C11.5 18 13 10.5 10.5 5 Z"
                fill={b.color}
                stroke="#09090B"
                strokeWidth="1.9"
              />
              <circle cx="5.4" cy="10.5" r="1.4" fill="white" opacity="0.85" />
            </svg>
          </div>
        );
      })}
    </div>
  );
};

/** Subtle geometric snowflakes scattered in dark stage margins */
export const StageSnowflakes: React.FC = () => {
  const flakes = [
    { top: '23%', left: '2.5%', size: 14, op: 0.75, delay: '0s', mobileShow: true },
    { top: '52%', left: '2%', size: 12, op: 0.58, delay: '1.1s', mobileShow: false },
    { top: '79%', left: '3%', size: 13, op: 0.68, delay: '0.6s', mobileShow: false },
    { top: '24%', right: '2.5%', size: 14, op: 0.75, delay: '0.8s', mobileShow: true },
    { top: '56%', right: '2.5%', size: 14, op: 0.70, delay: '1.5s', mobileShow: false },
  ];

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-[22px] sm:rounded-[28px] z-0">
      {flakes.map((f, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          style={{
            top: f.top,
            left: f.left,
            right: f.right,
            width: f.size,
            height: f.size,
            opacity: f.op,
            animationDelay: f.delay,
          }}
          className={`absolute animate-xmas-snow-drift ${f.mobileShow ? 'block' : 'hidden sm:block'}`}
          fill="none"
        >
          <g stroke="#E6F4FF" strokeWidth="2" strokeLinecap="round">
            <line x1="12" y1="2" x2="12" y2="22" />
            <line x1="3.3" y1="7" x2="20.7" y2="17" />
            <line x1="20.7" y1="7" x2="3.3" y2="17" />
            <path d="M9.5 4.5 L12 7 L14.5 4.5 M9.5 19.5 L12 17 L14.5 19.5" />
          </g>
        </svg>
      ))}
    </div>
  );
};
