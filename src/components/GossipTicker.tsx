import React from 'react';
import { Flame } from 'lucide-react';
import type { Confession } from '../types';
import { soundFX } from '../services/soundEffects';
import { BRANCH_CONFIGS } from '../services/branchService';
import { BranchIcon } from './BranchIcon';

interface GossipTickerProps {
  confessions: Confession[];
  onSelectConfession: (c: Confession) => void;
}

export const GossipTicker: React.FC<GossipTickerProps> = ({ confessions, onSelectConfession }) => {
  const items = confessions.slice(0, 5);
  if (items.length === 0) return null;

  return (
    <div className="w-full overflow-hidden py-2.5 bg-[#00E5FF] border-y-4 border-black text-black shadow-[0_5px_0_0_#000] comic-halftone-yellow">
      <div className="animate-marquee whitespace-nowrap flex items-center gap-6 font-bold text-xs">
        {[...items, ...items, ...items].map((c, i) => {
          const branchCfg = BRANCH_CONFIGS[c.targetBranch || 'CAMPUS'];
          return (
            <button
              key={`${c.id}-${i}`}
              onClick={() => {
                soundFX.playPop();
                onSelectConfession(c);
              }}
              className="inline-flex items-center gap-2.5 px-3 py-1 rounded-lg bg-[#FFFDF0] border-2 border-black text-xs text-black shadow-[3px_3px_0px_0px_#000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
            >
              <BranchIcon name={branchCfg?.icon} className="w-3.5 h-3.5 text-black shrink-0" />
              <span className="font-black bg-black text-[#FFE600] px-1.5 py-0.2 rounded font-mono text-[10px] tracking-wider uppercase">
                {c.mood.label}
              </span>
              <span className="font-bold text-black max-w-[280px] truncate">
                &quot;{c.content}&quot;
              </span>
              <span className="text-[10px] font-mono font-black bg-[#FF1E6E] text-white px-1.5 py-0.5 rounded border border-black inline-flex items-center gap-1">
                <span>{(c.reactions.fahhhh || 0) + (c.reactions.cooked || 0)}</span>
                <Flame className="w-3 h-3" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
