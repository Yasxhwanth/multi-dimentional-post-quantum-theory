import React from 'react';
import type { Confession, CollegeBranch } from '../types';
import { BRANCH_CONFIGS } from '../services/branchService';
import { Flame, Trophy } from 'lucide-react';
import { soundFX } from '../services/soundEffects';

interface BranchWarsHeatmapProps {
  confessions: Confession[];
  onSelectBranchFilter?: (branch: CollegeBranch) => void;
}

export const BranchWarsHeatmap: React.FC<BranchWarsHeatmapProps> = ({
  confessions,
  onSelectBranchFilter,
}) => {
  // Aggregate stats per branch
  const branchStats = (Object.keys(BRANCH_CONFIGS) as CollegeBranch[]).map((branchKey) => {
    const config = BRANCH_CONFIGS[branchKey];
    const branchConfessions = confessions.filter((c) => c.targetBranch === branchKey);
    const count = branchConfessions.length;
    const totalSpice = branchConfessions.reduce((acc, c) => acc + (c.mood?.spiceLevel || 50), 0);
    const avgSpice = count > 0 ? Math.round(totalSpice / count) : 0;
    const fahhhhTotal = branchConfessions.reduce((acc, c) => acc + (c.reactions?.fahhhh || 0), 0);

    return {
      branchKey,
      config,
      count,
      avgSpice,
      fahhhhTotal,
      score: count * 10 + avgSpice + fahhhhTotal,
    };
  });

  // Sort by score
  const sorted = [...branchStats].sort((a, b) => b.score - a.score);
  const leader = sorted[0];

  return (
    <div className="w-full max-w-4xl mx-auto rounded-3xl bg-white border-4 border-black shadow-[8px_8px_0px_0px_#000] p-5 sm:p-7 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b-3 border-black pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FFE600] border-2 border-black flex items-center justify-center text-xl shadow-[2px_2px_0px_0px_#000]">
            ⚔️
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black display-font uppercase tracking-tight text-black">
                BRANCH WARS: LIVE CAMPUS SPICE RADAR
              </h3>
              <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-black text-[#FFE600]">
                ENGAGEMENT
              </span>
            </div>
            <p className="text-xs text-black/80 font-bold">
              Which college branch is dropping the wildest tea and getting cooked the most?
            </p>
          </div>
        </div>

        {leader && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFE600] border-2 border-black text-xs font-mono font-black shadow-[2px_2px_0px_0px_#000]">
            <Trophy className="w-4 h-4 text-black" />
            <span>#1 MOST COOKED: {leader.config.name} ({leader.count} DROPS)</span>
          </div>
        )}
      </div>

      {/* Grid of Branch Cards with Custom Signature Colors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {sorted.map((item, index) => {
          return (
            <div
              key={item.branchKey}
              onClick={() => {
                soundFX.playPop();
                if (onSelectBranchFilter) onSelectBranchFilter(item.branchKey);
              }}
              className="p-4 rounded-2xl border-3 border-black shadow-[4px_4px_0px_0px_#000] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex flex-col justify-between gap-3"
              style={{ backgroundColor: item.config.bgLight }}
            >
              {/* Top Row: Rank & Branch Badge */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-black w-6 h-6 rounded-lg bg-black text-white flex items-center justify-center">
                    #{index + 1}
                  </span>
                  <span
                    className="text-xs font-mono font-black px-2 py-0.5 rounded-lg border-2 border-black shadow-[1.5px_1.5px_0px_0px_#000]"
                    style={{
                      backgroundColor: item.config.color,
                      color: item.branchKey === 'ISE' || item.branchKey === 'CAMPUS' ? '#000000' : '#FFFFFF',
                    }}
                  >
                    {item.config.emoji} {item.config.name}
                  </span>
                </div>

                <span className="text-[11px] font-mono font-black text-black/70 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#FF5964]" />
                  <span>{item.avgSpice}%</span>
                </span>
              </div>

              {/* Middle Metrics */}
              <div>
                <div className="text-2xl font-black display-font text-black">
                  {item.count} <span className="text-xs font-mono font-bold text-black/60 uppercase">Secrets</span>
                </div>
                <p className="text-[11px] font-bold text-black/70 truncate mt-0.5">
                  {item.config.motto}
                </p>
              </div>

              {/* Progress Bar of Relative Dominance */}
              <div className="space-y-1">
                <div className="w-full h-2.5 rounded-full bg-white border border-black overflow-hidden flex">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      backgroundColor: item.config.color,
                      width: `${Math.min(100, Math.max(15, (item.count / Math.max(1, leader?.count || 1)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-black/60">
                  <span>💀 {item.fahhhhTotal} FAHHHH</span>
                  <span>Tap to filter</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
