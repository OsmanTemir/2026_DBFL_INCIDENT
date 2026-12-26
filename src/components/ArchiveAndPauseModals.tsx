import React from 'react';
import { Home, Lock, Play, RotateCcw, Star, X } from 'lucide-react';
import { ENDING_ORDER, ENDINGS } from '../data/storyData';
import type { MetaState } from '../types/game';
import { audioEngine } from '../utils/audioEngine';

interface ArchiveModalProps {
  meta: MetaState;
  onClose: () => void;
}

export const ArchiveModal: React.FC<ArchiveModalProps> = ({ meta, onClose }) => {
  return (
    <div
      role="dialog"
      aria-label="Sonlar Arşivi"
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl max-h-[88dvh] flex flex-col bg-zinc-950 border border-zinc-700 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.95)]">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800 shrink-0">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-100 tracking-wide">
              ARŞİV · 2026 DBFL SONLARI
            </h2>
            <p className="font-mono-tech text-xs text-zinc-400">
              AÇILAN SONLAR: {meta.unlockedEndings.length}/5 · TAMAMLANAN KOŞU:{' '}
              {meta.completedRuns}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onClose();
            }}
            aria-label="Arşivi kapat"
            className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 overflow-y-auto pr-1">
          {ENDING_ORDER.map((id) => {
            const def = ENDINGS[id];
            const unlocked = meta.unlockedEndings.includes(id);

            return (
              <div
                key={id}
                className={`border px-3.5 py-2.5 flex items-start justify-between gap-3 ${
                  unlocked
                    ? 'bg-zinc-900/90 border-zinc-700'
                    : 'bg-zinc-950 border-zinc-800/80 opacity-75'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono-tech text-[11px] mb-0.5">
                    <span className="text-zinc-500">{def.number}</span>
                    <span aria-hidden="true" className="text-zinc-700">
                      ·
                    </span>
                    <span
                      className={
                        unlocked ? 'text-amber-400 font-semibold' : 'text-zinc-500'
                      }
                    >
                      {unlocked ? def.badgeText : 'KİLİTLİ'}
                    </span>
                  </div>
                  <div className="font-display text-lg font-bold text-zinc-100 leading-snug">
                    {unlocked ? def.title : '??? — Bilinmeyen Son'}
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                    {unlocked ? def.summary : def.unlockHint}
                  </p>
                </div>

                <div className="shrink-0 mt-1">
                  {unlocked ? (
                    <Star
                      className={`w-5 h-5 ${
                        id === 'pacifist'
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-zinc-200 fill-zinc-200'
                      }`}
                    />
                  ) : (
                    <Lock className="w-4 h-4 text-zinc-600" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onMainMenu,
}) => {
  return (
    <div
      role="dialog"
      aria-label="Oyun duraklatıldı"
      className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-zinc-950 border border-zinc-700 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.95)]">
        <p className="font-mono-tech text-xs text-amber-400 tracking-widest mb-1">
          KAYIT DURAKLATILDI
        </p>
        <h2 className="font-display text-3xl font-bold text-zinc-100 mb-4">
          2026 DBFL INCIDENT
        </h2>
        <p className="text-xs text-zinc-400 mb-4">
          İlerlemen her hamlede otomatik olarak kaydedilir.
        </p>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onResume();
            }}
            className="flex items-center justify-center gap-2 py-2.5 bg-red-700 hover:bg-red-600 border border-red-500 text-zinc-50 font-display text-lg font-bold tracking-wider cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            DEVAM ET
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onRestart();
            }}
            className="flex items-center justify-center gap-2 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-display text-base font-semibold tracking-wider cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            YENİDEN BAŞLA
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onMainMenu();
            }}
            className="flex items-center justify-center gap-2 py-2.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-zinc-300 font-display text-base font-medium tracking-wider cursor-pointer"
          >
            <Home className="w-4 h-4" />
            ANA MENÜ
          </button>
        </div>
      </div>
    </div>
  );
};
