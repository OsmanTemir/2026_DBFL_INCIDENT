import React, { useEffect, useRef, useState } from 'react';
import { FlashlightOff, Zap } from 'lucide-react';
import type { AfsinEncounterState } from '../types/game';
import { isTimingBarInSweetSpot } from '../game/engine';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface AfsinEncounterOverlayProps {
  encounter: AfsinEncounterState;
  battery: number;
  onSurvive: (batteryCost: number) => void;
  onCaught: () => void;
}

export const AfsinEncounterOverlay: React.FC<AfsinEncounterOverlayProps> = ({
  encounter,
  battery,
  onSurvive,
  onCaught,
}) => {
  // Mode 1: Darkness Sighting (/afsin_uzak.png) -> 2.5s to cut light, then 4.0s hold breath
  const [darkPhase, setDarkPhase] = useState<'react' | 'hold' | 'jumpscare'>('react');
  const reactBarRef = useRef<HTMLDivElement | null>(null);
  const holdBarRef = useRef<HTMLDivElement | null>(null);

  // Mode 2: Face-to-face Timing Bar (/afsin_yakin.png)
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const cursorPctRef = useRef(10);
  const [flashWhite, setFlashWhite] = useState(false);
  const [jumpscareActive, setJumpscareActive] = useState(false);
  const resolvedRef = useRef(false);

  // Darkness Sighting loop (DOM ref transforms, zero 60Hz React setState)
  useEffect(() => {
    if (encounter.type !== 'darkness') return;
    resolvedRef.current = false;
    setDarkPhase('react');
    audioEngine.playHeartbeat(1.3);

    let rafId = 0;
    const startTs = performance.now();
    let holdStartTs = 0;
    let phaseLocal: 'react' | 'hold' = 'react';
    let lastBeat = startTs;

    const tick = (now: number) => {
      if (resolvedRef.current) return;

      if (now - lastBeat > 750) {
        audioEngine.playHeartbeat(phaseLocal === 'hold' ? 1.5 : 1.15);
        lastBeat = now;
      }

      if (phaseLocal === 'react') {
        const elapsed = (now - startTs) / 1000;
        const pctLeft = Math.max(0, 1 - elapsed / 2.5);
        if (reactBarRef.current) {
          reactBarRef.current.style.transform = `scaleX(${pctLeft})`;
        }
        if (elapsed >= 2.5) {
          resolvedRef.current = true;
          audioEngine.playJumpscare();
          setDarkPhase('jumpscare');
          window.setTimeout(() => onCaught(), 750);
          return;
        }
      } else {
        const elapsed = (now - holdStartTs) / 1000;
        const progress = Math.min(1, elapsed / 4.0);
        if (holdBarRef.current) {
          holdBarRef.current.style.transform = `scaleX(${progress})`;
        }
        if (elapsed >= 4.0) {
          resolvedRef.current = true;
          audioEngine.playClick();
          onSurvive(0);
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    // Listen for custom event triggered when player presses "FENERİ KAPAT"
    const onCutLight = () => {
      if (phaseLocal !== 'react' || resolvedRef.current) return;
      phaseLocal = 'hold';
      holdStartTs = performance.now();
      setDarkPhase('hold');
      audioEngine.playClick();
    };

    window.addEventListener('dbfl-cut-light', onCutLight);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('dbfl-cut-light', onCutLight);
    };
  }, [encounter, onCaught, onSurvive]);

  // Face-to-Face Undertale Timing Bar loop
  useEffect(() => {
    if (encounter.type !== 'timing') return;
    resolvedRef.current = false;
    setFlashWhite(false);
    setJumpscareActive(false);
    audioEngine.playHeartbeat(1.6);

    let rafId = 0;
    let lastTs = performance.now();
    let dir = 1;
    cursorPctRef.current = 8;

    const tick = (now: number) => {
      if (resolvedRef.current) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // Fast oscillating bar speed (~135% per second)
      const speed = encounter.context === 'halisaha' ? 148 : 130;
      cursorPctRef.current += dir * speed * dt;
      if (cursorPctRef.current >= 96) {
        cursorPctRef.current = 96;
        dir = -1;
      } else if (cursorPctRef.current <= 4) {
        cursorPctRef.current = 4;
        dir = 1;
      }

      if (cursorRef.current) {
        cursorRef.current.style.left = `${cursorPctRef.current}%`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [encounter]);

  const handleFlashStrike = () => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    audioEngine.unlock();

    const hit = isTimingBarInSweetSpot(cursorPctRef.current) && battery >= 5;
    if (hit) {
      audioEngine.playFlashBurst();
      setFlashWhite(true);
      window.setTimeout(() => {
        onSurvive(15);
      }, 600);
    } else {
      audioEngine.playJumpscare();
      setJumpscareActive(true);
      window.setTimeout(() => {
        onCaught();
      }, 800);
    }
  };

  // Keyboard support for timing bar & darkness cut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (encounter.type === 'darkness' && darkPhase === 'react') {
          window.dispatchEvent(new Event('dbfl-cut-light'));
        } else if (encounter.type === 'timing') {
          handleFlashStrike();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter.type, darkPhase, battery]);

  if (encounter.type === 'darkness') {
    return (
      <div
        role="alertdialog"
        aria-label="Afşin karanlık karşılaşması"
        className={`fixed inset-0 z-50 flex flex-col items-center justify-between py-12 px-6 transition-colors duration-300 ${
          darkPhase === 'jumpscare'
            ? 'bg-red-950 animate-screen-shake'
            : darkPhase === 'hold'
              ? 'bg-black/98'
              : 'bg-black/88'
        }`}
      >
        <div className="font-mono-tech text-xs sm:text-sm tracking-widest text-center">
          {darkPhase === 'react' && (
            <span className="text-red-400 font-bold">
              FENER IŞIĞINDA BİR ŞEY VAR! 2.5 SANİYE İÇİNDE FENERİ KAPAT!
            </span>
          )}
          {darkPhase === 'hold' && (
            <span className="text-zinc-300 font-semibold">
              KIPIRDAMA... NEFESİNİ TUT (4 SANİYE)
            </span>
          )}
          {darkPhase === 'jumpscare' && (
            <span className="text-red-200 font-bold text-lg">SENİ GÖRDÜ!</span>
          )}
        </div>

        {/* Afşin Distant Silhouette (/afsin_uzak.png) */}
        <div
          className={`relative h-[52vh] flex items-center justify-center transition-opacity duration-500 ${
            darkPhase === 'hold' ? 'opacity-15' : 'opacity-95'
          }`}
        >
          <AssetVisual
            src={darkPhase === 'jumpscare' ? '/afsin_yakin.png' : '/afsin_uzak.png'}
            alt="Afşin Karanlık Silueti"
            variant={darkPhase === 'jumpscare' ? 'afsin_yakin' : 'afsin_uzak'}
            className="h-full w-auto object-contain"
          />
        </div>

        {/* Bottom reaction / breath-hold bar */}
        <div className="w-full max-w-md space-y-3">
          {darkPhase === 'react' && (
            <>
              <div className="w-full h-2.5 bg-zinc-900 border border-red-800/80 overflow-hidden">
                <div
                  ref={reactBarRef}
                  className="w-full h-full bg-red-500 origin-left"
                />
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('dbfl-cut-light'))}
                className="w-full flex items-center justify-center gap-2 py-3 bg-red-700 hover:bg-red-600 text-zinc-50 font-display text-xl font-bold tracking-wider border border-red-400/80 cursor-pointer"
              >
                <FlashlightOff className="w-5 h-5" />
                FENERİ KAPAT [SPACE]
              </button>
            </>
          )}

          {darkPhase === 'hold' && (
            <div className="space-y-1.5">
              <div className="w-full h-3 bg-zinc-950 border border-zinc-700 overflow-hidden">
                <div
                  ref={holdBarRef}
                  style={{ transform: 'scaleX(0)' }}
                  className="w-full h-full bg-emerald-500 origin-left"
                />
              </div>
              <p className="text-center font-mono-tech text-[11px] text-zinc-500">
                AYAK SESLERİ YAKLAŞIP UZAKLAŞIYOR...
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Face-to-face Timing Bar Encounter (/afsin_yakin.png)
  return (
    <div
      role="alertdialog"
      aria-label="Afşin yüz yüze kaçış"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between py-10 px-6 ${
        flashWhite
          ? 'bg-white'
          : jumpscareActive
            ? 'bg-red-950 animate-screen-shake'
            : 'bg-red-950/90'
      }`}
    >
      {!flashWhite && (
        <>
          <div className="text-center font-mono-tech text-xs sm:text-sm text-red-200 tracking-widest font-bold">
            YÜZ YÜZE PUSU · ÇİZGİ PARLAK ORTADAYKEN FLAŞ PATLAT!
          </div>

          {/* Close-up Afşin Threat Layer (/afsin_yakin.png) */}
          <div
            className={`relative h-[50vh] flex items-center justify-center ${
              jumpscareActive ? 'scale-125 transition-transform duration-150' : ''
            }`}
          >
            <AssetVisual
              src="/afsin_yakin.png"
              alt="Afşin Yakın Tehdit"
              variant="afsin_yakin"
              className="h-full w-auto object-contain drop-shadow-[0_0_32px_rgba(0,0,0,0.95)]"
            />
          </div>

          {/* Undertale-style Timing Bar */}
          <div className="w-full max-w-lg space-y-3">
            <div className="relative w-full h-9 bg-zinc-950 border-2 border-zinc-300 overflow-hidden">
              {/* Outer danger tint */}
              <div className="absolute inset-0 bg-gradient-to-r from-red-950/80 via-transparent to-red-950/80" />
              {/* Center glowing sweet spot (38%..62%) */}
              <div
                style={{ left: '38%', width: '24%' }}
                className="absolute inset-y-0 bg-amber-300/35 border-x-2 border-amber-300"
              />
              {/* Center exact bullseye tick */}
              <div className="absolute left-1/2 inset-y-0 w-0.5 -translate-x-1/2 bg-white/80" />
              {/* Moving timing reticle bar */}
              <div
                ref={cursorRef}
                style={{ left: '8%' }}
                className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-white shadow-[0_0_12px_#fff]"
              />
            </div>

            <button
              type="button"
              onClick={handleFlashStrike}
              className="w-full flex items-center justify-center gap-2 py-3 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-display text-xl font-extrabold tracking-wider border border-amber-100 cursor-pointer"
            >
              <Zap className="w-5 h-5 fill-current" />
              FLAŞ PATLAT (-15% PİL) [SPACE]
            </button>
          </div>
        </>
      )}
    </div>
  );
};
