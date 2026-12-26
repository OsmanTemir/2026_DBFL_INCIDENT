import React from 'react';
import {
  Battery,
  BatteryLow,
  Box,
  Clock,
  Flashlight,
  FlashlightOff,
  Gamepad2,
  Hand,
  KeyRound,
  Map as MapIcon,
  Pause,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { FlashlightControlMode, SaveState } from '../types/game';
import { formatGameClock } from '../game/engine';
import { audioEngine } from '../utils/audioEngine';

interface TopStatusBarProps {
  state: SaveState;
  muted: boolean;
  onToggleMap: () => void;
  onToggleControlMode: (mode: FlashlightControlMode) => void;
  onToggleFlashlight: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const TopStatusBar: React.FC<TopStatusBarProps> = ({
  state,
  muted,
  onToggleMap,
  onToggleControlMode,
  onToggleFlashlight,
  onToggleMute,
  onPause,
}) => {
  const batteryRounded = Math.max(0, Math.round(state.battery));
  const isLowBattery = batteryRounded <= 20;
  const hasKey = state.inventory.includes('nobetci_anahtari');
  const hasFuse = state.inventory.includes('projektor_sigortasi');

  return (
    <header
      aria-label="Oyun durum çubuğu"
      className="fixed top-0 inset-x-0 z-30 h-11 px-2.5 sm:px-4 bg-zinc-950/88 border-b border-zinc-800/90 flex items-center justify-between gap-2 pointer-events-auto"
    >
      {/* Left telemetry readout (clean unboxed monospace metrics) */}
      <div className="flex items-center gap-2.5 sm:gap-4 font-mono-tech text-[11px] sm:text-xs min-w-0">
        <div className="flex items-center gap-1.5 text-zinc-100 whitespace-nowrap shrink-0">
          <Clock className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
          <span className="font-semibold tracking-wider" data-testid="hud-clock">
            {formatGameClock(state.minutesSinceMidnight)}
          </span>
        </div>

        <span className="text-zinc-600 hidden sm:inline" aria-hidden="true">
          ·
        </span>

        <div className="hidden md:flex items-center gap-1 text-zinc-400 whitespace-nowrap shrink-0">
          <span>BÖLÜM {state.chapter}</span>
        </div>

        <span className="text-zinc-600" aria-hidden="true">
          ·
        </span>

        <div
          className="flex items-center gap-1 text-zinc-200 whitespace-nowrap shrink-0"
          title="Bulunan Kara Kutular"
          data-testid="hud-blackboxes"
        >
          <Box className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span>{state.blackBoxes.length}/3</span>
        </div>

        <span className="text-zinc-600" aria-hidden="true">
          ·
        </span>

        <div
          className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            isLowBattery ? 'text-red-400' : 'text-zinc-200'
          }`}
          data-testid="hud-battery"
        >
          {isLowBattery ? (
            <BatteryLow className="w-4 h-4 text-red-400" aria-hidden="true" />
          ) : (
            <Battery className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          )}
          <span className="font-semibold">%{batteryRounded}</span>
        </div>

        {/* Inventory active items */}
        {(hasKey || hasFuse) && (
          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-zinc-800 text-amber-300/90 whitespace-nowrap shrink-0">
            {hasKey && (
              <span className="flex items-center gap-1" title="Nöbetçi Anahtarı">
                <KeyRound className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Anahtar</span>
              </span>
            )}
            {hasFuse && (
              <span className="flex items-center gap-1" title="Projektör Sigortası">
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Sigorta</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right interactive HUD controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            audioEngine.playClick();
            onToggleMap();
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono-tech font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            state.currentView === 'map'
              ? 'bg-amber-500/20 border-amber-500/80 text-amber-200'
              : 'bg-zinc-900/90 border-zinc-700 text-zinc-200 hover:border-zinc-500'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>
            {state.currentView === 'map'
              ? state.visitedScenes.length > 0
                ? 'SAHNEYE DÖN'
                : 'KEŞFE BAŞLA'
              : 'HARİTA'}
          </span>
        </button>

        {state.currentView === 'scene' && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                audioEngine.playClick();
                onToggleControlMode(
                  state.controlMode === 'touch' ? 'joystick' : 'touch'
                );
              }}
              aria-label={
                state.controlMode === 'touch'
                  ? 'Joystick moduna geç'
                  : 'Dokunmatik moda geç'
              }
              title={
                state.controlMode === 'touch'
                  ? 'Fener: Dokunmatik Mod'
                  : 'Fener: Joystick Modu'
              }
              className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-mono-tech bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {state.controlMode === 'touch' ? (
                <>
                  <Hand className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="hidden sm:inline">DOKUNMATİK</span>
                </>
              ) : (
                <>
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">JOYSTICK</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                audioEngine.playClick();
                onToggleFlashlight();
              }}
              aria-label={state.flashlightOn ? 'Feneri Kapat' : 'Feneri Aç'}
              className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono-tech font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.flashlightOn
                  ? 'bg-zinc-900/90 border-zinc-600 text-zinc-100 hover:bg-zinc-800'
                  : 'bg-red-950/80 border-red-700 text-red-200 hover:bg-red-900/80'
              }`}
            >
              {state.flashlightOn ? (
                <>
                  <FlashlightOff className="w-3.5 h-3.5 text-amber-300" />
                  <span>FENERİ KAPAT</span>
                </>
              ) : (
                <>
                  <Flashlight className="w-3.5 h-3.5 text-red-300" />
                  <span>FENERİ AÇ</span>
                </>
              )}
            </button>
          </>
        )}

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
          className="p-1.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 transition-colors cursor-pointer"
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 text-red-400" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            audioEngine.playClick();
            onPause();
          }}
          aria-label="Duraklat"
          className="p-1.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 transition-colors cursor-pointer"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
