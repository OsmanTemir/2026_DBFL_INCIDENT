import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Flashlight, Hand, KeyRound, ShieldOff, Crosshair } from 'lucide-react';
import type {
  AchievementId,
  ConfrontationState,
  DynamicMatchCodes,
  EmotionMode,
  SquadMemberState,
} from '../types/game';
import {
  buildInterrogationResult,
  CONFRONTATION_OPENING_LINES,
  CONFRONTATION_PARANOIA_OPENING,
  type InterrogationTestId,
} from '../data/confrontationData';
import {
  generateQtePosition,
  getConfrontationSpritePath,
  shouldTriggerMimicQte,
} from '../game/engine';
import { audioEngine } from '../utils/audioEngine';

export type ConfrontationShotOutcome =
  | 'mimic'
  | 'real'
  | 'mimic_qte_win'
  | 'mimic_qte_fail';

interface ConfrontationOverlayProps {
  confrontation: ConfrontationState;
  member: SquadMemberState;
  ammo: number;
  codes: DynamicMatchCodes;
  paranoiaMode: boolean;
  forceQte?: boolean;
  onUnlockAchievement?: (id: AchievementId) => void;
  onForgive: () => void;
  onShotResult: (outcome: ConfrontationShotOutcome) => void;
}

type ConfrontStage = 'opening' | 'interrogate' | 'forgiving' | 'firing';
type GunAnimState = 'raise' | 'idle' | 'rack' | 'recoil' | 'lower';
type BlastOverlayMode =
  | 'none'
  | 'white_flash'
  | 'dark_silence'
  | 'mimic_glitch'
  | 'qte_fail_crimson';
type QtePhase = 'idle' | 'active' | 'won' | 'failed';

