import React from 'react';

/**
 * Full-viewport Vibrant Pop-Art / Spider-Verse Comic Book Spread Backdrop:
 * - Bold Pop-Art panel colours (Yellow, Cyan, Magenta, Violet, Lime, Orange)
 * - Crisp ink-black comic gutters (#0A0A0A) & corner registration marks (⊕)
 * - 3D Comic SFX bursts (POW!, ZAP!, WHAM!, SHHH!, BOOM!, KRAK!)
 * - Lightning bolts, shockwave rings, thought/shout bubbles, crosshatching & splatters
 */
export const ComicPageBackdrop: React.FC<{ doomMode?: boolean }> = ({ doomMode = false }) => {
  const p1Fill = doomMode ? '#00FF66' : '#FFE600';
  const p2Fill = doomMode ? '#10B981' : '#00E5FF';
  const p3Fill = doomMode ? '#7C3AED' : '#FF1E6E';
  const p4Fill = doomMode ? '#052E16' : '#7C3AED';
  const p5Fill = doomMode ? '#A3E635' : '#A3E635';
  const p6Fill = doomMode ? '#16A34A' : '#FF6B00';
  const p7Fill = doomMode ? '#0D9488' : '#06B6D4';

  return (
  <div
    aria-hidden="true"
    className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none bg-[#0A0A0A]"
  >
    <svg
      viewBox="0 0 1440 1000"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="printCyanDots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="2.2" fill="#00E5FF" fillOpacity="0.45" />
        </pattern>
        <pattern id="printMagentaDots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="2.2" fill="#FF1E6E" fillOpacity="0.38" />
        </pattern>
        <pattern id="printYellowDots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="2.2" fill="#FFE600" fillOpacity="0.48" />
        </pattern>
        <pattern id="printInkDots" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.5" fill="#0A0A0A" fillOpacity="0.2" />
        </pattern>
        <pattern id="printCrossHatch" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 12 L12 0 M-3 3 L3 -3 M9 15 L15 9" stroke="#0A0A0A" strokeWidth="1.4" strokeOpacity="0.2" />
          <path d="M0 0 L12 12" stroke="#0A0A0A" strokeWidth="1" strokeOpacity="0.12" />
        </pattern>
      </defs>

      {/* Deep Ink-Black Comic Gutters */}
      <rect width="1440" height="1000" fill="#0A0A0A" />

      {/* ================================================================== */}
      {/* PANEL 1 (TOP-LEFT): ELECTRIC YELLOW + "POW!" + SKYLINE + SPLATTERS */}
      {/* ================================================================== */}
      <g>
        <polygon
          points="16,16 734,16 688,312 16,340"
          fill={p1Fill}
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polygon points="16,16 734,16 688,312 16,340" fill={doomMode ? 'url(#printInkDots)' : 'url(#printMagentaDots)'} opacity="0.7" />

        {/* Campus Skyline vs Castle Doom Latverian Fortress Silhouette */}
        {doomMode ? (
          <path
            d="M16 336 L16 245 L58 245 L72 195 L86 245 L125 245 L125 170 L145 120 L165 170 L165 240 L235 240 L250 155 L270 110 L290 155 L305 240 L370 240 L385 182 L405 240 L485 240 L495 190 L515 145 L535 190 L545 250 L625 250 L640 205 L660 250 L692 275 L688 312 Z"
            fill="#021A0E"
            fillOpacity="0.45"
          />
        ) : (
          <path
            d="M18 336 L18 250 L92 250 L92 210 L152 210 L152 262 L212 262 L212 185 L292 185 L292 246 L360 246 L360 220 L424 220 L424 275 L520 275 L520 232 L615 232 L615 280 L692 280 L688 312 Z"
            fill="#0F172A"
            fillOpacity="0.24"
          />
        )}

        {/* Towering Dr. Doom Cowl & Glowing Slit Eyes Silhouette in Top-Left Panel */}
        {doomMode && (
          <g transform="translate(365, 22)">
            <path d="M22 250 C14 140 34 26 95 14 C156 26 176 140 168 250 L124 272 L95 254 L66 272 Z" fill="#041E11" stroke="#0A0A0A" strokeWidth="5" />
            <path d="M52 72 C52 48 138 48 138 72 L132 152 L95 186 L58 152 Z" fill="#334155" stroke="#0A0A0A" strokeWidth="4" />
            <path d="M64 96 L88 106 L82 118 L66 110 Z" fill="#00FF66" stroke="#0A0A0A" strokeWidth="2.5" />
            <path d="M126 96 L102 106 L108 118 L124 110 Z" fill="#00FF66" stroke="#0A0A0A" strokeWidth="2.5" />
            <circle cx="38" cy="212" r="11" fill="#FFE600" stroke="#0A0A0A" strokeWidth="3.5" />
            <circle cx="152" cy="212" r="11" fill="#FFE600" stroke="#0A0A0A" strokeWidth="3.5" />
          </g>
        )}

        {/* Radial Speed-Line Shockwaves */}
        <g stroke="#0A0A0A" strokeOpacity="0.2" strokeWidth="3.5">
          <line x1="150" y1="155" x2="26" y2="52" />
          <line x1="150" y1="155" x2="210" y2="20" />
          <line x1="150" y1="155" x2="380" y2="55" />
          <line x1="150" y1="155" x2="410" y2="180" />
          <line x1="150" y1="155" x2="310" y2="275" />
          <line x1="150" y1="155" x2="32" y2="245" />
        </g>

        {/* White Starburst + POW! 3D Comic SFX */}
        <polygon
          points="152,62 174,104 222,82 198,128 248,148 198,166 218,214 170,188 136,226 130,178 78,188 110,146 72,110 124,116"
          fill="#FFFFFF"
          stroke="#0A0A0A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <text
          x="158"
          y="165"
          transform="rotate(-10 158 165)"
          fontFamily="'Bangers', 'Space Grotesk', sans-serif"
          fontSize="50"
          letterSpacing="3"
          fill={doomMode ? '#00FF66' : '#00E5FF'}
          textAnchor="middle"
        >
          {doomMode ? 'DOOM!' : 'POW!'}
        </text>
        <text
          x="154"
          y="161"
          transform="rotate(-10 154 161)"
          fontFamily="'Bangers', 'Space Grotesk', sans-serif"
          fontSize="50"
          letterSpacing="3"
          fill={doomMode ? '#FFE600' : '#FF1E6E'}
          stroke="#0A0A0A"
          strokeWidth="3.5"
          paintOrder="stroke fill"
          textAnchor="middle"
        >
          {doomMode ? 'DOOM!' : 'POW!'}
        </text>

        <circle cx="268" cy="108" r="7" fill="#0A0A0A" />
        <circle cx="285" cy="96" r="4.5" fill="#00E5FF" stroke="#0A0A0A" strokeWidth="2" />
        <circle cx="255" cy="198" r="6" fill="#FF1E6E" stroke="#0A0A0A" strokeWidth="2" />
      </g>

      {/* ================================================================== */}
      {/* PANEL 2 (TOP-RIGHT): SPIDER-VERSE CYAN + "ZAP!" + LIGHTNING        */}
      {/* ================================================================== */}
      <g>
        <polygon
          points="752,16 1424,16 1424,360 706,310"
          fill={p2Fill}
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polygon points="752,16 1424,16 1424,360 706,310" fill="url(#printYellowDots)" opacity="0.65" />

        {/* Dynamic Lightning Crackles + Doom Arcane Eldritch Rune Ring */}
        {doomMode && (
          <g transform="translate(1085, 165)">
            <circle cx="0" cy="0" r="95" fill="none" stroke="#00FF66" strokeWidth="4" strokeDasharray="10 6" />
            <circle cx="0" cy="0" r="76" fill="none" stroke="#0A0A0A" strokeWidth="4" />
            <polygon points="0,-74 64,38 -64,38" fill="none" stroke="#FFE600" strokeWidth="3.5" />
            <polygon points="0,74 64,-38 -64,-38" fill="none" stroke="#00FF66" strokeWidth="3.5" />
            <circle cx="0" cy="0" r="22" fill="#052E16" stroke="#00FF66" strokeWidth="3.5" />
          </g>
        )}
        <polygon
          points="1190,28 1142,126 1184,126 1138,225 1236,112 1192,112"
          fill="#FFE600"
          stroke="#0A0A0A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <polygon
          points="1352,72 1318,144 1348,144 1314,218 1384,132 1352,132"
          fill="#FF1E6E"
          stroke="#0A0A0A"
          strokeWidth="4"
          strokeLinejoin="round"
        />

        {/* Starburst + ZAP! SFX */}
        <polygon
          points="1270,118 1292,158 1338,140 1314,182 1360,204 1312,220 1332,266 1288,240 1254,276 1248,230 1200,238 1232,198 1196,162 1248,168"
          fill="#FFE600"
          stroke="#0A0A0A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <text
          x="1274"
          y="214"
          transform="rotate(8 1274 214)"
          fontFamily="'Bangers', 'Space Grotesk', sans-serif"
          fontSize="44"
          letterSpacing="3"
          fill="#FF1E6E"
          stroke="#0A0A0A"
          strokeWidth="3.5"
          paintOrder="stroke fill"
          textAnchor="middle"
        >
          ZAP!
        </text>
      </g>

      {/* ================================================================== */}
      {/* PANEL 3 (MID-LEFT): HOT MAGENTA + "WHAM!" + THOUGHT BUBBLE         */}
      {/* ================================================================== */}
      <g>
        <polygon
          points="16,358 468,328 418,694 16,664"
          fill={p3Fill}
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polygon points="16,358 468,328 418,694 16,664" fill="url(#printYellowDots)" opacity="0.55" />
        <polygon points="16,358 468,328 418,694 16,664" fill="url(#printCrossHatch)" />

        {/* Concentric Comic Shockwave Impact Rings */}
        <circle cx="135" cy="545" r="88" fill="none" stroke="#FFE600" strokeWidth="4" strokeDasharray="10 8" strokeOpacity="0.85" />
        <circle cx="135" cy="545" r="64" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeDasharray="6 6" strokeOpacity="0.85" />

        {/* Fluffy Thought Bubble */}
        <path
          d="M72 448 C56 448 48 428 62 416 C56 398 78 385 94 395 C104 379 132 381 139 397 C156 388 178 403 170 421 C186 431 178 453 159 453 C150 468 126 467 116 456 C104 469 78 465 72 448 Z"
          fill="#FFFFFF"
          stroke="#0A0A0A"
          strokeWidth="4.5"
        />
        <text x="116" y="432" fontFamily="'Bangers', 'Space Grotesk', sans-serif" fontSize="24" letterSpacing="1.5" fill="#0A0A0A" textAnchor="middle">
          {doomMode ? 'BOW!' : 'WHOA!'}
        </text>
        <circle cx="92" cy="484" r="7.5" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="3" />
        <circle cx="80" cy="503" r="4.5" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="2.5" />

        {/* Dr. Doom Iron Gauntlet Silhouette & Kirby Krackle Dots */}
        {doomMode && (
          <g transform="translate(265, 420) rotate(-12)">
            <path d="M0 95 L18 30 L42 20 L48 52 L66 16 L90 22 L88 54 L106 30 L124 44 L112 98 L98 155 L16 155 Z" fill="#475569" stroke="#0A0A0A" strokeWidth="5" strokeLinejoin="round" />
            <line x1="20" y1="95" x2="108" y2="95" stroke="#00FF66" strokeWidth="4" />
            <circle cx="62" cy="126" r="14" fill="#00FF66" stroke="#0A0A0A" strokeWidth="3" />
            <circle cx="-22" cy="34" r="10" fill="#0A0A0A" stroke="#00FF66" strokeWidth="3" />
            <circle cx="136" cy="22" r="12" fill="#0A0A0A" stroke="#00FF66" strokeWidth="3" />
            <circle cx="144" cy="68" r="7" fill="#00FF66" stroke="#0A0A0A" strokeWidth="2.5" />
          </g>
        )}

        {/* Skewed WHAM! / KRAK! Comic SFX */}
        <text
          x="146"
          y="586"
          transform="rotate(-14 146 586)"
          fontFamily="'Bangers', 'Space Grotesk', sans-serif"
          fontSize="56"
          letterSpacing="3"
          fill={doomMode ? '#00FF66' : '#FFE600'}
          stroke="#0A0A0A"
          strokeWidth="4"
          paintOrder="stroke fill"
          textAnchor="middle"
        >
          {doomMode ? 'KRAK!' : 'WHAM!'}
        </text>
      </g>

      {/* ================================================================== */}
      {/* PANEL 4 (CENTER BACKING): ELECTRIC VIOLET + CYAN HALFTONE DOTS     */}
      {/* ================================================================== */}
      <g>
        <polygon
          points="484,326 974,326 1014,690 434,694"
          fill={p4Fill}
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polygon points="484,326 974,326 1014,690 434,694" fill="url(#printCyanDots)" opacity="0.7" />
      </g>

      {/* ================================================================== */}
      {/* PANEL 5 (MID-RIGHT): ACID LIME + "SHHH!" JAGGED SHOUT BURST        */}
      {/* ================================================================== */}
      <g>
        <polygon
          points="992,328 1424,378 1424,676 1032,690"
          fill={p5Fill}
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polygon points="992,328 1424,378 1424,676 1032,690" fill="url(#printInkDots)" />
        <polygon points="992,328 1424,378 1424,676 1032,690" fill="url(#printCrossHatch)" />

        <g stroke="#0A0A0A" strokeOpacity="0.22" strokeWidth="3.5">
          <line x1="1424" y1="520" x2="1080" y2="395" />
          <line x1="1424" y1="520" x2="1040" y2="515" />
          <line x1="1424" y1="520" x2="1070" y2="640" />
        </g>

        {/* Floating Doombot Sentry Head & ALL HAIL DOOM Badge */}
        {doomMode && (
          <g transform="translate(1070, 368)">
            <rect x="0" y="0" width="166" height="32" fill="#0A0A0A" stroke="#00FF66" strokeWidth="3" transform="rotate(-4)" />
            <text x="83" y="21" fontFamily="'Bangers', 'Space Grotesk', sans-serif" fontSize="20" letterSpacing="2" fill="#00FF66" textAnchor="middle" transform="rotate(-4)">
              ALL HAIL DOOM!
            </text>
            <g transform="translate(24, 215) rotate(8)">
              <path d="M0 40 C0 6 72 6 72 40 L64 78 L36 92 L8 78 Z" fill="#64748B" stroke="#0A0A0A" strokeWidth="4" />
              <path d="M12 36 L30 42 L26 50 L14 44 Z" fill="#FF1E6E" stroke="#0A0A0A" strokeWidth="2" />
              <path d="M60 36 L42 42 L46 50 L58 44 Z" fill="#FF1E6E" stroke="#0A0A0A" strokeWidth="2" />
              <rect x="20" y="60" width="32" height="14" fill="#0A0A0A" rx="2" />
              <line x1="28" y1="60" x2="28" y2="74" stroke="#CBD5E1" strokeWidth="2" />
              <line x1="36" y1="60" x2="36" y2="74" stroke="#CBD5E1" strokeWidth="2" />
              <line x1="44" y1="60" x2="44" y2="74" stroke="#CBD5E1" strokeWidth="2" />
            </g>
          </g>
        )}

        {/* Jagged Yellow Shout Bubble */}
        <polygon
          points="1170,432 1218,444 1255,420 1292,442 1344,424 1378,454 1396,496 1372,534 1388,572 1336,558 1300,584 1264,556 1214,578 1184,544 1148,530 1168,488 1146,454"
          fill="#FFE600"
          stroke="#0A0A0A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <text
          x="1272"
          y="516"
          fontFamily="'Bangers', 'Space Grotesk', sans-serif"
          fontSize="42"
          letterSpacing="2.5"
          fill={doomMode ? '#00FF66' : '#FF1E6E'}
          stroke="#0A0A0A"
          strokeWidth="3"
          paintOrder="stroke fill"
          textAnchor="middle"
        >
          {doomMode ? 'OBEY!' : 'SHHH!'}
        </text>
      </g>

      {/* ================================================================== */}
      {/* PANEL 6 (BOTTOM-LEFT): BLAZE ORANGE + "BOOM!" EXPLOSION            */}
      {/* ================================================================== */}
      <g>
        <polygon
          points="16,684 672,714 622,984 16,984"
          fill={p6Fill}
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polygon points="16,684 672,714 622,984 16,984" fill="url(#printYellowDots)" opacity="0.6" />
        <g stroke="#0A0A0A" strokeOpacity="0.22" strokeWidth="4">
          <line x1="16" y1="984" x2="520" y2="710" />
          <line x1="160" y1="984" x2="600" y2="714" />
          <line x1="320" y1="984" x2="640" y2="755" />
        </g>

        {/* Shattered Captain Shield Debris in Bottom-Left Panel */}
        {doomMode && (
          <g transform="translate(310, 795) rotate(14)">
            <path d="M0 0 A86 86 0 0 1 138 66 L80 62 L52 38 Z" fill="#EF4444" stroke="#0A0A0A" strokeWidth="5" strokeLinejoin="round" />
            <path d="M12 22 A64 64 0 0 1 114 66 L76 62 L52 40 Z" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="4" />
            <path d="M26 42 A42 42 0 0 1 90 66 L54 54 Z" fill="#2563EB" stroke="#0A0A0A" strokeWidth="4" />
            <path d="M66 52 L112 18 M88 64 L138 48" stroke="#00FF66" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="-12" y="96" width="166" height="30" fill="#0A0A0A" stroke="#FFE600" strokeWidth="3" transform="rotate(-18)" />
            <text x="70" y="116" fontFamily="monospace" fontWeight="900" fontSize="13" fill="#00FF66" textAnchor="middle" transform="rotate(-18)">
              NO HEROES LEFT!
            </text>
          </g>
        )}

        <polygon
          points="135,770 162,808 212,788 190,832 238,854 188,872 206,920 158,894 124,932 118,882 68,892 100,852 62,816 114,822"
          fill={doomMode ? '#FFE600' : '#00E5FF'}
          stroke="#0A0A0A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <text
          x="150"
          y="866"
          transform="rotate(-9 150 866)"
          fontFamily="'Bangers', 'Space Grotesk', sans-serif"
          fontSize="44"
          letterSpacing="2.5"
          fill={doomMode ? '#00FF66' : '#FFE600'}
          stroke="#0A0A0A"
          strokeWidth="3.5"
          paintOrder="stroke fill"
          textAnchor="middle"
        >
          {doomMode ? 'THOOM!' : 'BOOM!'}
        </text>
      </g>

      {/* ================================================================== */}
      {/* PANEL 7 (BOTTOM-RIGHT): SKY CYAN + "KRAK!" + LIGHTNING + COLOPHON  */}
      {/* ================================================================== */}
      <g>
        <polygon
          points="690,714 1424,696 1424,984 640,984"
          fill={p7Fill}
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polygon points="690,714 1424,696 1424,984 640,984" fill="url(#printMagentaDots)" opacity="0.55" />
        <g stroke="#0A0A0A" strokeOpacity="0.2" strokeWidth="4">
          <line x1="1424" y1="984" x2="860" y2="716" />
          <line x1="1424" y1="880" x2="720" y2="730" />
          <line x1="1424" y1="790" x2="980" y2="708" />
        </g>

        {/* Cracked Mjolnir & Latveria Emblem in Bottom-Right Panel */}
        {doomMode && (
          <g transform="translate(880, 770) rotate(-18)">
            <rect x="0" y="0" width="96" height="58" rx="6" fill="#64748B" stroke="#0A0A0A" strokeWidth="5" />
            <path d="M22 0 L42 26 L30 34 L54 58" fill="none" stroke="#00FF66" strokeWidth="4.5" strokeLinejoin="round" />
            <rect x="42" y="58" width="14" height="62" fill="#78350F" stroke="#0A0A0A" strokeWidth="4" />
            <circle cx="-48" cy="60" r="10" fill="#0A0A0A" stroke="#00FF66" strokeWidth="3" />
            <circle cx="140" cy="40" r="12" fill="#00FF66" stroke="#0A0A0A" strokeWidth="3.5" />
          </g>
        )}

        <polygon
          points="1272,742 1236,812 1272,812 1232,888 1312,796 1274,796"
          fill={doomMode ? '#00FF66' : '#FF1E6E'}
          stroke="#0A0A0A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <text
          x="1195"
          y="860"
          transform="rotate(6 1195 860)"
          fontFamily="'Bangers', 'Space Grotesk', sans-serif"
          fontSize="52"
          letterSpacing="3"
          fill="#FFE600"
          stroke="#0A0A0A"
          strokeWidth="3.5"
          paintOrder="stroke fill"
          textAnchor="middle"
        >
          {doomMode ? 'DOOM!' : 'KRAK!'}
        </text>

        <rect x="1220" y="922" width="174" height="38" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth="4" />
        <text x="1307" y="946" fontFamily="monospace" fontWeight="900" fontSize="13" fill="#0A0A0A" textAnchor="middle" letterSpacing="1.5">
          {doomMode ? 'ISSUE #DOOM • LATVERIA' : 'PAGE 01 • RNSIT'}
        </text>
      </g>

      {/* Printer Registration Marks (⊕) */}
      {[
        [24, 24],
        [1416, 24],
        [24, 976],
        [1416, 976],
      ].map(([cx, cy], idx) => (
        <g key={idx} stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.8" fill="none">
          <circle cx={cx} cy={cy} r="6.5" />
          <line x1={cx - 10} y1={cy} x2={cx + 10} y2={cy} />
          <line x1={cx} y1={cy - 10} x2={cx} y2={cy + 10} />
        </g>
      ))}
    </svg>
  </div>
  );
};
