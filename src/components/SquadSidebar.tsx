import React from 'react';
import type { SquadMemberId, SquadMemberState } from '../types/game';
import { AssetVisual } from './AssetVisual';

interface SquadSidebarProps {
  squad: Record<SquadMemberId, SquadMemberState>;
  stressHigh?: boolean;
}

const SQUAD_ORDER: SquadMemberId[] = ['osman', 'kerem', 'ebubekir', 'sefa'];

export const SquadSidebar: React.FC<SquadSidebarProps> = ({
  squad,
  stressHigh = false,
}) => {
  return (
    <aside
      aria-label="Ekip durumu"
      className="fixed left-2 sm:left-3 top-12 z-20 flex flex-col gap-1 sm:gap-1.5 w-32 sm:w-44 pointer-events-none"
    >
      {SQUAD_ORDER.map((id) => {
        const member = squad[id];
        const isLost = !member.alive;
        const isGlitchedMimic = Boolean(member.isMimicRevealed);

        return (
          <div
            key={member.id}
            data-testid={`squad-card-${member.id}`}
            className={`relative border px-1.5 py-1 sm:px-2 sm:py-1.5 transition-colors ${
              isLost || isGlitchedMimic
                ? 'bg-red-950/85 border-red-700/90'
                : 'bg-zinc-950/82 border-zinc-800/90'
            }`}
          >
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Mini portrait */}
              <div
                className={`relative w-7 h-7 sm:w-9 sm:h-9 shrink-0 border overflow-hidden bg-black ${
                  isLost || isGlitchedMimic
                    ? 'border-red-500/80'
                    : 'border-zinc-700'
                }`}
              >
                <AssetVisual
                  src={isGlitchedMimic ? '/afsin_yakin.png' : member.portrait}
                  alt={member.name}
                  variant={isGlitchedMimic ? 'afsin_yakin' : 'portrait'}
                  initials={member.name.slice(0, 2).toUpperCase()}
                  className={`w-full h-full object-cover ${
                    isLost ? 'grayscale contrast-150 opacity-60' : ''
                  } ${isGlitchedMimic ? 'animate-screen-shake' : ''}`}
                />
              </div>

              {/* Member name, ECG pulse & GPS */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-display text-xs sm:text-sm font-bold tracking-wide truncate ${
                      isLost || isGlitchedMimic ? 'text-red-200' : 'text-zinc-100'
                    }`}
                  >
                    {member.name}
                  </span>
                  <span
                    className={`font-mono-tech text-[9px] sm:text-[10px] shrink-0 ${
                      isLost
                        ? 'text-red-400'
                        : stressHigh
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {isLost ? '0 BPM' : `${member.bpm}`}
                  </span>
                </div>

                {/* Live ECG Line */}
                <div className="w-full h-3 overflow-hidden my-0.5">
                  {isLost ? (
                    <svg viewBox="0 0 120 14" className="w-full h-full">
                      <line
                        x1="0"
                        y1="7"
                        x2="120"
                        y2="7"
                        stroke="#ef4444"
                        strokeWidth="1.5"
                      />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 240 16"
                      preserveAspectRatio="none"
                      className={`w-[200%] h-full ${
                        stressHigh ? 'animate-ecg-fast' : 'animate-ecg'
                      }`}
                    >
                      <polyline
                        fill="none"
                        stroke={
                          isGlitchedMimic
                            ? '#ef4444'
                            : stressHigh
                              ? '#f59e0b'
                              : '#34d399'
                        }
                        strokeWidth="1.6"
                        points="0,8 26,8 32,8 37,2 43,14 49,4 54,8 85,8 118,8 124,8 129,2 135,14 141,4 146,8 178,8 210,8 240,8"
                      />
                    </svg>
                  )}
                </div>

                {/* GPS Location or Signal Lost Stamp */}
                <div className="font-mono-tech text-[9px] sm:text-[10px] truncate">
                  {isLost ? (
                    <span className="text-red-300 font-bold tracking-wider">
                      [SİNYAL KESİLDİ]
                    </span>
                  ) : isGlitchedMimic ? (
                    <span className="text-red-300 font-bold tracking-wider">
                      [KİMLİK HATASI]
                    </span>
                  ) : (
                    <span className="text-zinc-400">{member.locationLabel}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </aside>
  );
};
