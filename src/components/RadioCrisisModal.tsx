import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Footprints,
  MapPin,
  PhoneOff,
  Radio,
  Shield,
  ShieldQuestion,
  Users,
  Volume2,
} from 'lucide-react';
import type {
  EmotionMode,
  PasswordQuestion,
  RadioCrisisState,
  SquadMemberId,
  SquadMemberState,
} from '../types/game';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface RadioCrisisModalProps {
  crisis: RadioCrisisState;
  caller: SquadMemberState;
  companionsInRoom: SquadMemberState[];
  selectedQuestion: PasswordQuestion;
  onCheckGps: () => void;
  onAskPassword: () => void;
  onGoRescueSelf: () => void;
  onSendCompanionRescue: (senderId: SquadMemberId) => void;
  onCutSignal: () => void;
  onTimeout: () => void;
}

function renderAnimatedText(text: string, emotion: EmotionMode) {
  const cls =
    emotion === 'glitch'
      ? 'char-glitch font-mono-tech'
      : emotion === 'panic'
        ? 'char-panic text-amber-100'
        : emotion === 'tremble'
          ? 'char-tremble'
          : '';

  return Array.from(text).map((ch, i) =>
    ch === ' ' ? (
      <span key={i}> </span>
    ) : (
      <span
        key={i}
        className={cls}
        style={
          emotion !== 'normal' ? { animationDelay: `${(i % 6) * 40}ms` } : undefined
        }
      >
        {ch}
      </span>
    )
  );
}

