import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Battery,
  Cpu,
  Radio,
  Shield,
  Skull,
  Zap,
} from 'lucide-react';
import type {
  AchievementId,
  BossFinaleResult,
  SquadMemberId,
  SquadMemberState,
} from '../types/game';
import { getBossDefenseDuration, willHelpInBoss } from '../game/engine';
import { AssetVisual } from './AssetVisual';
import { BossFinaleDecision } from './BossFinaleDecision';
import { audioEngine } from '../utils/audioEngine';

interface HalisaBossArenaProps {
  squad: Record<SquadMemberId, SquadMemberState>;
  initialBattery: number;
  ammo: number;
  hasShotRealFriend: boolean;
  initialStage?: 'defend' | 'decision';
  onUnlockAchievement?: (id: AchievementId) => void;
  onVictory: (result: BossFinaleResult) => void;
  onDefeat: () => void;
}

type BossPhaseState = 'defend' | 'counter' | 'fallen' | 'rising' | 'finale_decision';

interface Bullet {
  id: number;
  kind: 'beam' | 'shadow' | 'arrow';
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  r: number;
  age: number;
  telegraphDuration: number; // for beams
  life: number;
}

const BOX_W = 320;
const BOX_H = 220;
const PLAYER_R = 7;

export const HalisaBossArena: React.FC<HalisaBossArenaProps> = ({
  squad,
  initialBattery,
  ammo,
  hasShotRealFriend,
  initialStage = 'defend',
  onUnlockAchievement,
  onVictory,
  onDefeat,
}) => {
  const ebubekirHelps = willHelpInBoss(squad.ebubekir);
  const sefaHelps = willHelpInBoss(squad.sefa);
  const keremHelps = willHelpInBoss(squad.kerem);

  const ebubekirRefused = squad.ebubekir.alive && !ebubekirHelps;
  const sefaRefused = squad.sefa.alive && !sefaHelps;
  const keremRefused = squad.kerem.alive && !keremHelps;
  const isHardcoreSolo = !ebubekirHelps && !sefaHelps && !keremHelps;

  const defenseDuration = useMemo(
    () => getBossDefenseDuration(sefaHelps),
    [sefaHelps]
  );

  const [phase, setPhase] = useState<1 | 2 | 3>(initialStage === 'decision' ? 3 : 1);
  const [phaseState, setPhaseState] = useState<BossPhaseState>(
    initialStage === 'decision' ? 'finale_decision' : 'defend'
  );
  const [hudFadingOut, setHudFadingOut] = useState(initialStage === 'decision');
  const [hp, setHp] = useState<number>(() => Math.max(45, Math.round(initialBattery)));
  const [bpm, setBpm] = useState<number>(138);
  const [timeLeft, setTimeLeft] = useState<number>(defenseDuration);
  const [whiteFlash, setWhiteFlash] = useState(false);
  const [shakeHit, setShakeHit] = useState(false);
  const [assistBanner, setAssistBanner] = useState<string>(() => {
    if (sefaHelps) {
      return `SEFA ANALİZİ: Projektör şarjı ${defenseDuration} saniyeye düştü! Kırmızı şeritlerden kaç!`;
    }
    if (ebubekirRefused || sefaRefused || keremRefused) {
      return 'GÜVEN KAYBI: Ekip arkadaşların bu turda risk almayı reddediyor...';
    }
    if (isHardcoreSolo) {
      return 'TEK HAYATTA KALAN — KİMSE YARDIMA GELMİYOR!';
    }
    return 'AŞAMA 1/3: Sinyal kalbini joystick ile koru!';
  });

  // Mutable simulation refs (zero 60Hz setState!)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef({ x: BOX_W / 2, y: BOX_H / 2, invuln: 0 });
  const bulletsRef = useRef<Bullet[]>([]);
  const nextBulletIdRef = useRef(1);
  const hpRef = useRef(Math.max(45, Math.round(initialBattery)));
  const phaseRef = useRef<1 | 2 | 3>(initialStage === 'decision' ? 3 : 1);
  const phaseStateRef = useRef<BossPhaseState>(
    initialStage === 'decision' ? 'finale_decision' : 'defend'
  );
  const shieldReadyRef = useRef<boolean>(ebubekirHelps);
  const slowTimerRef = useRef<number>(0);
  const keremTriggeredRef = useRef<boolean>(false);
  const endedRef = useRef(false);

  // Mandatory Virtual Joystick refs + keyboard fallback
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyActiveRef = useRef(false);
  const joyVecRef = useRef({ vx: 0, vy: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    phaseStateRef.current = phaseState;
  }, [phaseState]);

  // Refreshed shields & Kerem slow trigger per phase
  useEffect(() => {
    if (phaseState === 'defend') {
      shieldReadyRef.current = ebubekirHelps && phase <= 2;
      keremTriggeredRef.current = false;
      slowTimerRef.current = 0;
      bulletsRef.current = [];
      playerRef.current = { x: BOX_W / 2, y: BOX_H / 2, invuln: 0.5 };
      setTimeLeft(defenseDuration);

      if (phase === 2) {
        setAssistBanner(
          ebubekirHelps
            ? 'AŞAMA 2/3: Ebubekir kalkanı hazır! Afşin hızlandı!'
            : 'AŞAMA 2/3: Çift parazit şeritleri! Dikkatli ol!'
        );
      } else if (phase === 3) {
        setAssistBanner(
          'AŞAMA 3/3 — KARANLIK DAR GÖRÜŞ! SON PROJEKTÖR FLAŞI İÇİN DAYAN!'
        );
      }
    }
  }, [phase, phaseState, ebubekirHelps, defenseDuration]);

  // Keyboard support (WASD / Arrows + Space/Enter for counter flash)
  const triggerCounterFlash = useCallback(() => {
    if (phaseStateRef.current !== 'counter' || endedRef.current) return;

    audioEngine.playFlashBurst();
    setWhiteFlash(true);
    setPhaseState('fallen');
    phaseStateRef.current = 'fallen';
    bulletsRef.current = [];
    setAssistBanner(
      phaseRef.current < 3
        ? `PROJEKTÖR FLAŞI İSABET ETTİ! AFŞİN YERE ÇÖKTÜ (${phaseRef.current}/3)`
        : '3. PROJEKTÖR FLAŞI TAM İSABET! AFŞİN GERİ ÇEKİLİYOR!'
    );

    // 0.2s pure white screen flash
    window.setTimeout(() => {
      setWhiteFlash(false);
      if (phaseRef.current >= 3) {
        // 3rd flash landed -> smoothly silence & fade out ALL combat HUD
        setHudFadingOut(true);
      }
    }, 200);

    if (phaseRef.current >= 3) {
      // Transition cleanly into HUD-less 3-choice emotional finale
      window.setTimeout(() => {
        if (endedRef.current) return;
        setPhaseState('finale_decision');
        phaseStateRef.current = 'finale_decision';
      }, 950);
      return;
    }

    // 2.0s fallen duration -> red glitch rise -> next phase!
    window.setTimeout(() => {
      if (endedRef.current) return;

      audioEngine.playStaticGlitch();
      setPhaseState('rising');
      phaseStateRef.current = 'rising';
      setAssistBanner('DİKKAT! KIRMIZI PARAZİTLE YENİDEN AYAĞA KALKIYOR!');

      window.setTimeout(() => {
        if (endedRef.current) return;
        const nextP = (phaseRef.current + 1) as 2 | 3;
        setPhase(nextP);
        phaseRef.current = nextP;
        setPhaseState('defend');
        phaseStateRef.current = 'defend';
      }, 650);
    }, 2000);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(
          e.key
        )
      ) {
        keysRef.current.add(e.key);
      } else if ((e.key === ' ' || e.key === 'Enter') && phaseStateRef.current === 'counter') {
        e.preventDefault();
        triggerCounterFlash();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key);
    };
    const onBlur = () => {
      keysRef.current.clear();
      joyActiveRef.current = false;
      joyVecRef.current = { vx: 0, vy: 0 };
      setJoyKnob({ x: 0, y: 0 });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [triggerCounterFlash]);

  // Core 60fps Bullet-Hell Simulation & Canvas Renderer
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let spawnAccum = 0;
    let beamAccum = 0;
    let remainSec = defenseDuration;
    let lastDisplayedTenth = Math.round(defenseDuration * 10);

    const spawnShadowOrArrow = (curPhase: number) => {
      const speedMul = curPhase === 1 ? 1 : curPhase === 2 ? 1.24 : 1.48;
      const isArrow = Math.random() < 0.48;
      const side = Math.floor(Math.random() * 4);
      let sx = 0;
      let sy = 0;
      if (side === 0) {
        sx = Math.random() * BOX_W;
        sy = -8;
      } else if (side === 1) {
        sx = BOX_W + 8;
        sy = Math.random() * BOX_H;
      } else if (side === 2) {
        sx = Math.random() * BOX_W;
        sy = BOX_H + 8;
      } else {
        sx = -8;
        sy = Math.random() * BOX_H;
      }

      if (isArrow) {
        const dx = playerRef.current.x - sx;
        const dy = playerRef.current.y - sy;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const spd = (95 + Math.random() * 35) * speedMul;
        bulletsRef.current.push({
          id: nextBulletIdRef.current++,
          kind: 'arrow',
          x: sx,
          y: sy,
          vx: (dx / dist) * spd,
          vy: (dy / dist) * spd,
          w: 12,
          h: 12,
          r: 6,
          age: 0,
          telegraphDuration: 0,
          life: 4.5,
        });
      } else {
        // Halı Saha fence shadow shard
        const angle =
          Math.atan2(BOX_H / 2 - sy, BOX_W / 2 - sx) + (Math.random() - 0.5) * 0.9;
        const spd = (82 + Math.random() * 42) * speedMul;
        bulletsRef.current.push({
          id: nextBulletIdRef.current++,
          kind: 'shadow',
          x: sx,
          y: sy,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          w: 14,
          h: 14,
          r: 7,
          age: 0,
          telegraphDuration: 0,
          life: 5,
        });
      }
    };

    const spawnStaticBeam = (curPhase: number) => {
      const horizontal = Math.random() < 0.55;
      const thickness = curPhase === 3 ? 20 : 16;
      if (horizontal) {
        const y = 24 + Math.random() * (BOX_H - 48);
        bulletsRef.current.push({
          id: nextBulletIdRef.current++,
          kind: 'beam',
          x: 0,
          y,
          vx: 0,
          vy: 0,
          w: BOX_W,
          h: thickness,
          r: 0,
          age: 0,
          telegraphDuration: curPhase === 3 ? 0.62 : 0.78,
          life: curPhase === 3 ? 1.25 : 1.45,
        });
        if (sefaHelps) {
          setAssistBanner('SEFA UYARISI: YATAY PARAZİT ŞERİDİ — YUKARI/AŞAĞI KAÇ!');
        }
      } else {
        const x = 28 + Math.random() * (BOX_W - 56);
        bulletsRef.current.push({
          id: nextBulletIdRef.current++,
          kind: 'beam',
          x,
          y: 0,
          vx: 0,
          vy: 0,
          w: thickness,
          h: BOX_H,
          r: 0,
          age: 0,
          telegraphDuration: curPhase === 3 ? 0.62 : 0.78,
          life: curPhase === 3 ? 1.25 : 1.45,
        });
        if (sefaHelps) {
          setAssistBanner('SEFA UYARISI: DİKEY PARAZİT ŞERİDİ — SAĞA/SOLA KAÇ!');
        }
      }
    };

    const handlePlayerHit = () => {
      if (playerRef.current.invuln > 0 || endedRef.current) return;

      // Ebubekir Shield Assist: blocks first hit in Phase 1 / Phase 2
      if (shieldReadyRef.current) {
        shieldReadyRef.current = false;
        playerRef.current.invuln = 1.1;
        audioEngine.playPickup();
        setAssistBanner('EBUBEKİR ARAYA GİRDİ! İLK DARBE SIFIRLANDI!');
        return;
      }

      playerRef.current.invuln = 0.7;
      audioEngine.playBossHit();
      setShakeHit(true);
      window.setTimeout(() => setShakeHit(false), 240);

      const dmg = phaseRef.current === 3 ? 16 : 13;
      const nextHp = Math.max(0, hpRef.current - dmg);
      hpRef.current = nextHp;
      setHp(nextHp);
      setBpm((prev) => Math.min(175, prev + 8));

      if (nextHp <= 0) {
        endedRef.current = true;
        audioEngine.playJumpscare();
        onDefeat();
      }
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const curState = phaseStateRef.current;
      const curPhase = phaseRef.current;

      // 1. Update player movement via mandatory joystick or keyboard
      let vx = joyVecRef.current.vx;
      let vy = joyVecRef.current.vy;
      const keys = keysRef.current;
      if (keys.has('ArrowLeft') || keys.has('a')) vx -= 1;
      if (keys.has('ArrowRight') || keys.has('d')) vx += 1;
      if (keys.has('ArrowUp') || keys.has('w')) vy -= 1;
      if (keys.has('ArrowDown') || keys.has('s')) vy += 1;

      const len = Math.hypot(vx, vy);
      if (len > 1) {
        vx /= len;
        vy /= len;
      }

      const playerSpeed = 148;
      playerRef.current.x = Math.max(
        PLAYER_R + 4,
        Math.min(BOX_W - PLAYER_R - 4, playerRef.current.x + vx * playerSpeed * rawDt)
      );
      playerRef.current.y = Math.max(
        PLAYER_R + 4,
        Math.min(BOX_H - PLAYER_R - 4, playerRef.current.y + vy * playerSpeed * rawDt)
      );
      if (playerRef.current.invuln > 0) {
        playerRef.current.invuln = Math.max(0, playerRef.current.invuln - rawDt);
      }

      // 2. Defend phase simulation
      if (curState === 'defend' && !endedRef.current) {
        remainSec = Math.max(0, remainSec - rawDt);
        const tenth = Math.ceil(remainSec * 10);
        if (tenth !== lastDisplayedTenth) {
          lastDisplayedTenth = tenth;
          setTimeLeft(tenth / 10);
        }

        // Kerem EMF Slow Wave mid-phase
        if (
          keremHelps &&
          !keremTriggeredRef.current &&
          remainSec <= defenseDuration * 0.55
        ) {
          keremTriggeredRef.current = true;
          slowTimerRef.current = 3.5;
          audioEngine.playEmfTick(5);
          setAssistBanner('KEREM TELSİZ PARAZİTİ! AFŞİN MERMİLERİ YAVAŞLADI!');
        }

        if (slowTimerRef.current > 0) {
          slowTimerRef.current = Math.max(0, slowTimerRef.current - rawDt);
        }

        const timeScale = slowTimerRef.current > 0 ? 0.58 : 1;
        const simDt = rawDt * timeScale;

        const spawnInterval =
          curPhase === 1 ? 0.58 : curPhase === 2 ? 0.44 : 0.34;
        const beamInterval =
          curPhase === 1 ? 2.6 : curPhase === 2 ? 1.95 : 1.5;

        spawnAccum += simDt;
        beamAccum += simDt;
        if (spawnAccum >= spawnInterval) {
          spawnAccum = 0;
          spawnShadowOrArrow(curPhase);
        }
        if (beamAccum >= beamInterval) {
          beamAccum = 0;
          spawnStaticBeam(curPhase);
        }

        // Advance bullets & check collisions
        const surviving: Bullet[] = [];
        const px = playerRef.current.x;
        const py = playerRef.current.y;

        for (const b of bulletsRef.current) {
          b.age += simDt;
          if (b.age >= b.life) continue;

          if (b.kind === 'beam') {
            if (b.age >= b.telegraphDuration) {
              const hitX = px + PLAYER_R - 2 >= b.x && px - PLAYER_R + 2 <= b.x + b.w;
              const hitY = py + PLAYER_R - 2 >= b.y && py - PLAYER_R + 2 <= b.y + b.h;
              if (hitX && hitY) {
                handlePlayerHit();
              }
            }
          } else {
            b.x += b.vx * simDt;
            b.y += b.vy * simDt;
            // Fence shadows bounce once off arena walls
            if (b.kind === 'shadow') {
              if (b.x < 8 && b.vx < 0) b.vx = -b.vx;
              if (b.x > BOX_W - 8 && b.vx > 0) b.vx = -b.vx;
              if (b.y < 8 && b.vy < 0) b.vy = -b.vy;
              if (b.y > BOX_H - 8 && b.vy > 0) b.vy = -b.vy;
            }
            const dist = Math.hypot(px - b.x, py - b.y);
            if (dist <= PLAYER_R + b.r - 2) {
              handlePlayerHit();
              continue;
            }
          }
          surviving.push(b);
        }
        bulletsRef.current = surviving;

        if (remainSec <= 0) {
          bulletsRef.current = [];
          phaseStateRef.current = 'counter';
          setPhaseState('counter');
          audioEngine.playRadioOpen();
          setAssistBanner('PROJEKTÖR TAM ŞARJ! HEMEN "PROJEKTÖR FLAŞI PATLAT" TUŞUNA BAS!');
        }
      } else {
        remainSec = defenseDuration;
        lastDisplayedTenth = Math.round(defenseDuration * 10);
      }

      // 3. Render Canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, BOX_W, BOX_H);

        // Dark tactical pitch background
        ctx.fillStyle = '#07080a';
        ctx.fillRect(0, 0, BOX_W, BOX_H);

        // Subtle turf / radio grid lines
        ctx.strokeStyle =
          slowTimerRef.current > 0
            ? 'rgba(34, 211, 238, 0.14)'
            : 'rgba(113, 113, 122, 0.12)';
        ctx.lineWidth = 1;
        for (let gx = 32; gx < BOX_W; gx += 32) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, BOX_H);
          ctx.stroke();
        }
        for (let gy = 32; gy < BOX_H; gy += 32) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(BOX_W, gy);
          ctx.stroke();
        }

        // Draw Bullets
        for (const b of bulletsRef.current) {
          if (b.kind === 'beam') {
            if (b.age < b.telegraphDuration) {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
              ctx.fillRect(b.x, b.y, b.w, b.h);
              ctx.strokeStyle = 'rgba(248, 113, 113, 0.7)';
              ctx.setLineDash([6, 4]);
              ctx.strokeRect(b.x, b.y, b.w, b.h);
              ctx.setLineDash([]);
            } else {
              ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
              ctx.fillRect(b.x, b.y, b.w, b.h);
              ctx.fillStyle = 'rgba(254, 202, 202, 0.9)';
              if (b.w > b.h) {
                ctx.fillRect(b.x, b.y + b.h * 0.35, b.w, b.h * 0.3);
              } else {
                ctx.fillRect(b.x + b.w * 0.35, b.y, b.w * 0.3, b.h);
              }
            }
          } else if (b.kind === 'shadow') {
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.age * 5);
            ctx.fillStyle = '#18181b';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, -b.r - 2);
            ctx.lineTo(b.r + 1, 0);
            ctx.lineTo(0, b.r + 2);
            ctx.lineTo(-b.r - 1, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          } else {
            // Fake radio arrow
            const ang = Math.atan2(b.vy, b.vx);
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(ang);
            ctx.fillStyle = '#f87171';
            ctx.beginPath();
            ctx.moveTo(9, 0);
            ctx.lineTo(-6, -5);
            ctx.lineTo(-3, 0);
            ctx.lineTo(-6, 5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }

        // Draw Player Signal Heart / Node (White/Emerald)
        const blinkSkip =
          playerRef.current.invuln > 0 && Math.floor(now / 65) % 2 === 0;
        if (!blinkSkip) {
          const px = playerRef.current.x;
          const py = playerRef.current.y;

          // Ebubekir active shield ring
          if (shieldReadyRef.current) {
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px, py, PLAYER_R + 5, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Outer glow
          ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
          ctx.beginPath();
          ctx.arc(px, py, PLAYER_R + 3, 0, Math.PI * 2);
          ctx.fill();

          // Heart / Diamond Signal Core
          ctx.fillStyle = '#ecfdf5';
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, py - PLAYER_R);
          ctx.lineTo(px + PLAYER_R, py);
          ctx.lineTo(px, py + PLAYER_R);
          ctx.lineTo(px - PLAYER_R, py);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Phase 3 Narrowed Darkness Spotlight around Player Signal Node
        if (curPhase === 3 && curState === 'defend') {
          const grad = ctx.createRadialGradient(
            playerRef.current.x,
            playerRef.current.y,
            28,
            playerRef.current.x,
            playerRef.current.y,
            105
          );
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(0.65, 'rgba(0,0,0,0.62)');
          grad.addColorStop(1, 'rgba(0,0,0,0.94)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, BOX_W, BOX_H);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [defenseDuration, keremHelps, sefaHelps, onDefeat]);

  // Mandatory Joystick Pointer Handlers
  const updateJoy = (clientX: number, clientY: number) => {
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    setJoyKnob({ x: kx, y: ky });
    joyVecRef.current = {
      vx: maxR > 0 ? kx / maxR : 0,
      vy: maxR > 0 ? ky / maxR : 0,
    };
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyActiveRef.current = true;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyActiveRef.current) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyActiveRef.current = false;
    joyVecRef.current = { vx: 0, vy: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  const isFallen = phaseState === 'fallen';
  const isRising = phaseState === 'rising';

  return (
    <div
      role="dialog"
      aria-label="Halı Saha Final Boss Savaşı"
      data-testid="halisaha-boss-arena"
      className={`fixed inset-0 z-50 h-[100dvh] w-[100vw] overflow-hidden bg-black flex flex-col select-none touch-none ${
        shakeHit ? 'animate-screen-shake' : ''
      }`}
    >
      {/* 0.2s Pure White Projector Flash */}
      {whiteFlash && (
        <div
          data-testid="boss-white-flash"
          className="fixed inset-0 z-[80] bg-white pointer-events-none"
        />
      )}

      {/* Atmospheric Halı Saha backdrop + VHS scanlines */}
      <div className="fixed inset-0 opacity-20 pointer-events-none">
        <AssetVisual
          src="/halisaha.jpg"
          alt="Halı Saha"
          variant="scene"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="fixed inset-0 vhs-scanlines pointer-events-none opacity-55" />

      {/* HUD-less Cinematic 3-Option Emotional Finale after 3rd Projector Flash */}
      {phaseState === 'finale_decision' && (
        <BossFinaleDecision
          ammo={ammo}
          hasShotRealFriend={hasShotRealFriend}
          onUnlockAchievement={onUnlockAchievement}
          onComplete={(choice, ammoSpent) => {
            if (endedRef.current) return;
            endedRef.current = true;
            onVictory({
              choice,
              remainingBattery: Math.max(12, Math.round(hpRef.current)),
              ammoSpent,
            });
          }}
        />
      )}

      {/* Top Boss Telemetry Bar (h-10 shrink-0) — smoothly fades out after 3rd flash */}
      {phaseState !== 'finale_decision' && (
        <header
          className={`relative z-20 h-10 shrink-0 px-3 bg-zinc-950/95 border-b border-red-900/80 flex items-center justify-between gap-2 font-mono-tech text-[10px] sm:text-xs transition-opacity duration-700 ${
            hudFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
        <div className="flex items-center gap-2 text-red-300 font-bold">
          <Skull className="w-3.5 h-3.5 text-red-500" />
          <span data-testid="boss-phase-label">
            HALI SAHA FİNALİ · AŞAMA {phase}/3
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Battery className="w-3.5 h-3.5 text-emerald-400" />
            <div className="w-20 sm:w-28 h-2 bg-zinc-900 border border-zinc-700 overflow-hidden">
              <div
                style={{ width: `${Math.max(0, Math.min(100, hp))}%` }}
                className={`h-full transition-all ${
                  hp <= 25 ? 'bg-red-500' : 'bg-emerald-400'
                }`}
              />
            </div>
            <span className="text-zinc-100 font-bold" data-testid="boss-hp">
              %{hp}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1 text-red-400 font-bold">
            <Activity className="w-3.5 h-3.5" />
            <span>{bpm} BPM</span>
          </div>

          <div
            data-testid="boss-timer"
            className={`px-2 py-0.5 border font-bold ${
              phaseState === 'counter'
                ? 'bg-amber-500/20 border-amber-400 text-amber-200 animate-pulse'
                : 'bg-zinc-900 border-zinc-700 text-zinc-200'
            }`}
          >
            {phaseState === 'defend'
              ? `${timeLeft.toFixed(1)}s`
              : phaseState === 'counter'
                ? 'FLAŞ HAZIR!'
                : isFallen
                  ? 'DÜŞTÜ'
                  : 'KALKIYOR'}
          </div>
        </div>
      </header>
      )}

      {/* Main 3-Column Landscape Boss Arena — smoothly fades out after 3rd flash */}
      {phaseState !== 'finale_decision' && (
        <div
          className={`relative z-20 flex-1 min-h-0 flex items-stretch justify-between gap-2 sm:gap-3 px-2.5 sm:px-4 py-2 overflow-hidden transition-opacity duration-700 ${
            hudFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
        {/* LEFT COLUMN: Squad Assist Status + Mandatory Bottom-Left Virtual Joystick */}
        <div className="w-[148px] sm:w-[184px] shrink-0 flex flex-col justify-between py-1">
          {/* Active Survivor Assists */}
          <div className="space-y-1">
            <div className="font-mono-tech text-[9px] text-zinc-400 tracking-wider">
              EKİP DESTEĞİ
            </div>
            {isHardcoreSolo ? (
              <div className="px-2 py-1.5 bg-red-950/60 border border-red-800/80 font-mono-tech text-[9px] text-red-300">
                TEK HAYATTA KALAN · YARDIM YOK
              </div>
            ) : (
              <div className="space-y-1 font-mono-tech text-[9px]">
                {ebubekirHelps && (
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-zinc-900/90 border border-amber-500/60 text-amber-200">
                    <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">Ebubekir: Kalkan</span>
                  </div>
                )}
                {sefaHelps && (
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-zinc-900/90 border border-cyan-500/60 text-cyan-200">
                    <Cpu className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="truncate">Sefa: Hızlı Flaş ({defenseDuration}s)</span>
                  </div>
                )}
                {keremHelps && (
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-zinc-900/90 border border-emerald-500/60 text-emerald-200">
                    <Radio className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">Kerem: Yavaşlatma</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mandatory Bottom-Left Virtual Joystick */}
          <div className="flex flex-col items-center gap-1">
            <div
              ref={joyBaseRef}
              data-testid="boss-joystick"
              aria-label="Boss savaşı zorunlu sanal joystick"
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
              className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-emerald-400/65 bg-zinc-950/80 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-[0_0_24px_rgba(16,185,129,0.2)]"
            >
              <div className="w-12 h-12 rounded-full border border-zinc-700/80 pointer-events-none" />
              <div
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
                className="absolute w-9 h-9 rounded-full bg-emerald-400/85 border-2 border-emerald-100 pointer-events-none shadow-[0_0_12px_rgba(52,211,153,0.65)]"
              />
            </div>
            <span className="font-mono-tech text-[9px] text-zinc-400 tracking-wider">
              JOYSTICK / WASD
            </span>
          </div>
        </div>

        {/* CENTER COLUMN: Undertale Signal Dodge Box + Counterattack Flash Trigger */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1.5">
          {/* Live Assist / Warning Banner */}
          <div
            data-testid="boss-assist-banner"
            className="w-full max-w-[350px] px-2 py-1 bg-zinc-950/92 border border-zinc-700/90 font-mono-tech text-[9.5px] leading-tight text-amber-200 text-center"
          >
            {assistBanner}
          </div>

          {/* Undertale-Style Dark Signal Dodge Box (touch drag disabled so fingers never hide bullets) */}
          <div className="relative w-full max-w-[350px] aspect-[320/220] max-h-[62dvh] border-2 border-zinc-200 bg-black shadow-[0_0_32px_rgba(220,38,38,0.22)] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={BOX_W}
              height={BOX_H}
              data-testid="boss-dodge-canvas"
              className="w-full h-full block pointer-events-none"
            />
          </div>

          {/* Counterattack Flash Button / Charge Bar */}
          <div className="w-full max-w-[350px] h-10 flex items-center justify-center">
            {phaseState === 'counter' ? (
              <button
                type="button"
                data-testid="boss-flash-btn"
                onClick={triggerCounterFlash}
                className="w-full h-full flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 border-2 border-amber-100 text-zinc-950 font-display text-base sm:text-xl font-extrabold tracking-wider shadow-[0_0_28px_rgba(251,191,36,0.75)] animate-pulse cursor-pointer"
              >
                <Zap className="w-5 h-5 fill-current" />
                PROJEKTÖR FLAŞI PATLAT
              </button>
            ) : (
              <div className="w-full h-7 bg-zinc-950 border border-zinc-800 px-2 flex items-center justify-between font-mono-tech text-[10px] text-zinc-400">
                <span>
                  {phaseState === 'defend'
                    ? 'SAVUNMA TURU — MERMİLERDEN KAÇ'
                    : isFallen
                      ? 'AFŞİN YERE ÇÖKTÜ!'
                      : 'YENİDEN YÜKSELİYOR...'}
                </span>
                <span className="text-amber-300 font-bold">
                  {phaseState === 'defend'
                    ? `${Math.max(0, Math.round(((defenseDuration - timeLeft) / defenseDuration) * 100))}%`
                    : '100%'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Large Cinematic Afşin Boss Stage */}
        <div className="w-[165px] sm:w-[240px] md:w-[290px] shrink-0 flex flex-col items-center justify-center relative">
          {/* Crimson Parasitic Aura */}
          <div
            className={`absolute inset-2 rounded-full blur-2xl pointer-events-none transition-opacity duration-300 ${
              isFallen
                ? 'bg-zinc-600/20 opacity-30'
                : 'bg-red-700/40 opacity-85 animate-pulse'
            }`}
          />

          <div
            data-testid="boss-sprite-container"
            data-sprite={isFallen ? 'afsin_dusmus' : 'afsin_saldiri'}
            className={`relative z-10 w-full flex-1 min-h-0 flex items-center justify-center overflow-hidden ${
              isFallen
                ? 'translate-y-4 opacity-90 transition-transform duration-300'
                : isRising
                  ? 'animate-screen-shake brightness-125'
                  : 'animate-boss-tremor'
            }`}
          >
            <AssetVisual
              src={isFallen ? '/afsin_dusmus.png' : '/afsin_saldiri.png'}
              alt={isFallen ? 'Afşin Yere Çöktü' : 'Afşin Saldırı'}
              variant={isFallen ? 'afsin_dusmus' : 'afsin_saldiri'}
              className="max-h-full max-w-full object-contain drop-shadow-[0_0_26px_rgba(220,38,38,0.65)]"
            />
          </div>

          {/* Boss Integrity Segments */}
          <div className="relative z-10 w-full pt-1.5 space-y-1">
            <div className="flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((seg) => {
                const defeated =
                  seg < phase || (seg === phase && isFallen);
                return (
                  <div
                    key={seg}
                    className={`h-2 flex-1 border ${
                      defeated
                        ? 'bg-zinc-900 border-zinc-700'
                        : 'bg-red-600 border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.7)]'
                    }`}
                  />
                );
              })}
            </div>
            <p className="font-mono-tech text-[9px] sm:text-[10px] text-center text-red-300 tracking-wider truncate">
              {isFallen
                ? '[PROJEKTÖR DARBESİ — ÇÖKTÜ]'
                : isRising
                  ? 'H4-HA-HA... BİTMEDİ OSMAN!'
                  : 'AFŞİN · KAMPÜS ANOMALİSİ'}
            </p>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
