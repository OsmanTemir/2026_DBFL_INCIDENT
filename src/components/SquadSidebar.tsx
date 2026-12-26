import React from 'react';
import type {
  FlatlineDeathEvent,
  SquadMemberId,
  SquadMemberState,
} from '../types/game';
import { AssetVisual } from './AssetVisual';

interface SquadSidebarProps {
  squad: Record<SquadMemberId, SquadMemberState>;
  stressHigh?: boolean;
  afsinProximity?: boolean;
  flatlineEvent?: FlatlineDeathEvent | null;
}

const SQUAD_ORDER: SquadMemberId[] = ['osman', 'kerem', 'ebubekir', 'sefa'];

export const SquadSidebar: React.FC<SquadSidebarProps> = ({
  squad,
  stressHigh = false,
  afsinProximity = false,
  flatlineEvent = null,
}) => {
  return (
    <aside
      aria-label="Ekip durumu"
      className="w-[172px] sm:w-[190px] shrink-0 h-full overflow-hidden bg-zinc-950 border-r border-zinc-800/90 p-1.5 flex flex-col gap-1.5 z-20"
    >
      <div className="flex items-center justify-between px-1 font-mono-tech text-[9px] text-zinc-400 tracking-wider shrink-0">
        <span>EKİP TELEMETRİ</span>
        <span className={afsinProximity ? 'text-red-400 font-bold' : 'text-emerald-400'}>
          {afsinProximity ? 'PARAZİT' : 'AKTİF'}
        </span>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-1.5">
        {SQUAD_ORDER.map((id) => {
          const member = squad[id];
          const isDyingLive = flatlineEvent?.memberId === id;
          const displayedBpm = isDyingLive
            ? flatlineEvent!.currentBpm
            : member.alive
              ? member.bpm
              : 0;
          const isLost = !member.alive || (isDyingLive && displayedBpm === 0);
          const isGlitchedMimic = Boolean(member.isMimicRevealed);
          const isMemberPanic =
            isDyingLive || (!isLost && (displayedBpm >= 135 || stressHigh));

          return (
            <div
              key={member.id}
              data-testid={`squad-card-${member.id}`}
              className={`flex-1 min-h-0 flex items-center gap-2 border px-1.5 py-1 transition-colors overflow-hidden ${
                isLost || isGlitchedMimic
                  ? 'bg-red-950/85 border-red-700/90'
                  : isDyingLive
                    ? 'bg-red-950/75 border-red-500 animate-screen-shake'
                    : isMemberPanic
                      ? 'bg-red-950/35 border-red-800/70'
                      : 'bg-zinc-900/75 border-zinc-800/90'
              }`}
            >
              {/* Mini portrait */}
              <div
                className={`relative w-8 h-8 sm:w-9 sm:h-9 shrink-0 border overflow-hidden bg-black ${
                  isLost || isGlitchedMimic || isDyingLive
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
                  } ${isGlitchedMimic || isDyingLive ? 'animate-screen-shake' : ''}`}
                />
              </div>

              {/* Member name, ECG pulse & GPS */}
              <div className="flex-1 min-w-0 flex flex-col justify-center">
                <div className="flex items-center justify-between gap-1 leading-none">
                  <span
                    className={`font-display text-xs sm:text-sm font-bold tracking-wide truncate ${
                      isLost || isGlitchedMimic || isDyingLive
                        ? 'text-red-200'
                        : 'text-zinc-100'
                    }`}
                  >
                    {member.name}
                  </span>
                  <span
                    data-testid={`squad-bpm-${member.id}`}
                    className={`font-mono-tech text-[9px] sm:text-[10px] shrink-0 ${
                      isLost || isDyingLive
                        ? 'text-red-400 font-bold'
                        : isMemberPanic
                          ? 'text-red-400 font-bold'
                          : 'text-emerald-400'
                    }`}
                  >
                    {displayedBpm} BPM
                  </span>
                </div>

                {/* Live ECG Line */}
                <div className="w-full h-2.5 overflow-hidden my-0.5">
                  {isLost ? (
                    <svg viewBox="0 0 120 14" className="w-full h-full">
                      <line
                        x1="0"
                        y1="7"
                        x2="120"
                        y2="7"
                        stroke="#ef4444"
                        strokeWidth="1.6"
                      />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 240 16"
                      preserveAspectRatio="none"
                      className={`w-[200%] h-full ${
                        isMemberPanic ? 'animate-ecg-fast' : 'animate-ecg'
                      }`}
                    >
                      <polyline
                        fill="none"
                        stroke={
                          isGlitchedMimic || isMemberPanic
                            ? '#ef4444'
                            : afsinProximity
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
                <div className="font-mono-tech text-[9px] truncate leading-tight">
                  {isLost ? (
                    <span className="text-red-300 font-bold tracking-wider">
                      [SİNYAL KESİLDİ]
                    </span>
                  ) : isDyingLive ? (
                    <span className="text-red-300 font-bold tracking-wider">
                      [NABIZ DÜŞÜYOR!]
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
          );
        })}
      </div>
    </aside>
  );
};
