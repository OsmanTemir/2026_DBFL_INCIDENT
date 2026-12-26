import React, { useEffect } from 'react';
import { Home, RotateCcw, Star } from 'lucide-react';
import { ENDINGS } from '../data/storyData';
import type { EndingId, MetaState, SaveState, SquadMemberId } from '../types/game';
import { formatGameClock } from '../game/engine';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface EndingScreenProps {
  endingId: EndingId;
  finalState: SaveState;
  meta: MetaState;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  endingId,
  finalState,
  meta,
  onPlayAgain,
  onMainMenu,
}) => {
  const def = ENDINGS[endingId];
  const aliveCount = (['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).filter(
    (id) => finalState.squad[id].alive
  ).length;

  useEffect(() => {
    if (endingId === 'pacifist' || endingId === 'sole_survivor') {
      audioEngine.playMorningBell();
    } else if (endingId === 'betrayal') {
      audioEngine.playStaticGlitch();
    } else if (endingId === 'signal_lost') {
      audioEngine.playJumpscare();
    } else if (endingId === 'timeline_reset') {
      audioEngine.playFlashBurst();
    }
  }, [endingId]);

  const accentStyles: Record<typeof def.accent, string> = {
    gold: 'border-amber-400/80 text-amber-300',
    slate: 'border-zinc-500/80 text-zinc-200',
    crimson: 'border-red-600/85 text-red-400',
    blood: 'border-red-700/90 text-red-400',
    cyan: 'border-cyan-400/80 text-cyan-300',
  };

  return (
    <main
      className={`relative w-screen h-[100dvh] overflow-hidden flex items-center justify-center p-5 ${
        endingId === 'sole_survivor' ? 'bg-zinc-950 grayscale' : 'bg-black'
      }`}
    >
      <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-65" />

      {/* Subtle thematic background visual */}
      {endingId === 'betrayal' && (
        <div className="absolute right-8 bottom-0 h-[72vh] opacity-30 pointer-events-none">
          <AssetVisual
            src="/afsin_yakin.png"
            alt="Afşin"
            variant="afsin_yakin"
            className="h-full w-auto"
          />
        </div>
      )}

      <div
        className={`relative z-10 w-full max-w-3xl bg-zinc-950/95 border p-5 sm:p-7 shadow-[0_24px_80px_rgba(0,0,0,0.95)] ${
          accentStyles[def.accent].split(' ')[0]
        }`}
      >
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <p
              className={`font-mono-tech text-xs font-bold tracking-widest mb-1 ${
                accentStyles[def.accent].split(' ')[1]
              }`}
            >
              {def.number} · {def.badgeText}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-zinc-100 leading-none">
              {def.title}
            </h1>
            <p className="font-mono-tech text-xs text-zinc-400 mt-1.5">
              {def.subtitle}
            </p>
          </div>

          {endingId === 'pacifist' && (
            <div className="w-12 h-12 border border-amber-400/70 bg-amber-400/15 flex items-center justify-center shrink-0">
              <Star className="w-7 h-7 text-amber-400 fill-amber-400" />
            </div>
          )}
        </div>

        {/* Signal Lost 4-red-card banner */}
        {endingId === 'signal_lost' && (
          <div className="grid grid-cols-4 gap-2 mb-3">
            {(['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).map(
              (id) => (
                <div
                  key={id}
                  className="bg-red-950/80 border border-red-700/80 px-2 py-1.5 text-center"
                >
                  <div className="font-display text-xs font-bold text-red-100">
                    {finalState.squad[id].name.toUpperCase()}
                  </div>
                  <div className="font-mono-tech text-[9px] text-red-300">
                    [SİNYAL KESİLDİ]
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* Narrative epilogue */}
        <div className="space-y-1.5 my-4 border-y border-zinc-800/90 py-3.5 text-xs sm:text-sm text-zinc-200 leading-relaxed">
          {def.epilogueLines.map((line, i) => (
            <p
              key={i}
              className={
                endingId === 'betrayal' && i === 1
                  ? 'text-red-300 font-mono-tech font-semibold'
                  : endingId === 'signal_lost' && i === 3
                    ? 'text-red-400 font-display text-lg font-bold tracking-wider'
                    : ''
              }
            >
              {line}
            </p>
          ))}
        </div>

        {/* Compact Run Metrics */}
        <div className="grid grid-cols-4 gap-2 mb-5 font-mono-tech text-center">
          <div className="bg-zinc-900/90 border border-zinc-800 py-2">
            <div className="text-[10px] text-zinc-500">SAAT</div>
            <div className="text-sm font-bold text-zinc-100">
              {endingId === 'pacifist' || endingId === 'sole_survivor'
                ? '06:00'
                : endingId === 'betrayal'
                  ? '05:55'
                  : formatGameClock(finalState.minutesSinceMidnight)}
            </div>
          </div>
          <div className="bg-zinc-900/90 border border-zinc-800 py-2">
            <div className="text-[10px] text-zinc-500">KARA KUTU</div>
            <div className="text-sm font-bold text-amber-300">
              {finalState.blackBoxes.length}/3
            </div>
          </div>
          <div className="bg-zinc-900/90 border border-zinc-800 py-2">
            <div className="text-[10px] text-zinc-500">SAĞ EKİP</div>
            <div className="text-sm font-bold text-zinc-100">
              {endingId === 'signal_lost' ? '0/4' : `${aliveCount}/4`}
            </div>
          </div>
          <div className="bg-zinc-900/90 border border-zinc-800 py-2">
            <div className="text-[10px] text-zinc-500">ARŞİV</div>
            <div className="text-sm font-bold text-zinc-100">
              {meta.unlockedEndings.length}/5
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onMainMenu();
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-display text-base font-semibold tracking-wider cursor-pointer"
          >
            <Home className="w-4 h-4" />
            ANA MENÜ
          </button>

          <button
            type="button"
            data-start="true"
            onClick={() => {
              audioEngine.playRadioOpen();
              onPlayAgain();
            }}
            className="flex items-center gap-1.5 px-5 py-2.5 bg-red-700 hover:bg-red-600 border border-red-500 text-zinc-50 font-display text-base font-bold tracking-wider cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            YENİ KEŞİF
          </button>
        </div>
      </div>
    </main>
  );
};
