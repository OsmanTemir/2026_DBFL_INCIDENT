import React from 'react';
import {
  Activity,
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
  Radio,
  Siren,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { FlashlightControlMode, SaveState } from '../types/game';
import {
  computeEmfLevel,
  formatGameClock,
  getFinalSwitchStatus,
} from '../game/engine';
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
  const { boxCount, fuseCount, rejiCount } = getFinalSwitchStatus(state);
  const osmanBpm = state.squad.osman.bpm;
  const isHighStress = osmanBpm >= 135;
  const emfLevel = computeEmfLevel(state);

  return (
    <header
      aria-label="Oyun durum çubuğu"
      className="h-10 shrink-0 z-30 w-full px-2 sm:px-3 bg-zinc-950 border-b border-zinc-800/90 flex items-center justify-between gap-2 overflow-hidden"
    >
      {/* Left compact telemetry readout (clean unboxed monospace metrics) */}
      <div className="flex items-center gap-2 sm:gap-2.5 font-mono-tech text-[11px] sm:text-xs min-w-0 overflow-hidden">
        <div className="flex items-center gap-1 text-zinc-100 whitespace-nowrap shrink-0">
          <Clock className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
          <span className="font-semibold tracking-wider" data-testid="hud-clock">
            {formatGameClock(state.minutesSinceMidnight)}
          </span>
        </div>

        <span className="text-zinc-700" aria-hidden="true">
          ·
        </span>

        <div
          className="flex items-center gap-1 text-zinc-200 whitespace-nowrap shrink-0"
          title="Bulunan Kara Kutular (5)"
          data-testid="hud-blackboxes"
        >
          <Box className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span>{boxCount}/5</span>
        </div>

        <span className="text-zinc-700" aria-hidden="true">
          ·
        </span>

        <div
          className="flex items-center gap-1 text-zinc-200 whitespace-nowrap shrink-0"
          title="Projektör Sigortaları (2)"
          data-testid="hud-fuses"
        >
          <Zap className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          <span>{fuseCount}/2</span>
        </div>

        <span className="text-zinc-700" aria-hidden="true">
          ·
        </span>

        <div
          className={`flex items-center gap-1 whitespace-nowrap shrink-0 ${
            isLowBattery ? 'text-red-400' : 'text-zinc-200'
          }`}
          data-testid="hud-battery"
        >
          {isLowBattery ? (
            <BatteryLow className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
          ) : (
            <Battery className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          )}
          <span className="font-semibold">%{batteryRounded}</span>
        </div>

        {/* Kerem's Active Role: Live EMF / Signal Bar (ONLY when Kerem is alive & in same room) */}
        {emfLevel !== null && (
          <div
            data-testid="hud-emf-bar"
            title={`Kerem EMF Tarayıcı — Seviye ${emfLevel}/5`}
            className={`flex items-center gap-1 pl-2 border-l border-zinc-800 whitespace-nowrap shrink-0 ${
              emfLevel >= 5
                ? 'text-red-400 font-bold'
                : emfLevel >= 3
                  ? 'text-amber-300'
                  : 'text-emerald-400'
            }`}
          >
            <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="text-[10px]">EMF</span>
            <div className="flex items-end gap-0.5 h-3" aria-label={`EMF ${emfLevel} üzerinden 5`}>
              {[1, 2, 3, 4, 5].map((lvl) => {
                const active = lvl <= emfLevel;
                const barColor =
                  lvl >= 5
                    ? 'bg-red-500'
                    : lvl >= 3
                      ? 'bg-amber-400'
                      : 'bg-emerald-400';
                return (
                  <span
                    key={lvl}
                    style={{ height: `${4 + lvl * 1.6}px` }}
                    className={`w-1 transition-colors ${
                      active ? barColor : 'bg-zinc-800'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Active 50s Rescue Mission Countdown */}
        {state.activeRescue && (
          <div
            data-testid="hud-rescue-timer"
            className="flex items-center gap-1 px-1.5 py-0.5 bg-red-950/90 border border-red-500/80 text-red-200 text-[10px] font-bold whitespace-nowrap shrink-0 animate-pulse"
          >
            <Siren className="w-3 h-3 text-red-400 shrink-0" aria-hidden="true" />
            <span>
              KURTARMA: {state.squad[state.activeRescue.targetMemberId].name.toUpperCase()}{' '}
              {state.activeRescue.secondsLeft}s
            </span>
          </div>
        )}

        {isHighStress && !state.activeRescue && (
          <div className="hidden sm:flex items-center gap-1 text-red-400 font-semibold whitespace-nowrap shrink-0">
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{osmanBpm}</span>
          </div>
        )}

        {(hasKey || rejiCount > 0) && !state.activeRescue && (
          <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-zinc-800 text-amber-300/90 whitespace-nowrap shrink-0 text-[10px]">
            {hasKey && (
              <span className="flex items-center gap-1" title="Nöbetçi Anahtarı">
                <KeyRound className="w-3 h-3" />
                <span>ANAHTAR</span>
              </span>
            )}
            {rejiCount > 0 && (
              <span title="Reji Şifresi Parçaları">REJİ {rejiCount}/2</span>
            )}
          </div>
        )}
      </div>

      {/* Right interactive HUD controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            audioEngine.playClick();
            onToggleMap();
          }}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-mono-tech font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            state.currentView === 'map'
              ? 'bg-amber-500/20 border-amber-500/80 text-amber-200'
              : 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:border-zinc-500'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>
            {state.currentView === 'map'
              ? state.visitedScenes.length > 0
                ? 'SAHNE'
                : 'KEŞİF'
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
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-mono-tech bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {state.controlMode === 'touch' ? (
                <>
                  <Hand className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="hidden lg:inline">DOKUNMATİK</span>
                </>
              ) : (
                <>
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden lg:inline">JOYSTICK</span>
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
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-mono-tech font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.flashlightOn
                  ? 'bg-zinc-900 border-zinc-600 text-zinc-100 hover:bg-zinc-800'
                  : 'bg-red-950/90 border-red-700 text-red-200 hover:bg-red-900/80'
              }`}
            >
              {state.flashlightOn ? (
                <>
                  <FlashlightOff className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">KAPAT</span>
                </>
              ) : (
                <>
                  <Flashlight className="w-3.5 h-3.5 text-red-300" />
                  <span className="hidden sm:inline">AÇ</span>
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
          className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 transition-colors cursor-pointer shrink-0"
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
          className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 transition-colors cursor-pointer shrink-0"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
