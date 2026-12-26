import React, { useEffect, useRef, useState } from 'react';
import { FlashlightOff, Zap } from 'lucide-react';
import type { AfsinEncounterState } from '../types/game';
import { getTimingSweetSpot, isTimingBarInSweetSpot } from '../game/engine';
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
  const [darkPhase, setDarkPhase] = useState<'react' | 'hold' | 'jumpscare'>('react');
  const reactBarRef = useRef<HTMLDivElement | null>(null);
  const holdBarRef = useRef<HTMLDivElement | null>(null);

  // Mode 2: 1-phase or 3-phase accelerating Undertale Timing Bar (/afsin_yakin.png)
  const totalPhases = Math.max(1, encounter.totalPhases);
  const [currentPhase, setCurrentPhase] = useState(1);
  const [phaseBanner, setPhaseBanner] = useState<string | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const cursorPctRef = useRef(10);
  const [flashWhite, setFlashWhite] = useState(false);
  const [jumpscareActive, setJumpscareActive] = useState(false);
  const resolvedRef = useRef(false);
  const totalBatterySpentRef = useRef(0);

  // Darkness Sighting loop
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

  // Reset phase counter when a new encounter starts
  useEffect(() => {
    setCurrentPhase(1);
    setPhaseBanner(null);
    totalBatterySpentRef.current = 0;
  }, [encounter.startedAt]);

  // Face-to-Face Accelerating Timing Bar loop
  useEffect(() => {
    if (encounter.type !== 'timing') return;
    resolvedRef.current = false;
    setFlashWhite(false);
    setJumpscareActive(false);
    audioEngine.playHeartbeat(1.3 + currentPhase * 0.25);

    const { speed } = getTimingSweetSpot(currentPhase);
    let rafId = 0;
    let lastTs = performance.now();
    let dir = currentPhase % 2 === 1 ? 1 : -1;
    cursorPctRef.current = dir === 1 ? 8 : 92;

    const tick = (now: number) => {
      if (resolvedRef.current) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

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
  }, [encounter.type, encounter.startedAt, currentPhase]);

  const phaseCost = totalPhases >= 3 ? 8 : 15;

  const handleFlashStrike = () => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    audioEngine.unlock();

    const remainingAfterStrike = battery - totalBatterySpentRef.current;
    const hit =
      isTimingBarInSweetSpot(cursorPctRef.current, currentPhase) &&
      remainingAfterStrike >= 1;

    if (hit) {
      audioEngine.playFlashBurst();
      totalBatterySpentRef.current += phaseCost;
      setFlashWhite(true);

      if (currentPhase < totalPhases) {
        const nextPhase = currentPhase + 1;
        setPhaseBanner(`AŞAMA ${currentPhase}/${totalPhases} GEÇİLDİ! HIZLANIYOR!`);
        window.setTimeout(() => {
          setFlashWhite(false);
          setCurrentPhase(nextPhase);
          window.setTimeout(() => setPhaseBanner(null), 900);
        }, 420);
      } else {
        window.setTimeout(() => {
          onSurvive(totalBatterySpentRef.current);
        }, 550);
      }
    } else {
      audioEngine.playJumpscare();
      setJumpscareActive(true);
      window.setTimeout(() => {
        onCaught();
      }, 750);
    }
  };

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
  }, [encounter.type, darkPhase, battery, currentPhase, totalPhases]);

  if (encounter.type === 'darkness') {
    return (
      <div
        role="alertdialog"
        aria-label="Afşin karanlık karşılaşması"
        className={`fixed inset-0 z-50 flex flex-col items-center justify-between py-5 sm:py-10 px-6 transition-colors duration-300 ${
          darkPhase === 'jumpscare'
            ? 'bg-red-950 animate-screen-shake'
            : darkPhase === 'hold'
              ? 'bg-black/98'
              : 'bg-black/88'
        }`}
      >
        <div className="font-mono-tech text-xs sm:text-sm tracking-widest text-center shrink-0">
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

        <div
          className={`relative flex-1 min-h-0 max-h-[50dvh] my-2 flex items-center justify-center transition-opacity duration-500 ${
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

        <div className="w-full max-w-md space-y-2 shrink-0">
          {darkPhase === 'react' && (
            <>
              <div className="w-full h-2 bg-zinc-900 border border-red-800/80 overflow-hidden">
                <div
                  ref={reactBarRef}
                  className="w-full h-full bg-red-500 origin-left"
                />
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('dbfl-cut-light'))}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-700 hover:bg-red-600 text-zinc-50 font-display text-lg font-bold tracking-wider border border-red-400/80 cursor-pointer"
              >
                <FlashlightOff className="w-4 h-4" />
                FENERİ KAPAT [SPACE]
              </button>
            </>
          )}

          {darkPhase === 'hold' && (
            <div className="space-y-1">
              <div className="w-full h-2.5 bg-zinc-950 border border-zinc-700 overflow-hidden">
                <div
                  ref={holdBarRef}
                  style={{ transform: 'scaleX(0)' }}
                  className="w-full h-full bg-emerald-500 origin-left"
                />
              </div>
              <p className="text-center font-mono-tech text-[10px] text-zinc-500">
                AYAK SESLERİ YAKLAŞIP UZAKLAŞIYOR...
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const { min, max } = getTimingSweetSpot(currentPhase);

  return (
    <div
      role="alertdialog"
      aria-label="Afşin yüz yüze kaçış"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between py-4 sm:py-8 px-6 ${
        flashWhite
          ? 'bg-white'
          : jumpscareActive
            ? 'bg-red-950 animate-screen-shake'
            : 'bg-red-950/92'
      }`}
    >
      {!flashWhite && (
        <>
          <div className="text-center shrink-0 space-y-1">
            <div className="font-mono-tech text-[11px] sm:text-sm text-red-200 tracking-widest font-bold">
              {totalPhases > 1
                ? `HALI SAHA FİNALİ · AŞAMA ${currentPhase}/${totalPhases} — ORTA BÖLGEDE FLAŞ PATLAT!`
                : 'YÜZ YÜZE PUSU · ÇİZGİ PARLAK ORTADAYKEN FLAŞ PATLAT!'}
            </div>
            {totalPhases > 1 && (
              <div className="flex items-center justify-center gap-2">
                {Array.from({ length: totalPhases }).map((_, idx) => {
                  const step = idx + 1;
                  const done = step < currentPhase;
                  const active = step === currentPhase;
                  return (
                    <span
                      key={step}
                      className={`h-1.5 w-10 border ${
                        done
                          ? 'bg-amber-400 border-amber-200'
                          : active
                            ? 'bg-red-500 border-red-200'
                            : 'bg-zinc-950 border-zinc-700'
                      }`}
                    />
                  );
                })}
              </div>
            )}
            {phaseBanner && (
              <div className="font-mono-tech text-xs text-amber-300 font-bold">
                {phaseBanner}
              </div>
            )}
          </div>

          <div
            className={`relative flex-1 min-h-0 max-h-[46dvh] my-2 flex items-center justify-center ${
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

          <div className="w-full max-w-lg space-y-2 shrink-0">
            <div className="relative w-full h-8 bg-zinc-950 border-2 border-zinc-300 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-red-950/80 via-transparent to-red-950/80" />
              <div
                style={{ left: `${min}%`, width: `${max - min}%` }}
                className="absolute inset-y-0 bg-amber-300/35 border-x-2 border-amber-300"
              />
              <div className="absolute left-1/2 inset-y-0 w-0.5 -translate-x-1/2 bg-white/80" />
              <div
                ref={cursorRef}
                style={{ left: '8%' }}
                className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-white shadow-[0_0_12px_#fff]"
              />
            </div>

            <button
              type="button"
              onClick={handleFlashStrike}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-display text-lg sm:text-xl font-extrabold tracking-wider border border-amber-100 cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-current" />
              FLAŞ PATLAT (-%{phaseCost} PİL) [SPACE]
            </button>
          </div>
        </>
      )}
    </div>
  );
};
