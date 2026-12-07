import React, { useState } from 'react';
import { Sparkles, Users, Check } from 'lucide-react';
import { soundFX } from '../services/soundEffects';
import confetti from 'canvas-confetti';

export const CampusRoadmapSection: React.FC = () => {
  const [selectedFeature, setSelectedFeature] = useState<string | null>(null);
  const [votedMap, setVotedMap] = useState<Record<string, number>>({
    'crush-radar': 489,
    'branch-battles': 342,
    'tea-polls': 612,
    'study-roulette': 210,
  });

  const handleVote = (id: string) => {
    soundFX.playPop();
    setVotedMap((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + 1,
    }));
    setSelectedFeature(id);
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#FFE600', '#FF70A6', '#10B981', '#3B82F6'],
    });
  };

  const ROADMAP_STEPS = [
    {
      phase: 'PHASE 1 (LIVE NOW)',
      title: 'TARGETED INSTAGRAM CONFESSIONS',
      desc: 'Branch-customized submission cards (CSE=Green, AIML=Blue, ECE=Red, ISE=Yellow) auto-routed to Instagram stories with zero trace.',
      status: 'ACTIVE NOW',
      color: '#CCFF00',
    },
    {
      phase: 'PHASE 2 (NEXT UP)',
      id: 'crush-radar',
      title: 'ANONYMOUS CRUSH RADAR (BLIND MATCH)',
      desc: 'Confess to your crush with their branch & initials. If they confess back or guess you, AI unlocks a secret 1-on-1 anonymous chat room!',
      votes: votedMap['crush-radar'],
      status: 'IN DEVELOPMENT',
      color: '#FF70A6',
    },
    {
      phase: 'PHASE 3',
      id: 'tea-polls',
      title: 'CAMPUS TEA & BRANCH BATTLE POLLS',
      desc: 'Daily unhinged anonymous voting: "Who cooked who in the fest?", "CSE vs ISE eternal debate", and canteen food roasts.',
      votes: votedMap['tea-polls'],
      status: 'PLANNED',
      color: '#FFE600',
    },
    {
      phase: 'PHASE 4',
      id: 'study-roulette',
      title: 'THE COLLEGE SOCIAL GRAPH (LIKE FACEBOOK)',
      desc: 'Optional college email verification, verified branch badges, project partner roulette, and campus interest circles.',
      votes: votedMap['study-roulette'],
      status: 'THE GRAND VISION',
      color: '#70D6FF',
    },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto rounded-3xl bg-[#FFE600] border-4 border-black shadow-[8px_8px_0px_0px_#000] p-6 sm:p-8 space-y-6 text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b-3 border-black pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-black text-[#FFE600] flex items-center justify-center text-2xl font-black shadow-[2px_2px_0px_0px_#000]">
            ⚡
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg sm:text-xl font-black display-font uppercase tracking-tight">
                THE CAMPUS SOCIAL GRAPH: MASTER ROADMAP
              </h3>
            </div>
            <p className="text-xs font-bold text-black/80">
              How we grow from Instagram Confessions into the ultimate campus social network (Like Facebook, but Gen-Z)
            </p>
          </div>
        </div>

        <div className="px-3 py-1.5 rounded-xl bg-white border-2 border-black font-mono font-black text-xs shadow-[2px_2px_0px_0px_#000] flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          <span>1,650+ Campus Upvotes</span>
        </div>
      </div>

      {/* Grid of Roadmap Phases */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ROADMAP_STEPS.map((step) => {
          const isVoted = selectedFeature === step.id;
          return (
            <div
              key={step.phase}
              className="p-5 rounded-2xl bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000] flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded border border-black bg-[#F8F5EE] text-black">
                    {step.phase}
                  </span>
                  <span
                    className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded border border-black shadow-[1px_1px_0px_0px_#000]"
                    style={{ backgroundColor: step.color }}
                  >
                    {step.status}
                  </span>
                </div>

                <h4 className="text-sm font-black display-font uppercase tracking-tight text-black">
                  {step.title}
                </h4>

                <p className="text-xs font-bold text-black/70 leading-relaxed mt-1">
                  {step.desc}
                </p>
              </div>

              {step.id && (
                <div className="pt-2 border-t-2 border-black/10 flex items-center justify-between">
                  <span className="text-[11px] font-mono font-black text-black/60">
                    🔥 {step.votes} students want this
                  </span>

                  <button
                    onClick={() => handleVote(step.id!)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border-2 border-black transition cursor-pointer flex items-center gap-1.5 ${
                      isVoted
                        ? 'bg-black text-[#FFE600] shadow-none translate-x-0.5 translate-y-0.5'
                        : 'bg-[#FFE600] text-black shadow-[2px_2px_0px_0px_#000] hover:-translate-y-0.5'
                    }`}
                  >
                    {isVoted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{isVoted ? 'Upvoted!' : 'Upvote Feature'}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
