import React from 'react';
import { Lock, MapPin, Navigation, Users } from 'lucide-react';
import { MAP_PINS } from '../data/storyData';
import type { MapPinDefinition, SaveState, SquadMemberId } from '../types/game';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface CampusMapProps {
  state: SaveState;
  onSelectPin: (pin: MapPinDefinition) => void;
  onToggleSplitSquad?: () => void;
}

export const CampusMap: React.FC<CampusMapProps> = ({
  state,
  onSelectPin,
  onToggleSplitSquad,
}) => {
  const squadMembers = (['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).map(
    (id) => state.squad[id]
  );
  const aliveCompanions = squadMembers.filter((m) => m.id !== 'osman' && m.alive);
  const isCurrentlySplit = state.splitDecision === 'split';

  return (
    <div
      className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden"
      data-testid="campus-map"
    >
      {/* Strict 16:9 locked container so pin coordinates NEVER drift across phone aspect ratios */}
      <div className="aspect-video max-h-full max-w-full w-full relative overflow-hidden bg-zinc-950">
        <AssetVisual
          src="/kampus_harita.jpg"
          alt="DBFL Kampüs Taktik Haritası"
          variant="map"
          className="w-full h-full object-fill opacity-95"
        />

        <div className="absolute inset-0 bg-black/22 pointer-events-none" />
        <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-40" />

        {/* Subtle map header inside 16:9 canvas */}
        <div className="absolute top-2.5 right-3 z-10 text-right pointer-events-none">
          <p className="font-mono-tech text-[9px] sm:text-[11px] text-amber-400/90 tracking-widest">
            GPS TAKTİK HARİTA · 26.12.2026
          </p>
          <p className="font-display text-sm sm:text-lg font-bold text-zinc-100 tracking-wide leading-tight">
            BİR KONUM SEÇİN
          </p>
        </div>

        {/* Manual Tactical Squad Split / Regroup Control */}
        {onToggleSplitSquad && aliveCompanions.length > 0 && !state.activeRescue && (
          <button
            type="button"
            data-testid="map-split-toggle"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playClick();
              onToggleSplitSquad();
            }}
            className={`absolute top-2.5 left-3 z-20 px-2.5 py-1 border font-mono-tech text-[10px] sm:text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-[0_4px_14px_rgba(0,0,0,0.85)] ${
              isCurrentlySplit
                ? 'bg-emerald-950/92 hover:bg-emerald-900 border-emerald-500/80 text-emerald-100'
                : 'bg-zinc-950/92 hover:bg-zinc-900 border-amber-500/75 text-amber-200'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>{isCurrentlySplit ? 'EKİBİ BİRLEŞTİR' : 'EKİBİ AYIR (2-2)'}</span>
          </button>
        )}

        {/* Active Rescue Alert Banner on Map */}
        {state.activeRescue && (
          <div
            data-testid="map-rescue-banner"
            className="absolute top-2.5 left-3 z-20 px-2.5 py-1 bg-red-950/92 border border-red-500 font-mono-tech text-[10px] sm:text-xs text-red-100 animate-pulse"
          >
            ACİL KURTARMA: {state.squad[state.activeRescue.targetMemberId].name.toUpperCase()} ({state.activeRescue.targetLabel}) ·{' '}
            <strong>{state.activeRescue.secondsLeft}s</strong>
          </div>
        )}

        {/* Interactive Glowing Campus Pins locked to exact percentages */}
        {MAP_PINS.map((pin) => {
          const membersHere = squadMembers.filter(
            (m) => m.alive && m.locationPin === pin.id
          );
          const isCurrentPin = state.squad.osman.locationPin === pin.id;
          const isRescueTarget = state.activeRescue?.targetPin === pin.id;

          return (
            <div
              key={pin.id}
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
            >
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  if (pin.isLockedBuilding) {
                    audioEngine.playLockedDoor();
                  } else {
                    audioEngine.playClick();
                  }
                  onSelectPin(pin);
                }}
                aria-label={pin.label}
                className="group relative flex flex-col items-center cursor-pointer focus-visible:outline-none"
              >
                {isRescueTarget && (
                  <span className="absolute -inset-2 rounded-full border-2 border-red-500 animate-ping pointer-events-none" />
                )}

                <span
                  className={`relative flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 transition-transform group-hover:scale-110 ${
                    isRescueTarget
                      ? 'bg-red-700/90 border-red-300 text-white shadow-[0_0_24px_rgba(239,68,68,0.95)] animate-pulse'
                      : pin.isLockedBuilding
                        ? 'bg-red-950/90 border-red-500/85 text-red-300 shadow-[0_0_16px_rgba(239,68,68,0.5)]'
                        : isCurrentPin
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_18px_rgba(245,158,11,0.65)]'
                          : 'bg-zinc-950/90 border-zinc-200/85 text-zinc-100 shadow-[0_0_14px_rgba(255,255,255,0.28)]'
                  }`}
                >
                  {pin.isLockedBuilding ? (
                    <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  ) : isCurrentPin ? (
                    <Navigation className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  )}
                </span>

                <span
                  className={`mt-0.5 px-1.5 py-0.5 border text-[9px] sm:text-[11px] font-mono-tech font-semibold whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.85)] ${
                    isRescueTarget
                      ? 'bg-red-950/95 border-red-400 text-red-100'
                      : 'bg-zinc-950/92 border-zinc-700/90 text-zinc-100'
                  }`}
                >
                  {isRescueTarget
                    ? `KURTAR (${state.activeRescue!.secondsLeft}s) · ${pin.label}`
                    : pin.label}
                </span>

                {membersHere.length > 0 && (
                  <div className="mt-0.5 flex items-center gap-0.5">
                    {membersHere.map((m) => (
                      <span
                        key={m.id}
                        title={`GPS: ${m.name}`}
                        className="px-1 bg-emerald-950/95 border border-emerald-500/80 text-[8px] sm:text-[9px] font-mono-tech text-emerald-300 whitespace-nowrap"
                      >
                        {m.name.slice(0, 3).toUpperCase()}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
