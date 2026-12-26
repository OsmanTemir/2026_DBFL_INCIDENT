import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Radio, RotateCw } from 'lucide-react';
import type { Hotspot, MetaState, SaveState, SceneDefinition } from '../types/game';
import { isHotspotIlluminated } from '../game/engine';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface FlashlightSceneProps {
  scene: SceneDefinition;
  state: SaveState;
  meta: MetaState;
  afsinInBuilding: boolean;
  hallucinationText: string | null;
  disabled?: boolean;
  onHotspotClick: (hotspot: Hotspot) => void;
  onNavigateScene: (sceneId: SceneDefinition['id']) => void;
  onLightMove?: (pos: { x: number; y: number }) => void;
}

export const FlashlightScene: React.FC<FlashlightSceneProps> = ({
  scene,
  state,
  meta,
  afsinInBuilding,
  hallucinationText,
  disabled = false,
  onHotspotClick,
  onNavigateScene,
  onLightMove,
}) => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [lightPos, setLightPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  // Virtual joystick vector ref (-1..1)
  const joyVecRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyActiveRef = useRef(false);

  const keysRef = useRef<Set<string>>(new Set());

  const updateLight = useCallback(
    (nx: number, ny: number) => {
      const clampedX = Math.max(3, Math.min(97, nx));
      const clampedY = Math.max(5, Math.min(95, ny));
      setLightPos({ x: clampedX, y: clampedY });
      onLightMove?.({ x: clampedX, y: clampedY });
    },
    [onLightMove]
  );

  useEffect(() => {
    setLightPos({ x: 50, y: 50 });
  }, [scene.id]);

  // Continuous loop for joystick & keyboard beam movement
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(
          e.key
        )
      ) {
        keysRef.current.add(e.key);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key);
    };
    const onBlur = () => {
      keysRef.current.clear();
      joyVecRef.current = { vx: 0, vy: 0 };
      joyActiveRef.current = false;
      setJoyKnob({ x: 0, y: 0 });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let vx = joyVecRef.current.vx;
      let vy = joyVecRef.current.vy;

      const keys = keysRef.current;
      if (keys.has('ArrowLeft') || keys.has('a')) vx -= 1;
      if (keys.has('ArrowRight') || keys.has('d')) vx += 1;
      if (keys.has('ArrowUp') || keys.has('w')) vy -= 1;
      if (keys.has('ArrowDown') || keys.has('s')) vy += 1;

      if (Math.abs(vx) > 0.02 || Math.abs(vy) > 0.02) {
        const speed = 52;
        setLightPos((prev) => {
          const next = {
            x: Math.max(3, Math.min(97, prev.x + vx * speed * dt)),
            y: Math.max(5, Math.min(95, prev.y + vy * speed * dt)),
          };
          onLightMove?.(next);
          return next;
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [onLightMove]);

  const handleScenePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || state.controlMode !== 'touch') return;
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    updateLight(px, py);
  };

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyActiveRef.current = true;
    updateJoyFromPointer(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyActiveRef.current) return;
    e.stopPropagation();
    updateJoyFromPointer(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyActiveRef.current = false;
    joyVecRef.current = { vx: 0, vy: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  const updateJoyFromPointer = (clientX: number, clientY: number) => {
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 10;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;

    setJoyKnob({ x: kx, y: ky });
    joyVecRef.current = {
      vx: maxR > 0 ? kx / maxR : 0,
      vy: maxR > 0 ? ky / maxR : 0,
    };
  };

  const isPitchBlackArena =
    Boolean(scene.isPitchBlackWithoutFlag) &&
    !state.flags[scene.isPitchBlackWithoutFlag!];

  const isFloodlitHalisa =
    scene.id === 'halisaha' && Boolean(state.flags.projector_powered);

  const isHighPanic = state.squad.osman.bpm >= 135;

  const activeHotspots = scene.hotspots.filter((h) => {
    if (h.hideIfFlag && state.flags[h.hideIfFlag]) return false;
    if (h.requiresFlag && !state.flags[h.requiresFlag]) return false;
    if (h.requiresCompletedRun && meta.completedRuns < 1) return false;
    return true;
  });

  const beamOuterRadius = state.battery < 15 ? '18%' : '26%';
  const beamInnerRadius = state.battery < 15 ? '7%' : '12%';

  const darknessMaskStyle: React.CSSProperties = isFloodlitHalisa
    ? {
        background:
          'radial-gradient(ellipse at 50% 35%, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.45) 75%, rgba(0,0,0,0.82) 100%)',
      }
    : !state.flashlightOn
      ? { background: 'rgba(0, 0, 0, 0.985)' }
      : {
          background: `radial-gradient(circle at ${lightPos.x}% ${lightPos.y}%, rgba(255,248,230,0.04) 0%, rgba(0,0,0,0.18) ${beamInnerRadius}, rgba(0,0,0,0.98) ${beamOuterRadius}, rgba(0,0,0,0.995) 100%)`,
        };

  return (
    <div
      data-testid="flashlight-scene"
      className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden"
    >
      {/* Strict 16:9 locked container so hotspots NEVER drift on 20:9 / ultrawide phones */}
      <div
        ref={frameRef}
        onPointerMove={handleScenePointerMove}
        onPointerDown={handleScenePointerMove}
        className="aspect-video max-h-full max-w-full w-full relative overflow-hidden bg-black cursor-crosshair"
      >
        <AssetVisual
          src={scene.image}
          alt={scene.title}
          variant="scene"
          label={scene.title}
          className={`w-full h-full object-fill transition-opacity duration-300 ${
            isPitchBlackArena ? 'brightness-[0.22]' : 'brightness-90'
          } ${isFloodlitHalisa || isHighPanic ? 'animate-projector-flicker' : ''}`}
        />

        {/* Secret VHS frequency flash on Konferans Sahnesi projection screen (50%, 43%) */}
        {scene.id === 'konferans_sahne' &&
          (state.flags.seen_vhs_projection || meta.completedRuns >= 1) && (
            <div
              style={{ left: '50%', top: '43%' }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none opacity-65"
            >
              <span className="font-mono-tech text-base sm:text-2xl font-bold tracking-[0.35em] text-zinc-200/80 char-glitch">
                {state.codes.secretFreqCode}
              </span>
            </div>
          )}

        {/* Darkness Mask Overlay (circular flashlight cutout) */}
        <div
          className={`absolute inset-0 pointer-events-none transition-[opacity] duration-150 ${
            isHighPanic && state.flashlightOn ? 'animate-projector-flicker' : ''
          }`}
          style={darknessMaskStyle}
        />

        {/* High BPM (>135) Crimson Panic Vignette */}
        {isHighPanic && (
          <div
            className="absolute inset-0 pointer-events-none z-10"
            style={{
              boxShadow: 'inset 0 0 70px 18px rgba(185, 28, 28, 0.55)',
            }}
          />
        )}

        {/* Subtle flashlight reticle ring */}
        {state.flashlightOn && !isFloodlitHalisa && (
          <div
            style={{ left: `${lightPos.x}%`, top: `${lightPos.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-amber-100/20 pointer-events-none"
          />
        )}

        {/* VHS scanline grain */}
        <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-40" />

        {/* Top-left Afsin proximity static alert inside 16:9 stage */}
        {afsinInBuilding && (
          <div className="absolute top-2.5 left-3 z-20 flex items-center gap-1.5 px-2 py-0.5 bg-red-950/85 border border-red-600/80 font-mono-tech text-[10px] text-red-200 pointer-events-none">
            <Radio className="w-3 h-3 text-red-400" />
            <span>TELSİZ CIZIRTISI YOĞUN · YAKINDA BİR ŞEY VAR</span>
          </div>
        )}

        {/* High BPM Hallucination Whisper Banner */}
        {hallucinationText && (
          <div className="absolute top-9 left-1/2 -translate-x-1/2 z-25 px-3 py-1 bg-black/85 border border-red-700/80 font-mono-tech text-[10px] sm:text-xs text-red-300 pointer-events-none whitespace-nowrap">
            <span className="char-tremble">{hallucinationText}</span>
          </div>
        )}

        {/* Top-right Scene Title */}
        <div className="absolute top-2.5 right-3 z-20 text-right pointer-events-none">
          <p className="font-mono-tech text-[9px] sm:text-[10px] text-zinc-400 tracking-widest">
            {scene.subtitle.toUpperCase()}
          </p>
          <h2 className="font-display text-base sm:text-xl font-bold text-zinc-100 tracking-wide leading-tight">
            {scene.title}
          </h2>
        </div>

        {/* Hotspots: z-30 strictly ABOVE Virtual Joystick (z-20) so joystick never blocks labels */}
        {activeHotspots.map((hotspot) => {
          const illuminated =
            isFloodlitHalisa ||
            isHotspotIlluminated(hotspot, lightPos, state.flashlightOn, 16);

          if (!illuminated) return null;

          const labelAlignClass =
            hotspot.x > 74
              ? 'right-0'
              : hotspot.x < 26
                ? 'left-0'
                : 'left-1/2 -translate-x-1/2';

          const labelVerticalClass =
            hotspot.y > 78 ? 'bottom-full mb-1' : 'top-full mt-1';

          return (
            <button
              key={hotspot.id}
              type="button"
              disabled={disabled}
              data-testid={`hotspot-${hotspot.id}`}
              style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                audioEngine.unlock();
                onHotspotClick(hotspot);
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 group flex flex-col items-center cursor-pointer focus-visible:outline-none"
            >
              <div className="w-10 h-10 sm:w-12 sm:h-12 border border-amber-300/85 bg-amber-400/10 flex items-center justify-center shadow-[0_0_18px_rgba(251,191,36,0.3)] group-hover:scale-105 transition-transform">
                <div className="w-1.5 h-1.5 bg-amber-300" />
              </div>
              <div
                className={`absolute ${labelVerticalClass} ${labelAlignClass} px-2 py-0.5 bg-zinc-950/95 border border-amber-400/80 font-mono-tech text-[10px] sm:text-xs text-amber-100 whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.95)]`}
              >
                <span className="text-amber-400 font-bold mr-1">
                  {hotspot.actionTag}
                </span>
                <span>{hotspot.label}</span>
              </div>
            </button>
          );
        })}

        {/* Small semi-transparent Virtual Joystick (z-20, BELOW z-30 hotspots!) */}
        {state.controlMode === 'joystick' && !disabled && (
          <div
            ref={joyBaseRef}
            data-testid="virtual-joystick"
            onPointerDown={handleJoyStart}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            aria-label="El feneri sanal joystick"
            className="absolute left-3 bottom-3 z-20 w-20 h-20 rounded-full border border-zinc-400/45 bg-zinc-950/45 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="w-10 h-10 rounded-full border border-zinc-600/40 pointer-events-none" />
            <div
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
              className="absolute w-7 h-7 rounded-full bg-amber-400/75 border border-amber-200/80 pointer-events-none"
            />
          </div>
        )}

        {/* Scene navigation buttons (Back / Turn Around) */}
        <div className="absolute bottom-2.5 right-3 z-25 flex items-center gap-1.5">
          {scene.backScene && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                audioEngine.playClick();
                onNavigateScene(scene.backScene!);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-700 text-zinc-200 font-mono-tech text-[11px] tracking-wider cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              GERİ ÇIK
            </button>
          )}

          {scene.turnAroundScene && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                audioEngine.playClick();
                onNavigateScene(scene.turnAroundScene!);
              }}
              className="flex items-center gap-1 px-3 py-1.5 bg-red-950/90 hover:bg-red-900 border border-red-700/85 text-red-100 font-mono-tech text-[11px] font-semibold tracking-wider cursor-pointer transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" />
              {scene.turnAroundLabel || 'ARKANA BAK'}
            </button>
          )}
        </div>

        {/* Pitch-black flashlight off reminder */}
        {!state.flashlightOn && !isFloodlitHalisa && !disabled && (
          <div className="absolute bottom-11 left-1/2 -translate-x-1/2 z-20 pointer-events-none font-mono-tech text-[11px] text-zinc-500 whitespace-nowrap">
            FENER KAPALI — KARANLIKTA NABIZ YÜKSELİYOR
          </div>
        )}
      </div>
    </div>
  );
};
