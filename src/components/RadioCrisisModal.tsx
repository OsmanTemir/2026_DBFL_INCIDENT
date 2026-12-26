import React, { useEffect, useState } from 'react';
import {
  MapPin,
  PhoneOff,
  Radio,
  ShieldQuestion,
  UserCheck,
  Volume2,
} from 'lucide-react';
import type {
  EmotionMode,
  PasswordQuestion,
  RadioCrisisState,
  SquadMemberState,
} from '../types/game';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface RadioCrisisModalProps {
  crisis: RadioCrisisState;
  caller: SquadMemberState;
  selectedQuestion: PasswordQuestion;
  onCheckGps: () => void;
  onAskPassword: () => void;
  onAcceptCaller: () => void;
  onCutSignal: () => void;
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
  selectedQuestion,
  onCheckGps,
  onAskPassword,
  onAcceptCaller,
  onCutSignal,
}) => {
  const [cutGlitchLine, setCutGlitchLine] = useState<string | null>(null);

  useEffect(() => {
    audioEngine.playRadioOpen();
    // Play brief voice sample matching mimic/real tone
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

  const handleCut = () => {
    if (crisis.isMimic) {
      audioEngine.playStaticGlitch();
      setCutGlitchLine('H4-HA-HA... SESİNİ KOPYALAMAYA ÇOK YAKINDIM OSMAN...');
      window.setTimeout(() => {
        onCutSignal();
      }, 1450);
    } else {
      audioEngine.playRadioClose();
      onCutSignal();
    }
  };

  const hasGpsMismatch = crisis.claimedLocation !== crisis.actualGpsLocation;

  return (
    <div
      role="dialog"
      aria-label="Telsiz acil çağrı krizi"
      className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-zinc-950 border border-amber-500/60 shadow-[0_24px_70px_rgba(0,0,0,0.95)] p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-amber-400" />
            <span className="font-mono-tech text-xs font-semibold text-amber-300 tracking-wider">
              GELEN TELSİZ ÇAĞRISI · {caller.name.toUpperCase()}
            </span>
          </div>
          <button
            type="button"
            onClick={replayVoiceCue}
            className="flex items-center gap-1 px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-mono-tech text-zinc-200 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-amber-400" />
            SESİ DİNLE
          </button>
        </div>

        {/* Caller visual + transmission */}
        <div className="flex items-start gap-3.5 mb-3.5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 border border-zinc-700 bg-black overflow-hidden">
            <AssetVisual
              src={cutGlitchLine ? '/afsin_yakin.png' : caller.portrait}
              alt={caller.name}
              variant={cutGlitchLine ? 'afsin_yakin' : 'portrait'}
              initials={caller.name.slice(0, 2).toUpperCase()}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            {cutGlitchLine ? (
              <p className="text-sm sm:text-base font-bold text-red-400 leading-relaxed">
                {renderAnimatedText(cutGlitchLine, 'glitch')}
              </p>
            ) : (
              <>
                <p className="text-xs sm:text-sm text-zinc-100 leading-relaxed bg-zinc-900/80 border border-zinc-800 px-3 py-2">
                  "{renderAnimatedText(crisis.openingMessage, crisis.openingEmotion)}"
                </p>

                {/* GPS verification result */}
                {crisis.gpsChecked && (
                  <div
                    className={`px-3 py-1.5 border font-mono-tech text-[11px] sm:text-xs ${
                      hasGpsMismatch
                        ? 'bg-red-950/70 border-red-700/80 text-red-200'
                        : 'bg-emerald-950/60 border-emerald-700/80 text-emerald-200'
                    }`}
                  >
                    <strong>GPS ÇELİŞKİ KONTROLÜ:</strong> Arayan &quot;
                    {crisis.claimedLocation}&quot; diyor · Harita GPS sinyali:{' '}
                    <span className="underline">{crisis.actualGpsLocation}</span>
                    {hasGpsMismatch
                      ? ' — UYARI: KONUM ÇELİŞKİSİ!'
                      : ' — Konum eşleşti.'}
                  </div>
                )}

                {/* Password verification result */}
                {crisis.passwordAsked && crisis.passwordReplyText && (
                  <div className="px-3 py-2 bg-zinc-900/90 border border-zinc-700 text-xs sm:text-sm text-zinc-100">
                    <div className="font-mono-tech text-[10px] text-amber-400 mb-1">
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

        {/* Investigation & Decision Controls */}
        {!cutGlitchLine && (
          <div className="space-y-2.5 pt-2 border-t border-zinc-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={crisis.gpsChecked}
                onClick={() => {
                  audioEngine.playClick();
                  onCheckGps();
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-zinc-700 text-xs font-mono-tech text-zinc-100 cursor-pointer disabled:cursor-default"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                {crisis.gpsChecked
                  ? 'GPS KONTROL EDİLDİ'
                  : '1. HARİTA GPS KONTROL ET'}
              </button>

              <button
                type="button"
                disabled={crisis.passwordAsked}
                onClick={() => {
                  audioEngine.playRadioOpen();
                  onAskPassword();
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-zinc-700 text-xs font-mono-tech text-zinc-100 cursor-pointer disabled:cursor-default"
              >
                <ShieldQuestion className="w-3.5 h-3.5 text-amber-400" />
                {crisis.passwordAsked
                  ? 'PAROLA SORULDU'
                  : '2. GÜVENLİK PAROLASINI SOR'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playRadioClose();
                  onAcceptCaller();
                }}
                className="flex items-center justify-center gap-2 px-3 py-2.5 bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-600/80 text-emerald-100 font-display text-base font-bold tracking-wider cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                EKİBE AL / KAPIYI AÇ
              </button>

              <button
                type="button"
                onClick={handleCut}
                className="flex items-center justify-center gap-2 px-3 py-2.5 bg-red-950/85 hover:bg-red-900/90 border border-red-600/80 text-red-100 font-display text-base font-bold tracking-wider cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                SİNYALİ KES
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
