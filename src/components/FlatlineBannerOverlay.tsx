import React from 'react';
import { Radio } from 'lucide-react';
import type { FlatlineDeathEvent } from '../types/game';
import { AssetVisual } from './AssetVisual';

interface FlatlineBannerOverlayProps {
  event: FlatlineDeathEvent;
}

export const FlatlineBannerOverlay: React.FC<FlatlineBannerOverlayProps> = ({
  event,
}) => {
  const isZero = event.currentBpm <= 0;

  return (
    <div
      role="alert"
      data-testid="flatline-death-overlay"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] w-[92%] max-w-xl bg-red-950/95 border-2 border-red-500 shadow-[0_0_45px_rgba(220,38,38,0.65)] p-3 animate-screen-shake"
    >
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 shrink-0 border border-red-400 bg-black overflow-hidden">
          <AssetVisual
            src={event.portrait}
            alt={event.memberName}
            variant="portrait"
            initials={event.memberName.slice(0, 2).toUpperCase()}
            className={`w-full h-full object-cover ${isZero ? 'grayscale contrast-150 opacity-50' : ''}`}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px] sm:text-xs">
            <span className="flex items-center gap-1.5 text-red-200 font-bold tracking-wider">
              <Radio className="w-3.5 h-3.5 text-red-400" />
              {event.memberName.toUpperCase()} · {event.reason}
            </span>
            <span
              data-testid="flatline-live-bpm"
              className="px-1.5 py-0.5 bg-black border border-red-500 text-red-300 font-bold"
            >
              {event.currentBpm} BPM
            </span>
          </div>

          <p className="text-xs sm:text-sm text-red-100 font-medium mt-1 leading-snug">
            <span className="char-glitch">&quot;{event.lastWords}&quot;</span>
          </p>

          <div className="mt-1.5 h-3 w-full bg-black/80 border border-red-800/80 overflow-hidden flex items-center px-1">
            {isZero ? (
              <div className="w-full h-0.5 bg-red-500 shadow-[0_0_8px_#ef4444]" />
            ) : (
              <svg viewBox="0 0 240 16" preserveAspectRatio="none" className="w-full h-full animate-ecg-fast">
                <polyline
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="1.8"
                  points="0,8 28,8 34,2 40,14 46,5 52,8 90,8 120,8 126,3 132,13 138,6 144,8 240,8"
                />
              </svg>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
