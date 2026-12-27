import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AchievementId, BossFinaleChoice } from '../types/game';
import { audioEngine } from '../utils/audioEngine';

interface BossFinaleDecisionProps {
  ammo: number;
  hasShotRealFriend: boolean;
  onUnlockAchievement?: (id: AchievementId) => void;
  onComplete: (choice: BossFinaleChoice, ammoSpent: number) => void;
}

type DecisionStage =
  | 'arriving'
  | 'choosing'
  | 'forgive_pacifist'
  | 'forgive_bitter'
  | 'firing'
  | 'shot_white'
  | 'shot_silence'
  | 'fleeing';

type GunAnimState = 'hidden' | 'raise' | 'rack' | 'recoil';

export const BossFinaleDecision: React.FC<BossFinaleDecisionProps> = ({
  ammo,
  hasShotRealFriend,
  onUnlockAchievement,
  onComplete,
}) => {
  const [stage, setStage] = useState<DecisionStage>('arriving');
  const [emptyTriggerUsed, setEmptyTriggerUsed] = useState(false);
  const [afsinLine, setAfsinLine] = useState<string | null>(null);
  const [tremor, setTremor] = useState(false);
  const [gunAnim, setGunAnim] = useState<GunAnimState>('hidden');
  const [muzzleFlash, setMuzzleFlash] = useState(false);
  const [silenceZoom, setSilenceZoom] = useState(false);
  const [redStaticCleared, setRedStaticCleared] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const hasTriggeredRef = useRef(false);
  const usedFallbackRef = useRef(false);
  const mountedRef = useRef(true);

  const scheduleTimer = useCallback((fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      if (!mountedRef.current) return;
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  // Preload /silah_sesi.mp3 immediately and reveal 3 choices after Afşin glides to center
  useEffect(() => {
    mountedRef.current = true;
    const gunAudio = new Audio('/silah_sesi.mp3');
    gunAudio.preload = 'auto';
    gunAudio.volume = 1;
    try {
      gunAudio.load();
    } catch {
      // Fallback handles playback
    }
    audioRef.current = gunAudio;

    const revealId = window.setTimeout(() => {
      if (mountedRef.current) {
        setStage('choosing');
      }
    }, 1150);
    timersRef.current.push(revealId);

    return () => {
      mountedRef.current = false;
      clearAllTimers();
      if (audioRef.current) {
        try {
          audioRef.current.pause();
          audioRef.current.ontimeupdate = null;
          audioRef.current.src = '';
        } catch {
          // Safe cleanup
        }
        audioRef.current = null;
      }
    };
  }, [clearAllTimers]);

  const handleForgive = () => {
    if (stage !== 'choosing') return;
    audioEngine.unlock();
    audioEngine.playClick();

    if (!hasShotRealFriend) {
      // GERÇEK DUYGUSAL SON (Pacifist)
      setStage('forgive_pacifist');
      setRedStaticCleared(true);
      setAfsinLine(
        '"Herkes kaçtı, herkes vurmak istedi... Beni gerçekten durup dinleyen tek kişi sendin Osman."'
      );
      audioEngine.playSpeechBlip('afsin', 'normal', false);
      onUnlockAchievement?.('gercek_merhamet');
      scheduleTimer(() => {
        onComplete('forgive_pacifist', 0);
      }, 3900);
    } else {
      // BURUK / KARANLIK BAĞIŞLAMA
      setStage('forgive_bitter');
      setAfsinLine(
        '"Kendi arkadaşını gözünü kırpmadan vurdun Osman... Şimdi bana mı merhamet ediyorsun?"'
      );
      audioEngine.playStaticGlitch();
      scheduleTimer(() => {
        onComplete('forgive_bitter', 0);
      }, 3900);
    }
  };

  const handleFlee = () => {
    if (stage !== 'choosing') return;
    audioEngine.unlock();
    audioEngine.playClick();
    setStage('fleeing');
    setAfsinLine(null);
    scheduleTimer(() => {
      onComplete('flee', 0);
    }, 1350);
  };

  const triggerFinaleBlast = useCallback(() => {
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;

    if (usedFallbackRef.current) {
      audioEngine.playGunShotFallback();
    }

    setGunAnim('recoil');
    setMuzzleFlash(true);
    setTremor(true);
    setStage('shot_white');

    scheduleTimer(() => setMuzzleFlash(false), 95);
    scheduleTimer(() => setTremor(false), 450);

    scheduleTimer(() => {
      setStage('shot_silence');
      audioEngine.playFlatlineBeep(2.4);
      onUnlockAchievement?.('sogukkanli');
    }, 220);

    scheduleTimer(() => {
      onComplete('shoot_kill', 1);
    }, 2500);
  }, [onComplete, onUnlockAchievement, scheduleTimer]);

  const handleShoot = () => {
    if (stage !== 'choosing') return;
    audioEngine.unlock();

    if (ammo <= 0) {
      // Boş tetik: kuru metalik "tık", hafif titreme, Afşin alaycı tepki, SIK devre dışı
      audioEngine.playEmptyTriggerClick();
      setEmptyTriggerUsed(true);
      setTremor(true);
      setAfsinLine('"Boşuna basıyorsun... Son kurşununu çoktan harcadın."');
      scheduleTimer(() => setTremor(false), 260);
      return;
    }

    // Mermi >= 1: Sağ alttan /el_silah.png kalkar, silah_sesi.mp3 (sürgü + 1.94s patlama)
    setStage('firing');
    setAfsinLine(null);
    setGunAnim('raise');
    hasTriggeredRef.current = false;
    usedFallbackRef.current = false;

    const audio = audioRef.current;
    const startFallback = () => {
      if (usedFallbackRef.current) return;
      usedFallbackRef.current = true;
      audioEngine.playGunSlideFallback();
    };

    if (audio && !audioEngine.isMuted()) {
      try {
        audio.currentTime = 0;
        const onTimeUpdate = () => {
          if (audio.currentTime >= 1.94) {
            audio.ontimeupdate = null;
            triggerFinaleBlast();
          }
        };
        audio.ontimeupdate = onTimeUpdate;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            audio.ontimeupdate = null;
            startFallback();
          });
        }
      } catch {
        startFallback();
      }
    } else if (!audioEngine.isMuted()) {
      startFallback();
    }

    scheduleTimer(() => {
      setGunAnim('rack');
    }, 120);

    scheduleTimer(() => {
      setSilenceZoom(true);
    }, 930);

    scheduleTimer(() => {
      triggerFinaleBlast();
    }, 1950);
  };

  const gunAnimClass =
    gunAnim === 'raise'
      ? 'animate-gun-raise'
      : gunAnim === 'rack'
        ? 'animate-gun-rack'
        : gunAnim === 'recoil'
          ? 'animate-gun-recoil'
          : '';

  const showAfsinSprite =
    stage !== 'shot_white' && stage !== 'shot_silence';

  return (
    <div
      data-testid="boss-finale-decision"
      className={`fixed inset-0 z-[60] overflow-hidden bg-black flex flex-col items-center justify-center select-none ${
        tremor ? 'animate-screen-shake' : ''
      }`}
    >
      {/* Dimmed, quiet Halı Saha atmosphere */}
      <img
        src="/halisaha.jpg"
        alt="Halı Saha Sessizliği"
        className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-all duration-[1800ms] ${
          redStaticCleared
            ? 'brightness-[0.26] saturate-50'
            : stage === 'fleeing'
              ? 'brightness-[0.08] blur-sm'
              : 'brightness-[0.18] contrast-125'
        }`}
      />

      {/* Red static veil that peacefully dissolves on true Pacifist forgive */}
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-[1600ms] ${
          redStaticCleared ? 'opacity-0' : 'opacity-45'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(127,29,29,0.22) 0%, rgba(0,0,0,0.92) 82%)',
        }}
      />

      {redStaticCleared && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-[1600ms]"
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(251,191,36,0.14) 0%, rgba(9,9,11,0.88) 80%)',
          }}
        />
      )}

      {!redStaticCleared && (
        <div className="absolute inset-0 vhs-scanlines opacity-35 pointer-events-none" />
      )}

      {/* Center-gliding damaged/fallen Afşin sprite */}
      {showAfsinSprite && (
        <div
          data-testid="boss-finale-afsin"
          className={`relative z-20 h-[72vh] max-h-[82dvh] flex items-end justify-center pointer-events-none animate-afsin-center-glide transition-all duration-[1600ms] ${
            stage === 'forgive_pacifist' || stage === 'forgive_bitter' || stage === 'fleeing'
              ? 'opacity-35 scale-95'
              : 'opacity-100'
          }`}
        >
          <img
            src="/afsin_dusmus.png"
            alt="Afşin"
            style={{
              height: '100%',
              width: 'auto',
              objectFit: 'contain',
              transform: silenceZoom ? 'scale(1.08)' : 'scale(1)',
              transition: 'transform 1000ms ease-in, filter 1400ms ease',
              filter: redStaticCleared
                ? 'drop-shadow(0 0 28px rgba(251,191,36,0.25)) saturate(0.55)'
                : 'drop-shadow(0 0 32px rgba(220,38,38,0.45))',
            }}
          />
        </div>
      )}

      {/* Right-Bottom Gun Layer (flush right: 0, bottom: 0) when player chooses SIK with ammo > 0 */}
      {gunAnim !== 'hidden' && stage !== 'shot_silence' && (
        <div
          className={gunAnimClass}
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: '62vw',
            maxWidth: '720px',
            zIndex: 35,
            pointerEvents: 'none',
            transformOrigin: 'right bottom',
          }}
        >
          {muzzleFlash && (
            <div
              className="absolute left-[14%] top-[12%] w-36 h-36 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,250,220,1) 0%, rgba(251,191,36,0.9) 32%, rgba(239,68,68,0.45) 60%, rgba(0,0,0,0) 80%)',
                filter: 'blur(3px)',
              }}
            />
          )}
          <img
            src="/el_silah.png"
            alt="El ve silah"
            data-testid="boss-finale-gun"
            style={{
              display: 'block',
              width: '100%',
              height: 'auto',
              objectFit: 'contain',
              objectPosition: 'right bottom',
              pointerEvents: 'none',
            }}
          />
        </div>
      )}

      {/* Afşin Final Emotional / Bitter / Empty-Trigger Line */}
      {afsinLine && stage !== 'shot_white' && stage !== 'shot_silence' && (
        <div
          data-testid="boss-finale-line"
          className={`fixed left-1/2 -translate-x-1/2 z-40 w-[min(90vw,640px)] px-4 py-2.5 text-center backdrop-blur-sm border transition-all duration-700 ${
            stage === 'choosing' ? 'bottom-[74px]' : 'bottom-8'
          } ${
            stage === 'forgive_pacifist'
              ? 'bg-zinc-950/88 border-amber-400/50 text-amber-100'
              : 'bg-zinc-950/92 border-red-700/70 text-zinc-100'
          }`}
        >
          <p className="font-mono-tech text-[9.5px] tracking-[0.26em] text-zinc-400 mb-1">
            AFŞİN
          </p>
          <p className="text-xs sm:text-sm leading-relaxed font-medium">
            {afsinLine}
          </p>
        </div>
      )}

      {/* 3 Stark, High-Contrast Final Choice Buttons at Bottom Center */}
      {stage === 'choosing' && (
        <div
          data-testid="boss-finale-choices"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center justify-center gap-3 px-4"
        >
          <button
            type="button"
            data-testid="boss-choice-forgive"
            onClick={handleForgive}
            className="min-w-[116px] sm:min-w-[136px] px-4 py-2.5 bg-zinc-950/92 hover:bg-zinc-100 hover:text-zinc-950 border-2 border-zinc-200 text-zinc-100 font-display text-base sm:text-lg font-extrabold tracking-[0.18em] transition-colors cursor-pointer shadow-[0_8px_28px_rgba(0,0,0,0.85)]"
          >
            BAĞIŞLA
          </button>

          <button
            type="button"
            data-testid="boss-choice-flee"
            onClick={handleFlee}
            className="min-w-[116px] sm:min-w-[136px] px-4 py-2.5 bg-zinc-950/92 hover:bg-zinc-800 border-2 border-zinc-500 text-zinc-200 font-display text-base sm:text-lg font-extrabold tracking-[0.18em] transition-colors cursor-pointer shadow-[0_8px_28px_rgba(0,0,0,0.85)]"
          >
            KAÇ
          </button>

          <button
            type="button"
            data-testid="boss-choice-shoot"
            disabled={emptyTriggerUsed}
            onClick={handleShoot}
            className={`min-w-[116px] sm:min-w-[136px] px-4 py-2.5 border-2 font-display text-base sm:text-lg font-extrabold tracking-[0.18em] transition-colors shadow-[0_8px_28px_rgba(0,0,0,0.85)] ${
              emptyTriggerUsed
                ? 'bg-zinc-950/70 border-zinc-800 text-zinc-600 cursor-not-allowed line-through'
                : 'bg-red-950/95 hover:bg-red-700 border-red-400 text-white cursor-pointer'
            }`}
          >
            SIK
          </button>
        </div>
      )}

      {/* White Flash on SIK */}
      {stage === 'shot_white' && (
        <div
          data-testid="boss-finale-white-flash"
          className="fixed inset-0 z-[80] bg-white pointer-events-none"
        />
      )}

      {/* Cold Heavy Pitch-Black Silence after SIK */}
      {stage === 'shot_silence' && (
        <div
          data-testid="boss-finale-cold-silence"
          className="fixed inset-0 z-[80] bg-black flex flex-col items-center justify-center gap-2 pointer-events-none"
        >
          <p className="font-mono-tech text-xs sm:text-sm text-red-500 tracking-[0.28em]">
            AFŞİN · 0 BPM · [SİNYAL PARÇALANDI]
          </p>
        </div>
      )}
    </div>
  );
};
