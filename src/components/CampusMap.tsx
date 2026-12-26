import React from 'react';
import { Lock, MapPin, Navigation } from 'lucide-react';
import { MAP_PINS } from '../data/storyData';
import type { MapPinDefinition, SaveState, SquadMemberId } from '../types/game';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface CampusMapProps {
  state: SaveState;
  onSelectPin: (pin: MapPinDefinition) => void;
}

export const CampusMap: React.FC<CampusMapProps> = ({ state, onSelectPin }) => {
  const squadMembers = (['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).map(
    (id) => state.squad[id]
  );

  return (
    <div
      className="relative w-full h-full bg-zinc-950 overflow-hidden"
      data-testid="campus-map"
    >
      {/* Tactical campus blueprint image */}
      <AssetVisual
        src="/kampus_harita.jpg"
        alt="DBFL Kampüs Taktik Haritası"
        variant="map"
        className="w-full h-full object-cover opacity-90"
      />

      <div className="absolute inset-0 bg-black/28 pointer-events-none" />
      <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-45" />

      {/* Tactical map title watermark (top-right under top bar) */}
      <div className="absolute top-13 right-4 z-10 text-right pointer-events-none">
        <p className="font-mono-tech text-[10px] sm:text-xs text-amber-400/90 tracking-widest">
          GPS TAKTİK HARİTA · 26.12.2026
        </p>
        <p className="font-display text-lg sm:text-xl font-bold text-zinc-100 tracking-wide">
          BİR KONUM SEÇİN
        </p>
      </div>

      {/* Interactive Glowing Campus Pins */}
      {MAP_PINS.map((pin) => {
        const membersHere = squadMembers.filter(
          (m) => m.alive && m.locationPin === pin.id
        );
        const isCurrentPin = state.squad.osman.locationPin === pin.id;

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
              {/* Glowing beacon ring */}
              <span
                className={`relative flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 transition-transform group-hover:scale-110 ${
                  pin.isLockedBuilding
                    ? 'bg-red-950/85 border-red-500/80 text-red-300 shadow-[0_0_16px_rgba(239,68,68,0.45)]'
                    : isCurrentPin
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.65)]'
                      : 'bg-zinc-950/85 border-zinc-300/80 text-zinc-100 shadow-[0_0_16px_rgba(255,255,255,0.28)]'
                }`}
              >
                {pin.isLockedBuilding ? (
                  <Lock className="w-4 h-4" />
                ) : isCurrentPin ? (
                  <Navigation className="w-4 h-4 fill-current" />
                ) : (
                  <MapPin className="w-4 h-4" />
                )}
              </span>

              {/* Location label */}
              <span className="mt-1 px-2 py-0.5 bg-zinc-950/92 border border-zinc-700/90 text-[10px] sm:text-xs font-mono-tech font-semibold text-zinc-100 whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
                {pin.label}
              </span>

              {/* Live Squad GPS Dots */}
              {membersHere.length > 0 && (
                <div className="mt-1 flex items-center gap-1">
                  {membersHere.map((m) => (
                    <span
                      key={m.id}
                      title={`GPS: ${m.name}`}
                      className="px-1.5 py-0.2 bg-emerald-950/95 border border-emerald-500/80 text-[9px] font-mono-tech text-emerald-300 whitespace-nowrap"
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
  );
};