export const ConfrontationOverlay: React.FC<ConfrontationOverlayProps> = ({
  confrontation,
  member,
  ammo,
  codes,
  paranoiaMode,
  forceQte = false,
  onUnlockAchievement,
  onForgive,
  onShotResult,
}) => {
  const { targetId, isMimic, sceneImage, sceneTitle } = confrontation;

  const initialOpeningLine = useMemo(() => {
    if (paranoiaMode) {
      return CONFRONTATION_PARANOIA_OPENING[targetId];
    }
    const pool = CONFRONTATION_OPENING_LINES[targetId];
    return pool[Math.floor(Math.random() * pool.length)];
  }, [targetId, paranoiaMode]);

  const [stage, setStage] = useState<ConfrontStage>('opening');
  const [expression, setExpression] = useState<'sorgulayici' | 'korku' | 'dehset'>('sorgulayici');
  const [dialogueText, setDialogueText] = useState<string>(initialOpeningLine);
  const [dialogueEmotion, setDialogueEmotion] = useState<EmotionMode>('tremble');
  const [clueNote, setClueNote] = useState<string | null>(null);
  const [testedIds, setTestedIds] = useState<InterrogationTestId[]>([]);
  const [liveBpm, setLiveBpm] = useState<number>(Math.max(108, member.bpm + 22));
  const [displayedAmmo, setDisplayedAmmo] = useState<number>(ammo);

  const [gunAnim, setGunAnim] = useState<GunAnimState>('raise');
  const [isFiring, setIsFiring] = useState(false);
  const [silenceZoom, setSilenceZoom] = useState(false);
  const [muzzleFlash, setMuzzleFlash] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [eyeRedStatic, setEyeRedStatic] = useState(false);
  const [blastOverlay, setBlastOverlay] = useState<BlastOverlayMode>('none');
  const [showMimicFlashSprite, setShowMimicFlashSprite] = useState(false);
  const [hideCharacter, setHideCharacter] = useState(false);

  // Rare 15% Afşin QTE ambush state (mimic only)
  const [qtePhase, setQtePhase] = useState<QtePhase>('idle');
  const [qtePos, setQtePos] = useState<{ xPct: number; yPct: number }>({ xPct: 50, yPct: 48 });
  const [qteFlashGlitch, setQteFlashGlitch] = useState(false);

  // Refs for millisecond sync, single-trigger lock, and complete cleanup
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const hasTriggeredRef = useRef(false);
  const qteTriggeredRef = useRef(false);
  const qteResolvedRef = useRef(false);
  const qteFailTimerRef = useRef<number | null>(null);
  const usedFallbackAudioRef = useRef(false);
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
    if (qteFailTimerRef.current !== null) {
      window.clearTimeout(qteFailTimerRef.current);
      qteFailTimerRef.current = null;
    }
  }, []);

  // Preload /silah_sesi.mp3 immediately when confrontation opens (zero Android WebView latency)
  useEffect(() => {
    mountedRef.current = true;
    const gunAudio = new Audio('/silah_sesi.mp3');
    gunAudio.preload = 'auto';
    gunAudio.volume = 1;
    try {
      gunAudio.load();
    } catch {
      // Ignore if load blocked; fallback handles playback
    }
    audioRef.current = gunAudio;

    const raiseDone = window.setTimeout(() => {
      if (mountedRef.current) {
        setGunAnim((prev) => (prev === 'raise' ? 'idle' : prev));
      }
    }, 380);
    timersRef.current.push(raiseDone);

    return () => {
      mountedRef.current = false;
      clearAllTimers();
      if (audioRef.current) {
        try {
          audioRef.current.pause();
          audioRef.current.onended = null;
          audioRef.current.ontimeupdate = null;
          audioRef.current.src = '';
        } catch {
          // Safe cleanup
        }
        audioRef.current = null;
      }
    };
  }, [clearAllTimers]);

  // Subtle speech blip on dialogue change
  useEffect(() => {
    if (!isFiring && stage !== 'forgiving') {
      audioEngine.playSpeechBlip(targetId, dialogueEmotion, isMimic && dialogueEmotion === 'glitch');
    }
  }, [dialogueText, dialogueEmotion, isFiring, isMimic, stage, targetId]);

  const handleOpenInterrogate = () => {
    if (isFiring || stage === 'forgiving') return;
    audioEngine.unlock();
    audioEngine.playClick();
    setStage('interrogate');
    setExpression('korku');
    setLiveBpm(148 + Math.floor(Math.random() * 19)); // 148..166 BPM
    setDialogueEmotion('panic');
    setDialogueText(
      `${member.name}: "N-ne soracaksan sor Osman, acele et... indir şunu yüzümden!"`
    );
    setClueNote('3 kısa testten dilediğini seç — fiziksel tepki ve parola tutarlılığını izle.');
  };

  const handleRunTest = (testId: InterrogationTestId) => {
    if (isFiring || stage === 'forgiving') return;
    audioEngine.unlock();
    audioEngine.playClick();

    const result = buildInterrogationResult(targetId, testId, isMimic, codes);
    setTestedIds((prev) => (prev.includes(testId) ? prev : [...prev, testId]));
    setDialogueText(result.text);
    setDialogueEmotion(result.emotion);
    setLiveBpm(result.bpmSpike);
    setClueNote(result.clueNote);

    if (result.redStaticFlash) {
      audioEngine.playStaticGlitch();
      setEyeRedStatic(true);
      scheduleTimer(() => setEyeRedStatic(false), 180);
    } else if (testId === 'flashlight') {
      audioEngine.playFlashBurst();
    }
  };

  const handleForgive = () => {
    if (isFiring || stage === 'forgiving') return;
    audioEngine.unlock();
    audioEngine.playClick();
    setStage('forgiving');
    setGunAnim('lower');
    scheduleTimer(() => {
      onForgive();
    }, 300);
  };

  // QTE Failed (0.95s window expired): Afşin knocks weapon aside, 1 bullet wasted, flees into darkness
  const resolveQteFail = useCallback(() => {
    if (qteResolvedRef.current) return;
    qteResolvedRef.current = true;
    if (qteFailTimerRef.current !== null) {
      window.clearTimeout(qteFailTimerRef.current);
      qteFailTimerRef.current = null;
    }

    setQtePhase('failed');
    setDisplayedAmmo((prev) => Math.max(0, prev - 1));
    setGunAnim('lower');
    setScreenShake(true);
    setBlastOverlay('qte_fail_crimson');
    audioEngine.playMuffledImpact();
    audioEngine.playStaticGlitch();

    scheduleTimer(() => setScreenShake(false), 500);
    scheduleTimer(() => {
      onShotResult('mimic_qte_fail');
    }, 760);
  }, [onShotResult, scheduleTimer]);

  // QTE Triggered at exact 0.94s (right as slide rack ends)
  const triggerMimicQteAmbush = useCallback(() => {
    if (qteTriggeredRef.current || hasTriggeredRef.current) return;
    qteTriggeredRef.current = true;

    const audio = audioRef.current;
    if (audio) {
      try {
        audio.ontimeupdate = null;
        audio.pause();
      } catch {
        // Safe pause
      }
    }

    audioEngine.playStaticGlitch();
    setQtePos(generateQtePosition());
    setQtePhase('active');
    setQteFlashGlitch(true);
    setScreenShake(true);
    setLiveBpm(195);

    scheduleTimer(() => setQteFlashGlitch(false), 180);
    scheduleTimer(() => setScreenShake(false), 260);

    // Exact 0.95s (950ms) reaction window
    qteFailTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      resolveQteFail();
    }, 950);
  }, [resolveQteFail, scheduleTimer]);

  // Player tapped [ATEŞ!] inside 0.95s QTE window -> instant 1.94s gunshot blast!
  const handleQteFire = useCallback(() => {
    if (qtePhase !== 'active' || qteResolvedRef.current) return;
    qteResolvedRef.current = true;
    hasTriggeredRef.current = true;

    if (qteFailTimerRef.current !== null) {
      window.clearTimeout(qteFailTimerRef.current);
      qteFailTimerRef.current = null;
    }

    audioEngine.unlock();
    const audio = audioRef.current;
    if (audio && !usedFallbackAudioRef.current && !audioEngine.isMuted()) {
      try {
        audio.currentTime = 1.94;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            audioEngine.playGunShotFallback();
          });
        }
      } catch {
        audioEngine.playGunShotFallback();
      }
    } else if (!audioEngine.isMuted()) {
      audioEngine.playGunShotFallback();
    }

    setQtePhase('won');
    setDisplayedAmmo((prev) => Math.max(0, prev - 1));
    setGunAnim('recoil');
    setMuzzleFlash(true);
    setScreenShake(true);
    setBlastOverlay('white_flash');
    onUnlockAchievement?.('tetik_parmagi');

    scheduleTimer(() => setMuzzleFlash(false), 95);
    scheduleTimer(() => setBlastOverlay('none'), 160);
    scheduleTimer(() => setScreenShake(false), 450);
    scheduleTimer(() => {
      onShotResult('mimic_qte_win');
    }, 680);
  }, [onShotResult, onUnlockAchievement, qtePhase, scheduleTimer]);

  const triggerBlast = useCallback(() => {
    // Strictly single-shot lock so timeupdate and fallback timer NEVER double-fire
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;

    if (usedFallbackAudioRef.current) {
      audioEngine.playGunShotFallback();
    }

    setDisplayedAmmo((prev) => Math.max(0, prev - 1));
    setGunAnim('recoil');
    setMuzzleFlash(true);
    setScreenShake(true);

    scheduleTimer(() => setMuzzleFlash(false), 90);
    scheduleTimer(() => setScreenShake(false), 450);

    if (isMimic) {
      // Scenario 1: Target was disguised Afşin (Mimic)
      audioEngine.playStaticGlitch();
      setBlastOverlay('mimic_glitch');
      setShowMimicFlashSprite(true);
      scheduleTimer(() => setShowMimicFlashSprite(false), 180);
      scheduleTimer(() => {
        onShotResult('mimic');
      }, 680);
    } else {
      // Scenario 2: Target was REAL friend
      setBlastOverlay('white_flash');
      scheduleTimer(() => {
        setHideCharacter(true);
        setLiveBpm(0);
        setBlastOverlay('dark_silence');
        audioEngine.playFlatlineBeep(2.2);
      }, 200);
      // 200ms blinding white + 1350ms heavy dark silence (shell casing at 3.43s chimes naturally inside darkness)
      scheduleTimer(() => {
        onShotResult('real');
      }, 1550);
    }
  }, [isMimic, onShotResult, scheduleTimer]);

  const handleFire = () => {
    if (isFiring || stage === 'forgiving' || displayedAmmo <= 0) return;
    audioEngine.unlock();
    setIsFiring(true);
    setStage('firing');
    hasTriggeredRef.current = false;
    qteTriggeredRef.current = false;
    qteResolvedRef.current = false;
    usedFallbackAudioRef.current = false;

    // 15% chance for rare Afşin QTE ambush (STRICTLY mimic only — NEVER on real friends!)
    const willRunQte = isMimic && (forceQte || shouldTriggerMimicQte(true));

    const audio = audioRef.current;
    const startFallback = () => {
      if (usedFallbackAudioRef.current) return;
      usedFallbackAudioRef.current = true;
      audioEngine.playGunSlideFallback();
    };

    if (audio && !audioEngine.isMuted()) {
      try {
        audio.currentTime = 0;
        const onTimeUpdate = () => {
          if (willRunQte) {
            if (audio.currentTime >= 0.94) {
              audio.ontimeupdate = null;
              triggerMimicQteAmbush();
            }
          } else if (audio.currentTime >= 1.94) {
            audio.ontimeupdate = null;
            triggerBlast();
          }
        };
        audio.ontimeupdate = onTimeUpdate;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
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

    // Phase A (25ms): Immediate terror sprite + slide rack + 185 BPM
    scheduleTimer(() => {
      setExpression('dehset');
      setGunAnim('rack');
      setLiveBpm(185);
    }, 25);

    if (willRunQte) {
      // Exact 940ms fallback guarantee if audio timeupdate hasn't reached 0.94s yet
      scheduleTimer(() => {
        triggerMimicQteAmbush();
      }, 940);
      return;
    }

    // Phase A.2 (930ms -> 1940ms): Deathly silence vignette + slow tense zoom (1.00 -> 1.09)
    scheduleTimer(() => {
      setSilenceZoom(true);
    }, 930);

    // Phase B fallback (1950ms): Guaranteed blast trigger if audio timeupdate hasn't fired yet
    scheduleTimer(() => {
      triggerBlast();
    }, 1950);
  };

  const spriteSrc = getConfrontationSpritePath(targetId, expression);

  const renderAnimatedText = (text: string, emotion: EmotionMode) => {
    if (emotion === 'normal') return <span>{text}</span>;
    const cls =
      emotion === 'panic'
        ? 'char-panic'
        : emotion === 'glitch'
          ? 'char-glitch'
          : 'char-tremble';
    let charOffset = 0;
    const words = text.split(' ');
    return (
      <span>
        {words.map((word, wIdx) => {
          const wordStart = charOffset;
          charOffset += word.length + 1;
          return (
            <React.Fragment key={wIdx}>
              <span className="inline-block whitespace-nowrap">
                {Array.from(word).map((ch, cIdx) => (
                  <span
                    key={cIdx}
                    className={cls}
                    style={{ animationDelay: `${((wordStart + cIdx) % 6) * 28}ms` }}
                  >
                    {ch}
                  </span>
                ))}
              </span>
              {wIdx < words.length - 1 ? ' ' : null}
            </React.Fragment>
          );
        })}
      </span>
    );
  };

  const gunAnimClass =
    gunAnim === 'raise'
      ? 'animate-gun-raise'
      : gunAnim === 'rack'
        ? 'animate-gun-rack'
        : gunAnim === 'recoil'
          ? 'animate-gun-recoil'
          : gunAnim === 'lower'
            ? 'animate-gun-lower'
            : 'animate-gun-sway';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Klon Yüzleşmesi — ${member.name}`}
      data-testid="confrontation-overlay"
      className={`fixed inset-0 z-50 overflow-hidden bg-black select-none ${
        screenShake ? 'animate-screen-shake' : ''
      }`}
    >
      {/* Background: darkened & subtly blurred current room */}
      <img
        src={sceneImage}
        alt={sceneTitle}
        className="absolute inset-0 w-full h-full object-cover brightness-[0.35] blur-[2px] scale-105 pointer-events-none"
      />
      <div className="absolute inset-0 backdrop-blur-sm bg-black/30 pointer-events-none" />
      <div className="absolute inset-0 vhs-scanlines opacity-45 pointer-events-none" />

      {/* Deathly silence tightening dark vignette (930ms -> 1940ms) */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-1000"
        style={{
          background: silenceZoom
            ? 'radial-gradient(ellipse at 42% 48%, rgba(0,0,0,0.05) 18%, rgba(0,0,0,0.92) 82%)'
            : 'radial-gradient(ellipse at 45% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.72) 100%)',
        }}
      />

      {/* Top Compact Status Strip: Target + Live BPM + Remaining Rounds (safe-area top-4 clearance) */}
      {blastOverlay === 'none' && (
        <div
          data-testid="confrontation-top-bar"
          style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
          className="absolute inset-x-4 pt-1 z-40 flex items-center justify-between gap-2 pointer-events-none"
        >
          <div className="flex items-center gap-2 px-2.5 py-1 bg-zinc-950/88 border border-zinc-700/80 font-mono-tech text-[10px] sm:text-xs">
            <span className="text-red-400 font-bold tracking-wider">YÜZLEŞME</span>
            <span className="text-zinc-600">·</span>
            <span className="text-zinc-100 font-semibold">{member.name.toUpperCase()}</span>
            <span className="text-zinc-600">·</span>
            <span
              data-testid="confrontation-bpm"
              className={`font-bold ${
                liveBpm >= 145 ? 'text-red-400 animate-pulse' : 'text-amber-300'
              }`}
            >
              {liveBpm} BPM
            </span>
          </div>

          <div
            data-testid="confrontation-ammo"
            className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-950/88 border border-amber-500/50 font-mono-tech text-[10px] sm:text-xs text-amber-200"
          >
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
            <span>MERMİ:</span>
            <div className="flex items-center gap-1">
              {[0, 1].map((idx) => (
                <span
                  key={idx}
                  className={`inline-block w-2 h-3.5 border ${
                    idx < displayedAmmo
                      ? 'bg-amber-400 border-amber-200 shadow-[0_0_6px_rgba(251,191,36,0.7)]'
                      : 'bg-zinc-900 border-zinc-700 opacity-40'
                  }`}
                />
              ))}
            </div>
            <span className="font-bold">{displayedAmmo}/2</span>
          </div>
        </div>
      )}

      {/* Full-Body Transparent Character Layer (z-20) — swaps to lunging Afşin during rare QTE */}
      {!hideCharacter && (
        <div
          data-testid="confrontation-character-wrap"
          className={
            qtePhase === 'active'
              ? 'animate-afsin-qte-lunge'
              : qtePhase === 'won'
                ? 'animate-afsin-knockback'
                : 'animate-confront-slide-in'
          }
          style={{
            position: 'absolute',
            bottom: 0,
            left: qtePhase === 'active' || qtePhase === 'won' ? '50%' : '42%',
            transform: 'translateX(-50%)',
            height: '92%',
            maxHeight: '92vh',
            zIndex: qtePhase === 'active' ? 35 : 20,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <img
            src={
              qtePhase === 'active' || qtePhase === 'won' || qtePhase === 'failed'
                ? '/afsin_saldiri.png'
                : spriteSrc
            }
            alt={
              qtePhase === 'active' || qtePhase === 'won'
                ? 'Afşin Saldırısı!'
                : `${member.name} (${expression})`
            }
            data-testid="confrontation-sprite"
            data-expression={qtePhase === 'active' ? 'afsin_qte' : expression}
            style={{
              height: '100%',
              maxHeight: '92vh',
              width: 'auto',
              objectFit: 'contain',
              objectPosition: 'bottom center',
              pointerEvents: 'none',
              transform:
                qtePhase === 'idle' && silenceZoom ? 'scale(1.09)' : 'scale(1)',
              transformOrigin: 'center 35%',
              transition: 'transform 1000ms ease-in',
              filter:
                qtePhase === 'active'
                  ? 'drop-shadow(0 0 28px rgba(239,68,68,0.95)) contrast(1.25)'
                  : eyeRedStatic
                    ? 'drop-shadow(0 0 18px rgba(239,68,68,0.95)) contrast(1.4) saturate(1.8)'
                    : 'drop-shadow(0 10px 28px rgba(0,0,0,0.85))',
            }}
          />

          {/* 180ms Red Static Glitch Line over mimic eyes on Flashlight Test */}
          {eyeRedStatic && (
            <div
              data-testid="confrontation-eye-glitch"
              className="absolute inset-x-0 top-[18%] h-14 bg-red-600/45 border-y-2 border-red-400 mix-blend-screen animate-screen-shake pointer-events-none"
            />
          )}
        </div>
      )}

      {/* Rare 15% QTE Red/White Ambush Glitch Burst */}
      {qteFlashGlitch && (
        <div
          data-testid="confrontation-qte-glitch"
          className="fixed inset-0 z-[65] pointer-events-none bg-gradient-to-b from-red-600/80 via-white/75 to-red-900/85 mix-blend-screen"
        />
      )}

      {/* Rare 15% QTE [ATEŞ!] 0.95s Button with Shrinking Crimson Countdown Ring */}
      {qtePhase === 'active' && (
        <div
          data-testid="confrontation-qte-container"
          style={{
            left: `${qtePos.xPct}%`,
            top: `${qtePos.yPct}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className="fixed z-[85] pointer-events-auto"
        >
          <button
            type="button"
            data-testid="confrontation-qte-fire-btn"
            onClick={handleQteFire}
            className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center bg-red-600 hover:bg-red-500 active:scale-95 border-2 border-white text-white font-display text-xl sm:text-2xl font-black tracking-wider shadow-[0_0_38px_rgba(239,68,68,0.95)] cursor-pointer focus-visible:outline-none"
          >
            <svg
              viewBox="0 0 92 92"
              className="absolute -inset-2 w-[calc(100%+16px)] h-[calc(100%+16px)] -rotate-90 pointer-events-none"
            >
              <circle
                cx="46"
                cy="46"
                r="40"
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="5"
              />
              <circle
                cx="46"
                cy="46"
                r="40"
                fill="none"
                stroke="#ef4444"
                strokeWidth="5.5"
                strokeDasharray="251.2"
                strokeDashoffset="0"
                strokeLinecap="round"
                className="animate-qte-ring"
              />
            </svg>
            <span className="relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              [ATEŞ!]
            </span>
          </button>
        </div>
      )}

      {/* Right-Bottom Gun Layer (z-30): flush right: 0, bottom: 0 with ZERO gap */}
      <div
        className={gunAnimClass}
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: '62vw',
          maxWidth: '720px',
          zIndex: 30,
          pointerEvents: 'none',
          transformOrigin: 'right bottom',
        }}
      >
        {/* 90ms Warm Muzzle Light Flare at Barrel Tip */}
        {muzzleFlash && (
          <div
            data-testid="confrontation-muzzle-flash"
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
          data-testid="confrontation-gun"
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

      {/* Bottom-Left Compact Dialogue & 3 Action Controls (z-40) — hidden during firing */}
      {!isFiring && stage !== 'forgiving' && (
        <div
          data-testid="confrontation-panel"
          className="absolute left-3 bottom-2.5 z-40 w-[56%] max-w-[445px] bg-zinc-950/92 border border-zinc-700/90 p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.9)] flex flex-col gap-2"
        >
          {/* Dialogue Speech Box */}
          <div className="min-h-[44px]">
            <div className="flex items-center justify-between font-mono-tech text-[9px] text-zinc-400 tracking-wider mb-0.5">
              <span className="text-zinc-200 font-bold">{member.name.toUpperCase()}</span>
              <span>{stage === 'interrogate' ? 'SORGULAMA AKTİF' : sceneTitle.toUpperCase()}</span>
            </div>
            <p
              data-testid="confrontation-dialogue"
              className="text-xs sm:text-sm text-zinc-100 leading-snug"
            >
              {renderAnimatedText(dialogueText, dialogueEmotion)}
            </p>
            {clueNote && (
              <p className="mt-1 font-mono-tech text-[9.5px] text-amber-300/95 leading-tight">
                {clueNote}
              </p>
            )}
          </div>

          {/* 3 Interrogation Test Buttons when in 'interrogate' stage */}
          {stage === 'interrogate' && (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="test-hands-btn"
                onClick={() => handleRunTest('hands')}
                className={`px-1.5 py-1.5 border font-mono-tech text-[9.5px] sm:text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  testedIds.includes('hands')
                    ? 'bg-zinc-900 border-emerald-500/60 text-emerald-300'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-amber-500/70 text-amber-200'
                }`}
              >
                <Hand className="w-3 h-3 shrink-0" />
                <span className="truncate">Ellerini Göster</span>
              </button>

              <button
                type="button"
                data-testid="test-flashlight-btn"
                onClick={() => handleRunTest('flashlight')}
                className={`px-1.5 py-1.5 border font-mono-tech text-[9.5px] sm:text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  testedIds.includes('flashlight')
                    ? 'bg-zinc-900 border-emerald-500/60 text-emerald-300'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-amber-500/70 text-amber-200'
                }`}
              >
                <Flashlight className="w-3 h-3 shrink-0" />
                <span className="truncate">Gözüne Fener</span>
              </button>

              <button
                type="button"
                data-testid="test-password-btn"
                onClick={() => handleRunTest('password')}
                className={`px-1.5 py-1.5 border font-mono-tech text-[9.5px] sm:text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  testedIds.includes('password')
                    ? 'bg-zinc-900 border-emerald-500/60 text-emerald-300'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-amber-500/70 text-amber-200'
                }`}
              >
                <KeyRound className="w-3 h-3 shrink-0" />
                <span className="truncate">Parolayı Söyle</span>
              </button>
            </div>
          )}

          {/* Primary 3 Action Buttons: SORGULA / BAĞIŞLA / SIK */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-testid="confront-interrogate-btn"
              onClick={handleOpenInterrogate}
              disabled={stage === 'interrogate'}
              className={`px-2 py-2 border font-display text-sm sm:text-base font-bold tracking-wider flex items-center justify-center gap-1.5 transition-colors ${
                stage === 'interrogate'
                  ? 'bg-amber-950/60 border-amber-500/60 text-amber-300 cursor-default'
                  : 'bg-amber-950/80 hover:bg-amber-900/90 border-amber-500 text-amber-100 cursor-pointer'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              SORGULA
            </button>

            <button
              type="button"
              data-testid="confront-forgive-btn"
              onClick={handleForgive}
              className="px-2 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-500 text-zinc-100 font-display text-sm sm:text-base font-bold tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShieldOff className="w-3.5 h-3.5 text-zinc-300" />
              BAĞIŞLA
            </button>

            <button
              type="button"
              data-testid="confront-fire-btn"
              onClick={handleFire}
              disabled={displayedAmmo <= 0}
              className="px-2 py-2 bg-red-900/90 hover:bg-red-700 disabled:opacity-40 border border-red-400 text-white font-display text-sm sm:text-base font-extrabold tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-[0_0_16px_rgba(220,38,38,0.45)]"
            >
              <Crosshair className="w-3.5 h-3.5" />
              SIK
            </button>
          </div>
        </div>
      )}

      {/* Scenario 1: Mimic Neutralized VHS Red-Black Glitch Burst + 180ms /afsin_yakin.png */}
      {blastOverlay === 'mimic_glitch' && (
        <div
          data-testid="confrontation-mimic-glitch"
          className="fixed inset-0 z-[70] pointer-events-none flex items-center justify-center bg-red-950/75 animate-vhs-glitch-burst"
        >
          <div className="absolute inset-0 vhs-scanlines opacity-90" />
          <div className="absolute inset-x-0 top-[25%] h-8 bg-red-600/60 mix-blend-screen" />
          <div className="absolute inset-x-0 bottom-[30%] h-12 bg-black/85" />
          {showMimicFlashSprite && (
            <img
              src="/afsin_yakin.png"
              alt="Afşin Taklitçi Paraziti"
              className="h-[88%] w-auto object-contain contrast-200 brightness-125 drop-shadow-[0_0_32px_rgba(239,68,68,0.95)]"
            />
          )}
        </div>
      )}

      {/* Scenario 2A: 200ms Blinding Pure White Flash */}
      {blastOverlay === 'white_flash' && (
        <div
          data-testid="confrontation-white-flash"
          className="fixed inset-0 z-[70] bg-white pointer-events-none"
        />
      )}

      {/* Scenario 2B: Heavy Pitch-Black Silence (shell casing rings naturally inside) */}
      {blastOverlay === 'dark_silence' && (
        <div
          data-testid="confrontation-dark-silence"
          className="fixed inset-0 z-[70] bg-black flex flex-col items-center justify-center pointer-events-none"
        >
          <p className="font-mono-tech text-xs sm:text-sm text-red-500 tracking-[0.28em] animate-pulse">
            {member.name.toUpperCase()} · 0 BPM · [SİNYAL KESİLDİ]
          </p>
        </div>
      )}

      {/* QTE Failed: Afşin knocks gun away & vanishes in crimson darkness */}
      {blastOverlay === 'qte_fail_crimson' && (
        <div
          data-testid="confrontation-qte-fail"
          className="fixed inset-0 z-[75] bg-red-950/90 flex flex-col items-center justify-center pointer-events-none"
        >
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-red-200 tracking-[0.2em]">
            SİLAH SAVRULDU!
          </p>
          <p className="mt-1 font-mono-tech text-xs text-red-300/90">
            1 MERMİ BOŞA GİTTİ — AFŞİN KARANLIĞA KAÇTI
          </p>
        </div>
      )}
    </div>
  );
};
