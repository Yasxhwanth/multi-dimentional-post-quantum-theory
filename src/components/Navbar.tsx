import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { soundFX } from '../services/soundEffects';

interface NavbarProps {
  instagramHandle?: string;
  totalConfessions: number;
  onSecretAdminTrigger: () => void;
  doomMode?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  instagramHandle = '@rnsit.confessions',
  totalConfessions,
  onSecretAdminTrigger,
  doomMode = false,
}) => {
  const [starClicks, setStarClicks] = useState(0);

  const handleStarClick = () => {
    soundFX.playPop();
    const nextClicks = starClicks + 1;
    setStarClicks(nextClicks);

    if (nextClicks >= 3) {
      soundFX.playChime();
      setStarClicks(0);
      onSecretAdminTrigger();
    } else {
      setTimeout(() => setStarClicks(0), 1800);
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full border-b-4 border-black select-none ${
        doomMode ? 'bg-[#00FF66] text-black comic-halftone-dark' : 'bg-[#FFE600] text-black comic-halftone-cyan'
      }`}
    >
      <div className="max-w-5xl mx-auto px-2.5 sm:px-6 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleStarClick}
            title="RNSIT Comics Issue #01"
            className={`shrink-0 border-[3px] border-black shadow-[3px_3px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex items-stretch overflow-hidden ${
              doomMode ? 'bg-[#052E16] text-[#00FF66]' : 'bg-white text-black'
            }`}
          >
            <span className="bg-black text-[#FFE600] px-1.5 sm:px-2 py-1 flex flex-col items-center justify-center leading-none">
              <span className="text-[7px] font-mono font-black tracking-tighter">{doomMode ? 'DOOM' : 'VOL.1'}</span>
              <span className="comic-font text-sm sm:text-base leading-none">#01</span>
            </span>
            <span className="px-2 py-1 flex flex-col items-center justify-center leading-none">
              <span className="text-[8px] font-mono font-black uppercase">RNSIT</span>
              <span className={`text-[9px] font-mono font-black flex items-center gap-0.5 ${doomMode ? 'text-[#FFE600]' : 'text-[#FF1E6E]'}`}>
                <span>FREE</span>
                <Star className="w-2.5 h-2.5 fill-current" />
              </span>
            </span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="comic-font text-lg min-[380px]:text-xl sm:text-2xl tracking-wider leading-none truncate text-black">
                {doomMode ? 'DOOM COMICS' : 'RNSIT COMICS'}
              </span>
              <span className="hidden sm:inline-block px-1.5 py-0.5 bg-black text-white font-mono font-black text-[9px] uppercase tracking-widest">
                {doomMode ? 'LATVERIA EDITION' : 'COLLECTOR SERIES'}
              </span>
            </div>
            <div className="text-[9px] sm:text-[10px] font-mono font-black uppercase tracking-wider text-black/80 flex items-center gap-1.5 truncate">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                  doomMode ? 'bg-black' : 'bg-[#FF1E6E]'
                }`}
              />
              {totalConfessions > 0 ? (
                <span>{totalConfessions} CARDS MINTED</span>
              ) : (
                <span>{doomMode ? 'DOOMSDAY • LIVE ON STANDS' : 'ISSUE #01 • LIVE ON STANDS'}</span>
              )}
            </div>
          </div>
        </div>

        <a
          href={`https://instagram.com/${instagramHandle.replace('@', '')}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`shrink-0 px-2.5 sm:px-3.5 py-1.5 border-[3px] border-black font-mono font-black text-[10px] sm:text-xs shadow-[3px_3px_0px_#000] hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center gap-1.5 ${
            doomMode ? 'bg-[#7C3AED] text-white hover:bg-[#FFE600] hover:text-black' : 'bg-[#00E5FF] text-black hover:bg-[#FF1E6E] hover:text-white'
          }`}
        >
          <InstagramIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="max-w-[95px] sm:max-w-[170px] truncate">{instagramHandle}</span>
        </a>
      </div>
    </header>
  );
};
