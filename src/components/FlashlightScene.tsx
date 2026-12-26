import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCw } from 'lucide-react';
import type { Hotspot, MetaState, SaveState, SceneDefinition } from '../types/game';
import { isHotspotIlluminated } from '../game/engine';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface FlashlightSceneProps {
  scene: SceneDefinition;
  state: SaveState;
  meta: MetaState;
  disabled?: boolean;
  onHotspotClick: (hotspot: Hotspot) => void;
  onNavigateScene: (sceneId: SceneDefinition['id']) => void;
  onLightMove?: (pos: { x: number; y: number }) => void;
}

export const FlashlightScene: React.FC<FlashlightSceneProps> = ({
  scene,
  state,
  meta,
  disabled = false,
  onHotspotClick,
  onNavigateScene,
  onLightMove,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [lightPos, setLightPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  // Virtual joystick vector ref (-1..1)
  const joyVecRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyActiveRef = useRef(false);

  // Keyboard arrow / WASD beam movement for desktop accessibility
  const keysRef = useRef<Set<string>>(new Set());

  const updateLight = useCallback(
    (nx: number, ny: number) => {
      const clampedX = Math.max(4, Math.min(96, nx));
      const clampedY = Math.max(8, Math.min(92, ny));
      setLightPos({ x: clampedX, y: clampedY });
      onLightMove?.({ x: clampedX, y: clampedY });
    },
    [onLightMove]
  );

  // Reset beam to center on scene change
  useEffect(() => {
    setLightPos({ x: 50, y: 50 });
  }, [scene.id]);

  // Continuous loop for joystick & keyboard beam movement
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)) {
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
        const speed = 52; // % per second
        setLightPos((prev) => {
          const next = {
            x: Math.max(4, Math.min(96, prev.x + vx * speed * dt)),
            y: Math.max(8, Math.min(92, prev.y + vy * speed * dt)),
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
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    updateLight(px, py);
  };

  // Virtual Joystick pointer handlers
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
    const maxR = rect.width / 2 - 12;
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

  // Filter hotspots by flags and meta completedRuns
  const activeHotspots = scene.hotspots.filter((h) => {
    if (h.hideIfFlag && state.flags[h.hideIfFlag]) return false;
    if (h.requiresFlag && !state.flags[h.requiresFlag]) return false;
    if (h.requiresCompletedRun && meta.completedRuns < 1) return false;
    return true;
  });

  // Compute darkness mask radial gradient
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
      ref={containerRef}
      onPointerMove={handleScenePointerMove}
      onPointerDown={handleScenePointerMove}
      data-testid="flashlight-scene"
      className="relative w-full h-full bg-black overflow-hidden cursor-crosshair"
    >
      {/* Underlying exploration scene photo */}
      <AssetVisual
        src={scene.image}
        alt={scene.title}
        variant="scene"
        label={scene.title}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          isPitchBlackArena ? 'brightness-[0.22]' : 'brightness-90'
        } ${isFloodlitHalisa ? 'animate-projector-flicker brightness-105' : ''}`}
      />

      {/* Secret VHS frequency flash on Konferans Sahnesi projection screen */}
      {scene.id === 'konferans_sahne' &&
        (state.flags.seen_vhs_projection || meta.completedRuns >= 1) && (
          <div
            style={{ left: '50%', top: '38%' }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none opacity-65"
          >
            <span className="font-mono-tech text-lg sm:text-2xl font-bold tracking-[0.35em] text-zinc-200/80 char-glitch">
              {state.codes.secretFreqCode}
            </span>
          </div>
        )}

      {/* Darkness Mask Overlay (circular flashlight cutout) */}
      <div
        className="absolute inset-0 pointer-events-none transition-[opacity] duration-150"
        style={darknessMaskStyle}
      />

      {/* Subtle flashlight reticle ring */}
      {state.flashlightOn && !isFloodlitHalisa && (
        <div
          style={{ left: `${lightPos.x}%`, top: `${lightPos.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border border-amber-100/20 pointer-events-none"
        />
      )}

      {/* VHS scanline grain */}
      <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-40" />

      {/* Top-right Scene Title */}
      <div className="absolute top-13 right-4 z-20 text-right pointer-events-none">
        <p className="font-mono-tech text-[10px] text-zinc-400 tracking-widest">
          {scene.subtitle.toUpperCase()}
        </p>
        <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-100 tracking-wide leading-tight">
          {scene.title}
        </h2>
      </div>

      {/* Hotspots: STRICTLY HIDDEN & UNCLICKABLE unless illuminated by flashlight (or Halı Saha floodlit) */}
      {activeHotspots.map((hotspot) => {
        const illuminated =
          isFloodlitHalisa ||
          isHotspotIlluminated(hotspot, lightPos, state.flashlightOn, 16);

        if (!illuminated) return null;

        const labelAlignClass =
          hotspot.x > 76
            ? 'right-0'
            : hotspot.x < 24
              ? 'left-0'
              : 'left-1/2 -translate-x-1/2';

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
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20 group flex flex-col items-center cursor-pointer focus-visible:outline-none"
          >
            {/* Subtle targeting bracket frame */}
            <div className="w-12 h-12 sm:w-14 sm:h-14 border border-amber-300/80 bg-amber-400/10 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.28)] group-hover:scale-105 transition-transform">
              <div className="w-1.5 h-1.5 bg-amber-300" />
            </div>
            <div
              className={`absolute top-full mt-1 ${labelAlignClass} px-2 py-0.5 bg-zinc-950/92 border border-amber-400/75 font-mono-tech text-[10px] sm:text-xs text-amber-100 whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.9)]`}
            >
              <span className="text-amber-400 font-bold mr-1">
                {hotspot.actionTag}
              </span>
              <span>{hotspot.label}</span>
            </div>
          </button>
        );
      })}

      {/* Virtual Joystick Pad (shown only in Joystick mode, offset clear of Left Squad HUD) */}
      {state.controlMode === 'joystick' && !disabled && (
        <div
          ref={joyBaseRef}
          data-testid="virtual-joystick"
          onPointerDown={handleJoyStart}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          aria-label="El feneri sanal joystick"
          className="fixed left-44 sm:left-52 bottom-4 z-30 w-24 h-24 rounded-full border border-zinc-500/60 bg-zinc-950/65 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-12 h-12 rounded-full border border-zinc-700/60 pointer-events-none" />
          <div
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
            }}
            className="absolute w-9 h-9 rounded-full bg-amber-400/85 border border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.45)] pointer-events-none"
          />
        </div>
      )}

      {/* Scene contextual navigation buttons (Back / Turn Around) */}
      <div className="fixed bottom-3 right-4 z-25 flex items-center gap-2">
        {scene.backScene && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              audioEngine.playClick();
              onNavigateScene(scene.backScene!);
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-700 text-zinc-200 font-mono-tech text-xs tracking-wider cursor-pointer transition-colors"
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
            className="flex items-center gap-1.5 px-3.5 py-2 bg-red-950/85 hover:bg-red-900 border border-red-700/80 text-red-100 font-mono-tech text-xs font-semibold tracking-wider cursor-pointer transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
            {scene.turnAroundLabel || 'ARKANA BAK'}
          </button>
        )}
      </div>

      {/* Pitch-black flashlight off reminder */}
      {!state.flashlightOn && !isFloodlitHalisa && !disabled && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none font-mono-tech text-xs text-zinc-500">
          FENER KAPALI — SESSİZCE BEKLENİYOR
        </div>
      )}
    </div>
  );
};
