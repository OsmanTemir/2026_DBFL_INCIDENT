import React, { useEffect } from 'react';
import { Archive, Play, RotateCcw } from 'lucide-react';
import type { MetaState } from '../types/game';
import { ENDING_ORDER } from '../data/storyData';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface MainMenuProps {
  meta: MetaState;
  hasExistingSave: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenArchive: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  meta,
  hasExistingSave,
  onNewGame,
  onContinue,
  onOpenArchive,
}) => {
  const unlockedCount = meta.unlockedEndings.length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        audioEngine.unlock();
        if (hasExistingSave) {
          onContinue();
        } else {
          onNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasExistingSave, onContinue, onNewGame]);

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-black">
      {/* Full-bleed VHS key-art backdrop */}
      <AssetVisual
        src="/ekip_intro.jpg"
        alt="2026 DBFL Ekip Kaydı"
        variant="scene"
        className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
      />

      {/* Measured contrast scrim on left third so typography is effortless to read */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/92 via-black/72 to-black/25 pointer-events-none" />
      <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-65" />
      <div className="absolute inset-0 vhs-vignette pointer-events-none" />
      <div className="absolute inset-x-0 h-14 bg-white/5 animate-vhs-bar pointer-events-none" />

      {/* Top VHS camera overlay metadata (clean unboxed monospace text, zero pills) */}
      <div className="absolute top-4 left-5 right-5 flex items-center justify-between font-mono-tech text-[11px] sm:text-xs text-zinc-400 tracking-wider z-10 pointer-events-none">
        <div className="flex items-center gap-3">
          <span className="text-red-500 font-semibold">REC</span>
          <span>26.12.2026</span>
          <span aria-hidden="true">·</span>
          <span>00:00:00</span>
        </div>
        <div className="flex items-center gap-3">
          <span>DBFL KAMPÜS ARŞİVİ</span>
          <span aria-hidden="true">·</span>
          <span>KASET #04</span>
        </div>
      </div>

      {/* Left-aligned title lockup & primary menu actions */}
      <div className="relative z-10 h-full flex flex-col justify-center px-6 sm:px-12 max-w-xl">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 border border-zinc-700/90 bg-zinc-950 shadow-[0_8px_24px_rgba(0,0,0,0.85)] overflow-hidden">
            <AssetVisual
              src="/ikon_2026_dbfl.jpg"
              alt="2026 DBFL Logosu"
              variant="logo"
              className="w-full h-full object-cover"
            />
          </div>

          <div>
            <p className="font-mono-tech text-xs text-zinc-400 tracking-widest mb-1">
              DEVLET BAHÇELİ FEN LİSESİ · GECE KAYDI
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-zinc-100 leading-none text-balance">
              2026 DBFL INCIDENT
            </h1>
          </div>
        </div>

        {/* 5-Star Ending Archive Progress */}
        <div className="flex items-center gap-3 mb-6 text-xs sm:text-sm text-zinc-300 font-mono-tech">
          <div className="flex items-center gap-1.5" aria-label={`Açılan sonlar: ${unlockedCount}/5`}>
            {ENDING_ORDER.map((endingId) => {
              const unlocked = meta.unlockedEndings.includes(endingId);
              const isGold = endingId === 'pacifist' && unlocked;
              return (
                <svg
                  key={endingId}
                  viewBox="0 0 24 24"
                  className={`w-4 h-4 ${
                    isGold
                      ? 'text-amber-400 fill-amber-400'
                      : unlocked
                        ? 'text-zinc-100 fill-zinc-100'
                        : 'text-zinc-600 fill-transparent'
                  }`}
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              );
            })}
          </div>
          <span className="text-zinc-400">
            SON ARŞİVİ: <strong className="text-zinc-100">{unlockedCount}/5</strong>
          </span>
          {meta.completedRuns > 0 && (
            <>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="text-amber-400/90">ZAMAN DÖNGÜSÜ AÇIK</span>
            </>
          )}
        </div>

        {/* Menu Buttons (<= 3 primary actions) */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          {hasExistingSave && (
            <button
              type="button"
              data-start="true"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playRadioOpen();
                onContinue();
              }}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600 text-zinc-50 font-display text-lg font-semibold tracking-wider border border-red-500/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              DEVAM ET
            </button>
          )}

          <button
            type="button"
            data-start={hasExistingSave ? undefined : 'true'}
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playRadioOpen();
              onNewGame();
            }}
            className={`flex items-center justify-center gap-2 px-5 py-2.5 font-display text-lg font-semibold tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hasExistingSave
                ? 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-100 border-zinc-700'
                : 'bg-red-700 hover:bg-red-600 text-zinc-50 border-red-500/80'
            }`}
          >
            {hasExistingSave ? (
              <RotateCcw className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            YENİ KEŞİF
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playClick();
              onOpenArchive();
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-950/90 hover:bg-zinc-900 text-zinc-200 font-display text-lg font-medium tracking-wider border border-zinc-700/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Archive className="w-4 h-4 text-zinc-400" />
            ARŞİV (SONLAR)
          </button>
        </div>
      </div>

      {/* Bottom flat borderless control hint */}
      <div className="absolute bottom-3.5 left-6 right-6 z-10 flex items-center justify-between text-[11px] font-mono-tech text-zinc-500 pointer-events-none">
        <span>Feneri gezdirerek nesneleri aydınlat · Fener kapalıyken etkileşim olmaz</span>
        <span>Enter: Başla</span>
      </div>
    </main>
  );
};
