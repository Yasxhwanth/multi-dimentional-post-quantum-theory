import React, { useState } from 'react';
import { Check, Users, ArrowRight } from 'lucide-react';
import { soundFX } from '../services/soundEffects';
import confetti from 'canvas-confetti';

export const ChatWaitlistSection: React.FC = () => {
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [lockedSuccess, setLockedSuccess] = useState(false);

  const interests = [
    { id: 'romance', label: 'Hopeless Romantics', emoji: '💌', count: 840 },
    { id: 'chaos', label: 'Unhinged Villains', emoji: '💀', count: 1290 },
    { id: 'night', label: '3 AM Overthinkers', emoji: '🌙', count: 960 },
    { id: 'tea', label: 'Campus Tea Spillers', emoji: '🫖', count: 1540 },
    { id: 'gym', label: 'Gym Rats & Secrets', emoji: '🏋️', count: 620 },
    { id: 'tech', label: 'Tech Life & Imposter', emoji: '💻', count: 710 },
  ];

  const handleToggleInterest = (id: string) => {
    soundFX.playPop();
    if (selectedInterests.includes(id)) {
      setSelectedInterests(selectedInterests.filter((i) => i !== id));
    } else {
      setSelectedInterests([...selectedInterests, id]);
    }
  };

  const handleLockIn = () => {
    if (selectedInterests.length === 0) return;
    soundFX.playChime();
    confetti({
      particleCount: 50,
      spread: 70,
      origin: { y: 0.8 },
      colors: ['#FFE600', '#FF70A6', '#00F0FF', '#000000'],
    });
    setLockedSuccess(true);
    setTimeout(() => setLockedSuccess(false), 4000);
  };

  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-[#70D6FF] border-4 border-black shadow-[8px_8px_0px_0px_#000] text-black space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b-3 border-black pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-black text-[#FFE600] border-2 border-black flex items-center justify-center text-2xl font-black shadow-[2px_2px_0px_0px_#000]">
            💬
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg sm:text-xl font-black display-font uppercase tracking-tight">
                ANONYMOUS CHAT MATCHING (COMING SOON)
              </h3>
              <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-black text-white">
                PHASE 2
              </span>
            </div>
            <p className="text-xs font-bold text-black/80">
              Soon you can chat 1-on-1 anonymously with people who matched your confession vibe
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border-2 border-black font-mono font-black text-xs shadow-[2px_2px_0px_0px_#000]">
          <Users className="w-3.5 h-3.5" />
          <span>4,290+ on waitlist</span>
        </div>
      </div>

      {/* Interest Selector Pills */}
      <div>
        <span className="text-xs font-mono font-black uppercase text-black block mb-2">
          ★ Select your vibe to get early invite:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {interests.map((item) => {
            const isSelected = selectedInterests.includes(item.id);
            return (
              <button
                key={item.id}
                onClick={() => handleToggleInterest(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black border-2 border-black transition cursor-pointer ${
                  isSelected
                    ? 'bg-black text-[#FFE600] shadow-none translate-x-0.5 translate-y-0.5'
                    : 'bg-white text-black shadow-[3px_3px_0px_0px_#000] hover:-translate-y-0.5'
                }`}
              >
                <span>{item.emoji}</span>
                <span>{item.label}</span>
                <span className="text-[10px] font-mono opacity-60">({item.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lock in Button */}
      <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-xs font-bold text-black/70">
          No signups required. Matches are paired by confession topics with zero real identities.
        </p>

        <button
          onClick={handleLockIn}
          disabled={selectedInterests.length === 0}
          className="px-6 py-2.5 rounded-xl bg-[#FFE600] border-2 border-black font-black text-xs uppercase shadow-[3px_3px_0px_0px_#000] hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition flex items-center gap-2 cursor-pointer disabled:opacity-40"
        >
          {lockedSuccess ? (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span>VIBES LOCKED IN! ★</span>
            </>
          ) : (
            <>
              <span>Lock My Interests ({selectedInterests.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};