export const RadioCrisisModal: React.FC<RadioCrisisModalProps> = ({
  crisis,
  caller,
  companionsInRoom,
  selectedQuestion,
  onCheckGps,
  onAskPassword,
  onGoRescueSelf,
  onSendCompanionRescue,
  onCutSignal,
  onTimeout,
}) => {
  const [cutGlitchLine, setCutGlitchLine] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(crisis.durationSec);
  const barRef = useRef<HTMLDivElement | null>(null);
  const resolvedRef = useRef(false);

  // Exclude caller from selectable senders just in case
  const availableSenders = companionsInRoom.filter((m) => m.id !== crisis.callerId);

  // Voice cue on entry
  useEffect(() => {
    audioEngine.playRadioOpen();
    const timers: number[] = [];
    for (let i = 0; i < 6; i++) {
      timers.push(
        window.setTimeout(() => {
          audioEngine.playSpeechBlip(
            crisis.callerId,
            crisis.openingEmotion,
            crisis.isMimic
          );
        }, 120 + i * 75)
      );
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [crisis.callerId, crisis.isMimic, crisis.openingEmotion]);

  // 12-second urgent decision countdown timer
  useEffect(() => {
    resolvedRef.current = false;
    setSecondsLeft(crisis.durationSec);
    const startTs = performance.now();
    const totalMs = crisis.durationSec * 1000;
    let lastWholeSec = crisis.durationSec;
    let rafId = 0;

    const tick = (now: number) => {
      if (resolvedRef.current) return;
      const elapsed = now - startTs;
      const remainMs = Math.max(0, totalMs - elapsed);
      const ratio = remainMs / totalMs;

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio})`;
      }

      const whole = Math.ceil(remainMs / 1000);
      if (whole !== lastWholeSec) {
        lastWholeSec = whole;
        setSecondsLeft(whole);
        if (whole <= 4 && whole > 0) {
          audioEngine.playHeartbeat(1.2);
        }
      }

      if (remainMs <= 0) {
        resolvedRef.current = true;
        audioEngine.playRadioClose();
        onTimeout();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [crisis.crisisIndex, crisis.durationSec, onTimeout]);

  const replayVoiceCue = () => {
    audioEngine.unlock();
    for (let i = 0; i < 7; i++) {
      window.setTimeout(() => {
        audioEngine.playSpeechBlip(
          crisis.callerId,
          crisis.passwordAsked ? crisis.passwordReplyEmotion : crisis.openingEmotion,
          crisis.isMimic
        );
      }, i * 68);
    }
  };

  const handleGoSelf = () => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    audioEngine.playRadioClose();
    onGoRescueSelf();
  };

  const handleSendCompanion = (senderId: SquadMemberId) => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    audioEngine.playRadioClose();
    onSendCompanionRescue(senderId);
  };

  const handleCut = () => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    if (crisis.isMimic) {
      audioEngine.playStaticGlitch();
      setCutGlitchLine('H4-HA-HA... SESİNİ KOPYALAMAYA ÇOK YAKINDIM OSMAN...');
      window.setTimeout(() => {
        onCutSignal();
      }, 1350);
    } else {
      audioEngine.playRadioClose();
      onCutSignal();
    }
  };

  const hasGpsMismatch = crisis.claimedLocation !== crisis.actualGpsLocation;
  const isUrgent = secondsLeft <= 4;

  return (
    <div
      role="dialog"
      aria-label="Telsiz acil çağrı krizi"
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl max-h-[94dvh] overflow-y-auto bg-zinc-950 border border-amber-500/70 shadow-[0_24px_70px_rgba(0,0,0,0.95)] p-3 sm:p-4 my-auto">
        {/* Header with 12-Second Countdown */}
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-zinc-800">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-mono-tech text-[11px] sm:text-xs font-semibold text-amber-300 tracking-wider truncate">
              TELSİZ KRİZİ #{crisis.crisisIndex}/3 · {caller.name.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="crisis-countdown"
              className={`flex items-center gap-1 font-mono-tech text-xs font-bold px-2 py-0.5 border ${
                isUrgent
                  ? 'bg-red-950 border-red-500 text-red-200'
                  : 'bg-zinc-900 border-amber-500/60 text-amber-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{secondsLeft}s</span>
            </div>

            <button
              type="button"
              onClick={replayVoiceCue}
              className="flex items-center gap-1 px-2 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] sm:text-[11px] font-mono-tech text-zinc-200 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-amber-400" />
              SES
            </button>
          </div>
        </div>

        {/* 12-Second Smooth Depleting Countdown Bar */}
        <div className="w-full h-1.5 bg-zinc-900 mb-2.5 overflow-hidden">
          <div
            ref={barRef}
            className={`w-full h-full origin-left ${
              isUrgent ? 'bg-red-500' : 'bg-amber-400'
            }`}
          />
        </div>

        {/* Caller visual + transmission */}
        <div className="flex items-start gap-3 mb-2.5">
          <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 border border-zinc-700 bg-black overflow-hidden">
            <AssetVisual
              src={cutGlitchLine ? '/afsin_yakin.png' : caller.portrait}
              alt={caller.name}
              variant={cutGlitchLine ? 'afsin_yakin' : 'portrait'}
              initials={caller.name.slice(0, 2).toUpperCase()}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            {cutGlitchLine ? (
              <p className="text-sm font-bold text-red-400 leading-relaxed">
                {renderAnimatedText(cutGlitchLine, 'glitch')}
              </p>
            ) : (
              <>
                <p className="text-xs sm:text-sm text-zinc-100 leading-snug bg-zinc-900/80 border border-zinc-800 px-2.5 py-1.5">
                  &quot;
                  {renderAnimatedText(crisis.openingMessage, crisis.openingEmotion)}
                  &quot;
                </p>

                {crisis.gpsChecked && (
                  <div
                    className={`px-2.5 py-1 border font-mono-tech text-[10px] sm:text-xs ${
                      hasGpsMismatch
                        ? 'bg-red-950/75 border-red-700/80 text-red-200'
                        : 'bg-emerald-950/60 border-emerald-700/80 text-emerald-200'
                    }`}
                  >
                    <strong>GPS:</strong> Beyan &quot;{crisis.claimedLocation}&quot; ·
                    Sinyal: <span className="underline">{crisis.actualGpsLocation}</span>
                    {hasGpsMismatch ? ' — ÇELİŞKİ!' : ' — Eşleşti.'}
                  </div>
                )}

                {crisis.passwordAsked && crisis.passwordReplyText && (
                  <div className="px-2.5 py-1 bg-zinc-900/90 border border-zinc-700 text-xs text-zinc-100">
                    <div className="font-mono-tech text-[10px] text-amber-400 mb-0.5">
                      SORU: {selectedQuestion.question}
                    </div>
                    <div>
                      &quot;
                      {renderAnimatedText(
                        crisis.passwordReplyText,
                        crisis.passwordReplyEmotion
                      )}
                      &quot;
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Investigation & 3 Realistic Rescue Decisions */}
        {!cutGlitchLine && (
          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={crisis.gpsChecked}
                onClick={() => {
                  audioEngine.playClick();
                  onCheckGps();
                }}
                className="flex items-center justify-center gap-1 px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-zinc-700 text-[11px] font-mono-tech text-zinc-100 cursor-pointer disabled:cursor-default"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  {crisis.gpsChecked ? 'GPS KONTROL EDİLDİ' : '1. GPS KONTROL ET'}
                </span>
              </button>

              <button
                type="button"
                disabled={crisis.passwordAsked}
                onClick={() => {
                  audioEngine.playRadioOpen();
                  onAskPassword();
                }}
                className="flex items-center justify-center gap-1 px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-zinc-700 text-[11px] font-mono-tech text-zinc-100 cursor-pointer disabled:cursor-default"
              >
                <ShieldQuestion className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  {crisis.passwordAsked ? 'PAROLA SORULDU' : '2. PAROLAYI SOR'}
                </span>
              </button>
            </div>

            {/* 3 Realistic Choices: Go Rescue (50s run), Send Companion, or Reject */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="crisis-go-self"
                onClick={handleGoSelf}
                className="flex flex-col items-center justify-center px-2.5 py-2 bg-emerald-950/85 hover:bg-emerald-900/85 border border-emerald-600/80 text-emerald-100 cursor-pointer"
              >
                <span className="flex items-center gap-1 font-display text-sm font-bold tracking-wider">
                  <Footprints className="w-3.5 h-3.5" />
                  KENDİN GİT (50s)
                </span>
                <span className="font-mono-tech text-[9px] text-emerald-300/90">
                  Kurtarma koşusu + kablo
                </span>
              </button>

              {availableSenders.length > 0 ? (
                <button
                  type="button"
                  data-testid="crisis-send-companion"
                  onClick={() => {
                    const preferred =
                      availableSenders.find((m) => m.id === 'ebubekir') ??
                      availableSenders[0];
                    handleSendCompanion(preferred.id);
                  }}
                  className="flex flex-col items-center justify-center px-2.5 py-2 bg-amber-950/75 hover:bg-amber-900/80 border border-amber-500/80 text-amber-100 cursor-pointer"
                >
                  {(() => {
                    const preferred =
                      availableSenders.find((m) => m.id === 'ebubekir') ??
                      availableSenders[0];
                    return (
                      <>
                        <span className="flex items-center gap-1 font-display text-sm font-bold tracking-wider">
                          {preferred.id === 'ebubekir' ? (
                            <Shield className="w-3.5 h-3.5 text-amber-300" />
                          ) : (
                            <Users className="w-3.5 h-3.5" />
                          )}
                          {preferred.name.toUpperCase()}&apos;İ GÖNDER
                        </span>
                        <span className="font-mono-tech text-[9px] text-amber-300/90">
                          {preferred.id === 'ebubekir'
                            ? 'Yüksek kurtarma şansı'
                            : 'Riskli yönlendirme'}
                        </span>
                      </>
                    );
                  })()}
                </button>
              ) : (
                <div className="flex flex-col items-center justify-center px-2.5 py-2 bg-zinc-900/60 border border-zinc-800 text-zinc-500">
                  <span className="font-display text-xs font-bold">
                    YANINDA KİMSE YOK
                  </span>
                  <span className="font-mono-tech text-[9px]">Gönderilemez</span>
                </div>
              )}

              <button
                type="button"
                data-testid="crisis-cut-signal"
                onClick={handleCut}
                className="flex flex-col items-center justify-center px-2.5 py-2 bg-red-950/85 hover:bg-red-900/90 border border-red-600/80 text-red-100 cursor-pointer"
              >
                <span className="flex items-center gap-1 font-display text-sm font-bold tracking-wider">
                  <PhoneOff className="w-3.5 h-3.5" />
                  REDDET / KES
                </span>
                <span className="font-mono-tech text-[9px] text-red-300/90">
                  Yardıma gitme
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
