import React from 'react';
import type { FilterCategory, Confession } from '../types';
import { Flame, Heart, Sparkles, AlertCircle, Ghost, Compass, Search, ShieldCheck } from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { soundFX } from '../services/soundEffects';

interface AIPulseBarProps {
  confessions: Confession[];
  activeFilter: FilterCategory;
  onSelectFilter: (cat: FilterCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const AIPulseBar: React.FC<AIPulseBarProps> = ({
  confessions,
  activeFilter,
  onSelectFilter,
  searchQuery,
  onSearchChange,
}) => {
  const total = confessions.length;
  const totalReactions = confessions.reduce(
    (sum, c) => sum + Object.values(c.reactions).reduce((a, b) => a + b, 0),
    0
  );
  const avgSpice = Math.round(
    confessions.reduce((sum, c) => sum + c.mood.spiceLevel, 0) / (total || 1)
  );
  const totalRedactions = confessions.reduce(
    (sum, c) => sum + (c.safety.piiRedactedCount || 0),
    0
  );

  const filters: { id: FilterCategory; label: string; icon: React.ReactNode; bg: string }[] = [
    { id: 'all', label: 'All Whispers', icon: <Compass className="w-3.5 h-3.5" />, bg: 'bg-[#FFE600]' },
    { id: 'insta_queued', label: 'Insta Story Queue', icon: <InstagramIcon className="w-3.5 h-3.5" />, bg: 'bg-[#FF70A6]' },
    { id: 'trending', label: 'Going Viral', icon: <Flame className="w-3.5 h-3.5" />, bg: 'bg-[#FF9F1C]' },
    { id: 'spicy', label: 'Spiciest 🌶️', icon: <Flame className="w-3.5 h-3.5" />, bg: 'bg-[#FF5964]' },
    { id: 'crush', label: 'Down Bad 💌', icon: <Heart className="w-3.5 h-3.5" />, bg: 'bg-[#F472B6]' },
    { id: 'wholesome', label: 'Wholesome Era', icon: <Sparkles className="w-3.5 h-3.5" />, bg: 'bg-[#CCFF00]' },
    { id: 'regret', label: '3 AM Regrets', icon: <AlertCircle className="w-3.5 h-3.5" />, bg: 'bg-[#D8B4FE]' },
    { id: 'aipicks', label: 'AI Roasts 💀', icon: <Ghost className="w-3.5 h-3.5" />, bg: 'bg-[#70D6FF]' },
  ];

  return (
    <div className="space-y-4">
      {/* Neo-Brutalist Telemetry Radar */}
      <div className="p-4 sm:p-5 bg-white border-3 border-black shadow-[6px_6px_0px_0px_#000] rounded-2xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FFE600] border-2 border-black flex items-center justify-center text-xl shrink-0 shadow-[3px_3px_0px_0px_#000]">
              🫖
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-black text-lg tracking-tight display-font">
                  CONFESSION RADAR
                </span>
                <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-black text-white">
                  ● ACTIVE
                </span>
              </div>
              <p className="text-xs text-black/70 font-medium">
                Live autonomous sentiment telemetry & identity shielding
              </p>
            </div>
          </div>

          {/* Metric Badges */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="px-3 py-1.5 rounded-xl bg-[#FF70A6] border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-center gap-1.5 text-black">
              <span className="text-[10px] uppercase font-mono font-black">Spice Avg</span>
              <span className="text-xs font-black font-mono">{avgSpice}% 🌶️</span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-[#70D6FF] border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-center gap-1.5 text-black">
              <span className="text-[10px] uppercase font-mono font-black">Echoes</span>
              <span className="text-xs font-black font-mono">{totalReactions.toLocaleString()}</span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-[#CCFF00] border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-center gap-1.5 text-black">
              <ShieldCheck className="w-3.5 h-3.5 text-black stroke-[2.5]" />
              <span className="text-[10px] uppercase font-mono font-black">PII Shielded</span>
              <span className="text-xs font-black font-mono">{totalRedactions}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Chips & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
          {filters.map((f) => {
            const isActive = activeFilter === f.id;
            return (
              <button
                key={f.id}
                onClick={() => {
                  soundFX.playTick();
                  onSelectFilter(f.id);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wide whitespace-nowrap transition-all border-2 border-black cursor-pointer ${
                  isActive
                    ? 'bg-black text-white shadow-[4px_4px_0px_0px_#000] translate-x-[-1px] translate-y-[-1px]'
                    : `${f.bg} text-black shadow-[2px_2px_0px_0px_#000] hover:shadow-[3px_3px_0px_0px_#000] hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none`
                }`}
              >
                {f.icon}
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-black/60 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search whispers, #crush..."
            className="w-full bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] rounded-xl pl-9 pr-3.5 py-2 text-xs font-bold text-black placeholder-black/40 focus:outline-none focus:bg-[#FFE600]/20 transition"
          />
        </div>
      </div>
    </div>
  );
};
