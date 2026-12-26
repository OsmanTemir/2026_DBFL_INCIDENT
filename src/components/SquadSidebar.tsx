import React, { useState } from 'react';
import { Crosshair, Radio } from 'lucide-react';
import type {
  ConfrontationTargetId,
  FlatlineDeathEvent,
  SaveState,
  SquadMemberId,
} from '../types/game';
import { canConfrontMember, getEcgDistanceBlurPx } from '../game/engine';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface SquadSidebarProps {
  state: SaveState;
  stressHigh?: boolean;
  afsinProximity?: boolean;
  flatlineEvent?: FlatlineDeathEvent | null;
  isOverlayBlocked?: boolean;
  pingCooldownSec?: number;
  onPingMember?: (memberId: ConfrontationTargetId) => void;
  onConfrontMember?: (memberId: ConfrontationTargetId) => void;
}

const SQUAD_ORDER: SquadMemberId[] = ['osman', 'kerem', 'ebubekir', 'sefa'];

export const SquadSidebar: React.FC<SquadSidebarProps> = ({
  state,
  stressHigh = false,
  afsinProximity = false,
  flatlineEvent = null,
  isOverlayBlocked = false,
  pingCooldownSec = 0,
  onPingMember,
  onConfrontMember,
}) => {
  const [expandedId, setExpandedId] = useState<ConfrontationTargetId | null>(null);
  const { squad } = state;

  return (
    <aside
      aria-label="Ekip durumu"
      className="w-[178px] sm:w-[196px] shrink-0 h-full overflow-hidden bg-zinc-950 border-r border-zinc-800/90 p-1.5 flex flex-col gap-1 z-20"
    >
      <div className="flex items-center justify-between px-1 font-mono-tech text-[9px] text-zinc-400 tracking-wider shrink-0">
        <span>EKİP TELEMETRİ</span>
        <span className={afsinProximity ? 'text-red-400 font-bold' : 'text-emerald-400'}>
          {afsinProximity ? 'PARAZİT' : 'AKTİF'}
        </span>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-1">
        {SQUAD_ORDER.map((id) => {
          const member = squad[id];
          const isCompanion = id !== 'osman';
          const isExpanded = isCompanion && expandedId === id;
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

          // Mesafe Bulanıklığı: aynı odada 0px (net), uzaklaştıkça 1.25px..2.1px
          const blurPx = getEcgDistanceBlurPx(state, id);
          const isBlurred = blurPx > 0 && !isLost;

          const canConfront =
            isCompanion && canConfrontMember(state, id, isOverlayBlocked);
          const pingDisabled = pingCooldownSec > 0 || isOverlayBlocked;

          return (
            <div
              key={member.id}
              data-testid={`squad-card-${member.id}`}
              data-ecg-blur={blurPx}
              className={`flex flex-col justify-center border px-1.5 py-1 transition-colors overflow-hidden ${
                isExpanded ? 'flex-[1.35]' : 'flex-1'
              } min-h-0 ${
                isLost || isGlitchedMimic
                  ? 'bg-red-950/85 border-red-700/90'
                  : isDyingLive
                    ? 'bg-red-950/75 border-red-500 animate-screen-shake'
                    : isExpanded
                      ? 'bg-zinc-900 border-amber-500/75'
                      : isMemberPanic
                        ? 'bg-red-950/35 border-red-800/70'
                        : 'bg-zinc-900/75 border-zinc-800/90'
              }`}
            >
              {/* Main clickable header row */}
              {isCompanion ? (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-label={`${member.name} ekip kartı menüsü`}
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playClick();
                    setExpandedId((prev) =>
                      prev === id ? null : (id as ConfrontationTargetId)
                    );
                  }}
                  className="w-full flex items-center gap-1.5 text-left cursor-pointer focus-visible:outline-none"
                >
                  {/* Mini portrait */}
                  <div
                    className={`relative w-7 h-7 sm:w-8 sm:h-8 shrink-0 border overflow-hidden bg-black ${
                      isLost || isGlitchedMimic || isDyingLive
                        ? 'border-red-500/80'
                        : isExpanded
                          ? 'border-amber-400'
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

                  {/* Member name, ECG pulse (with distance blur) & GPS */}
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
                        style={
                          isBlurred
                            ? { filter: `blur(${Math.min(1.6, blurPx * 0.72)}px)` }
                            : undefined
                        }
                        className={`font-mono-tech text-[9px] sm:text-[10px] shrink-0 ${
                          isBlurred ? 'animate-ecg-static' : ''
                        } ${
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

                    {/* Live ECG Line with distance blur */}
                    <div
                      data-testid={`squad-ecg-${member.id}`}
                      style={isBlurred ? { filter: `blur(${blurPx}px)` } : undefined}
                      className={`w-full h-2.5 overflow-hidden my-0.5 ${
                        isBlurred ? 'animate-ecg-static' : ''
                      }`}
                    >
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
                    <div className="font-mono-tech text-[8.5px] sm:text-[9px] truncate leading-tight flex items-center justify-between gap-1">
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
                        <span className="text-zinc-400 truncate">{member.locationLabel}</span>
                      )}
                    </div>
                  </div>
                </button>
              ) : (
                <div className="w-full flex items-center gap-1.5">
                  <div
                    className={`relative w-7 h-7 sm:w-8 sm:h-8 shrink-0 border overflow-hidden bg-black ${
                      isLost || isDyingLive ? 'border-red-500/80' : 'border-zinc-700'
                    }`}
                  >
                    <AssetVisual
                      src={member.portrait}
                      alt={member.name}
                      variant="portrait"
                      initials="OS"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <div className="flex items-center justify-between gap-1 leading-none">
                      <span className="font-display text-xs sm:text-sm font-bold tracking-wide truncate text-zinc-100">
                        {member.name}
                      </span>
                      <span
                        data-testid={`squad-bpm-${member.id}`}
                        className={`font-mono-tech text-[9px] sm:text-[10px] shrink-0 ${
                          isMemberPanic ? 'text-red-400 font-bold' : 'text-emerald-400'
                        }`}
                      >
                        {displayedBpm} BPM
                      </span>
                    </div>
                    <div className="w-full h-2.5 overflow-hidden my-0.5">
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
                            isMemberPanic
                              ? '#ef4444'
                              : afsinProximity
                                ? '#f59e0b'
                                : '#34d399'
                          }
                          strokeWidth="1.6"
                          points="0,8 26,8 32,8 37,2 43,14 49,4 54,8 85,8 118,8 124,8 129,2 135,14 141,4 146,8 178,8 210,8 240,8"
                        />
                      </svg>
                    </div>
                    <div className="font-mono-tech text-[8.5px] sm:text-[9px] truncate leading-tight text-zinc-400">
                      {member.locationLabel}
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Expandable Action Row ([PING] & [YÜZLEŞ]) */}
              {isExpanded && (
                <div
                  data-testid={`squad-actions-${member.id}`}
                  className="mt-1 pt-1 border-t border-zinc-800/90 grid grid-cols-2 gap-1"
                >
                  <button
                    type="button"
                    data-testid={`squad-ping-${member.id}`}
                    disabled={pingDisabled}
                    onClick={() => {
                      if (pingDisabled) return;
                      onPingMember?.(id as ConfrontationTargetId);
                      setExpandedId(null);
                    }}
                    className="px-1 py-0.5 bg-zinc-950 hover:bg-emerald-950/80 disabled:opacity-45 border border-emerald-500/60 text-emerald-200 font-mono-tech text-[8.5px] font-bold flex items-center justify-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Radio className="w-2.5 h-2.5 shrink-0" />
                    <span>{pingCooldownSec > 0 ? `${pingCooldownSec}s` : 'PING'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid={`squad-confront-${member.id}`}
                    disabled={!canConfront}
                    title={
                      !member.alive
                        ? 'Sinyal kesildi'
                        : state.ammo <= 0
                          ? 'Mermi tükendi'
                          : !canConfront
                            ? 'Yüzleşmek için aynı odada olmalısın'
                            : 'Klon Yüzleşmesini başlat'
                    }
                    onClick={() => {
                      if (!canConfront) return;
                      onConfrontMember?.(id as ConfrontationTargetId);
                      setExpandedId(null);
                    }}
                    className="px-1 py-0.5 bg-red-950/90 hover:bg-red-800 disabled:bg-zinc-950 disabled:border-zinc-800 disabled:text-zinc-500 border border-red-500/80 text-red-100 font-mono-tech text-[8.5px] font-bold flex items-center justify-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Crosshair className="w-2.5 h-2.5 shrink-0" />
                    <span>YÜZLEŞ</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};

